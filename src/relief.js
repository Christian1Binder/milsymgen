import { ShapeGeometry } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { headquartersFont, headquartersFontFamily } from './headquarters.js';

function polygons(geometry, transform = (x, y) => [x, y]) {
 const points = geometry.getAttribute('position'), index = geometry.getIndex(), result = [];
 for (let i = 0; i + 2 < (index?.count ?? points.count); i += 3) {
  const triangle = [0, 1, 2].map(j => {
   const k = index ? index.getX(i + j) : i + j;
   return transform(points.getX(k), points.getY(k));
  });
  const [a, b, c] = triangle;
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  if (Math.abs(area) < 1e-8) continue;
  if (area < 0) triangle.reverse();
  result.push(triangle);
 }
 geometry.dispose();
 return result;
}

// SVGLoader flattens curves and transforms, but does not apply dash patterns.
function dashRuns(points, pattern) {
 if (!pattern.length) return [points];
 const runs = [];
 let phase = 0, remaining = pattern[0], run = [points[0]];
 for (let i = 1; i < points.length; i++) {
  const from = points[i - 1], to = points[i], length = from.distanceTo(to);
  let distance = 0;
  while (distance < length - 1e-7) {
   const step = Math.min(remaining, length - distance);
   distance += step;
   const end = from.clone().lerp(to, distance / length);
   if (phase % 2 === 0) run.push(end);
   remaining -= step;
   if (remaining < 1e-7) {
    if (run.length > 1) runs.push(run);
    phase = (phase + 1) % pattern.length;
    remaining = pattern[phase];
    run = [end];
   }
  }
 }
 if (run.length > 1) runs.push(run);
 return runs;
}

function attribute(node, name) {
 for (let element = node; element?.getAttribute; element = element.parentNode) {
  const value = element.getAttribute(name);
  if (value) return value;
 }
 return '';
}

function scaleOf(node) {
 let scale = 1;
 for (let element = node; element?.getAttribute; element = element.parentNode) {
  for (const match of (element.getAttribute('transform') || '').matchAll(/scale\(\s*([-\d.]+)/g)) {
   scale *= Math.abs(Number(match[1]));
  }
 }
 return scale;
}

function textPosition(node, x, y) {
 for (let element = node; element?.getAttribute; element = element.parentNode) {
  const transforms = [...(element.getAttribute('transform') || '').matchAll(/(translate|scale)\(([^)]+)\)/g)];
  for (const [, type, values] of transforms.reverse()) {
   const [a, b] = values.trim().split(/[ ,]+/).map(Number);
   if (type === 'translate') { x += a; y += b ?? 0; }
   else { x *= a; y *= b ?? a; }
  }
 }
 return [x, -y];
}

function tone(value) {
 const paint = value.trim().toLowerCase();
 if (!paint || paint === 'none' || paint === 'transparent') return 'none';
 const rgb = paint.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
 if (rgb) {
  const channels = rgb.slice(1).map(Number);
  if (Math.min(...channels) >= 225) return 'cutout';
  if (Math.max(...channels) - Math.min(...channels) > 30) return 'color';
 }
 return ['white', '#fff', '#ffffff'].includes(paint) ? 'cutout' : 'ink';
}
const frameColors = new Set([
 'rgb(128,224,255)', 'rgb(255,128,128)', 'rgb(170,255,170)',
 'rgb(255,255,128)', 'rgb(255,161,255)'
]);

function paintedLayers(svg, font) {
 const { xml, paths } = new SVGLoader().parse(svg);
 const byNode = new Map(paths.map(path => [path.userData.node, path]));
 const layers = [];
 function walk(node) {
  const path = byNode.get(node);
  if (path) {
   const { style } = path.userData;
   const fill = tone(style.fill || '');
   if (fill !== 'none') {
    const shapes = SVGLoader.createShapes(path);
    if (shapes.length) layers.push({
     fill,
     frame: frameColors.has(style.fill.replace(/\s/g, '')),
     polygons: polygons(new ShapeGeometry(shapes, 24), (x, y) => [x, -y])
    });
   }
   const stroke = tone(style.stroke || '');
   if (stroke !== 'none' && style.strokeWidth > 0) {
    const scale = scaleOf(node), pattern = attribute(node, 'stroke-dasharray').split(/[ ,]+/)
     .map(Number).filter(n => n > 0).map(n => n * scale);
    if (pattern.length % 2) pattern.push(...pattern);
    const strokePolygons = [];
    for (const subPath of path.subPaths) {
     const points = subPath.getPoints(24);
     if (subPath.autoClose && points.length && !points[0].equals(points.at(-1))) points.push(points[0]);
     for (const run of dashRuns(points, pattern)) {
      const strokeGeometry = SVGLoader.pointsToStroke(run, { ...style, strokeWidth: style.strokeWidth * scale }, 12);
      if (strokeGeometry) strokePolygons.push(...polygons(strokeGeometry, (x, y) => [x, -y]));
     }
    }
    layers.push({ fill: stroke, polygons: strokePolygons, stroke: true });
   }
  }
  if (node.localName === 'text') {
   const textFont = node.getAttribute('font-family') === headquartersFontFamily ? headquartersFont : font;
   const { polygons: glyphs, bounds, advance } = lettering(textFont, node.textContent, Number(node.getAttribute('font-size')) || 20);
   if (bounds) {
    const x = Number(node.getAttribute('x')), y = Number(node.getAttribute('y'));
    const anchor = node.getAttribute('text-anchor');
    const shift = anchor === 'middle' ? advance / 2 : anchor === 'end' ? advance : 0;
    // The fallback 3D font has a full-em cap height, unlike the Arial SVG text.
    // Match Arial's approximate cap height while retaining the SVG baseline.
    const heightScale = textFont === font ? .72 : 1;
    layers.push({ fill: tone(attribute(node, 'fill') || 'black'), polygons: glyphs.map(
     triangle => triangle.map(([px, py]) => textPosition(node, px + x - shift, y - py * heightScale))) });
   }
  }
  for (const child of Array.from(node.childNodes || [])) if (child.nodeType === 1) walk(child);
 }
 walk(xml);
 return layers.filter(layer => layer.polygons.length);
}

export function lettering(font, text, size, strict = false) {
 if (strict && Array.from(text).some(char => !font.data.glyphs[char])) {
  throw Error('Die Kennung enthält ein Zeichen, das die Druckschrift nicht unterstützt.');
 }
 const shapes = font.generateShapes(text, size);
 if (!shapes.length) return { polygons: [], bounds: null, advance: 0 };
 const geometry = new ShapeGeometry(shapes, 18);
 geometry.computeBoundingBox();
 const advance = Array.from(text).reduce((sum, char) => sum + (font.data.glyphs[char] || font.data.glyphs['?']).ha, 0)
  * size / font.data.resolution;
 return { bounds: geometry.boundingBox, polygons: polygons(geometry), advance };
}

const RIM = 0.8;

export function roundedRectangle(section, own, [width, height], center = [0, 0]) {
 const diameter = 4;
 const inset = own(section.square([width - diameter, height - diameter], true));
 return own(own(inset.offset(diameter / 2, 'Round', 2, 32)).translate(center));
}

export function symbolSections(svg, font, section, own, { set, headquarters, echelon = '00', unitStaffel4 = false } = {}) {
 const layers = paintedLayers(svg, font);
 if (!layers.length) throw Error('Für dieses Zeichen fehlt eine druckbare Kontur.');
 const coloredFrame = (set === '27' && ['71','72'].includes(echelon)) ? layers.find(layer => layer.frame) : (layers[0].frame ? layers[0] : null);
 const footprintPoints = (coloredFrame?.polygons ?? layers.flatMap(layer => layer.polygons)).flat();
 const minX = Math.min(...footprintPoints.map(p => p[0])), maxX = Math.max(...footprintPoints.map(p => p[0]));
 const minY = Math.min(...footprintPoints.map(p => p[1])), maxY = Math.max(...footprintPoints.map(p => p[1]));
 const width = maxX - minX, height = maxY - minY;
 const unitLayout = Boolean(coloredFrame && (headquarters || set === '10' || set === '11'));
 const wideEchelon = ['22', '23', '24', '25'].includes(echelon);
 const hasEchelonTab = unitLayout && (echelon !== '00' || unitStaffel4);
 const standardPlate = unitLayout && near(width, 150) && near(height, 100);
 const scale = Math.min(50 / width, 30 / height, 0.7);
 // On the standard 50 × 30 unit plate, the original frame has a 2 mm margin.
 const scaleX = standardPlate ? 46 / width : scale;
 const scaleY = standardPlate ? 26 / height : scale;
 const frameLeft = -width * scaleX / 2, frameTop = height * scaleY / 2;
 const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
 const fit = polygons => polygons.map(triangle => triangle.map(([x, y]) => [(x - cx) * scaleX, (y - cy) * scaleY]));
 const create = polygons => own(new section(fit(polygons), 'Positive'));

 let raised = own(section.square([0, 0]));
 const echelonMarks = [];
 let staff;
 for (const layer of layers) {
  if (layer === coloredFrame) continue;
  const paint = create(layer.polygons);
  if ((hasEchelonTab || headquarters) && unitLayout && layer.fill === 'ink' && !paint.isEmpty()) {
   const { min, max } = paint.bounds();
   if (hasEchelonTab && min[1] > frameTop + 1) {
    echelonMarks.push(paint);
    continue;
   }
   if (headquarters && layer.stroke && max[0] - min[0] < 2 && near((min[0] + max[0]) / 2, frameLeft) && min[1] < -frameTop - 5) {
    staff = paint;
    continue;
   }
  }
  raised = own(layer.fill === 'cutout' ? raised.subtract(paint) : raised.add(paint));
 }
 raised = own(raised.simplify(.003));
 if (raised.isEmpty() && coloredFrame) raised = create(coloredFrame.polygons);
 if (raised.isEmpty()) throw Error('Das Symbol enthält kein druckbares Relief.');

 // Use the frame as the plate outline. Unframed pictograms receive a backing
 // based on their entire outline. Free-standing modifiers get local support.
 const outer = coloredFrame ? create(coloredFrame.polygons) : own(raised.hull());
 const main = standardPlate ? roundedRectangle(section, own, [50, 30]) : own(outer.offset(RIM, 'Round', 2, 32));
 const extra = own(raised.subtract(main));
 const supported = [main, own(raised.offset(RIM, 'Round', 2, 32))];
 for (const piece of ownAll(extra.decompose(), own)) {
  if (piece.isEmpty()) continue;
  const { min, max } = piece.bounds();
  const point = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2];
  // Connect each remaining exterior mark to the nearest frame edge.
  const near = closestEdge(main.toPolygons(), point);
  const overlap = own(section.circle(0.65, 16));
  const inner = own(overlap.translate(near));
  supported.push(own(section.hull([own(piece.offset(RIM, 'Round', 2, 24)), inner])));
 }
 if (staff) {
  supported.push(own(staff.offset(1, 'Round', 2, 24)));
  raised = own(raised.add(staff));
 }
 if (echelonMarks.length) {
  const top = main.bounds().max[1];
  const marks = own(section.union(echelonMarks));
  const { min, max } = marks.bounds();
  const markWidth = max[0] - min[0];
  const fit = Math.min((wideEchelon ? 26 : 12) / markWidth, 4.6 / (max[1] - min[1]));
  const tabWidth = Math.max(14, markWidth * fit + 2);
  supported.push(roundedRectangle(section, own, [tabWidth, 8], [0, top + 2]));
  const centered = own(marks.translate([-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2]));
  const onTab = own(own(centered.scale(fit)).translate([0, top + 3]));
  raised = own(raised.add(onTab));
 }
 const backing = own(section.union(supported));
 return { backing, raised, unitLayout, frameBounds: (unitLayout ? main : backing).bounds() };
}

function near(a, b) { return Math.abs(a - b) < .02; }

function ownAll(items, own) {
 for (const item of items) own(item);
 return items;
}

function closestEdge(contours, point) {
 let closest, best = Infinity;
 for (const contour of contours) for (let i = 0; i < contour.length; i++) {
  const a = contour[i], b = contour[(i + 1) % contour.length];
  const x = b[0] - a[0], y = b[1] - a[1];
  const lengthSquared = x * x + y * y;
  if (lengthSquared === 0) continue;
  const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * x + (point[1] - a[1]) * y) / lengthSquared));
  const candidate = [a[0] + t * x, a[1] + t * y];
  const distance = (candidate[0] - point[0]) ** 2 + (candidate[1] - point[1]) ** 2;
  if (distance < best) { best = distance; closest = candidate; }
 }
 return closest;
}
