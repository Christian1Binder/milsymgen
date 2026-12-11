import * as THREE from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import fontData from 'three/examples/fonts/helvetiker_bold.typeface.json';
import { lettering, roundedRectangle, symbolSections } from './relief.js';
import { designationText } from './designations.js';
const font=new FontLoader().parse(fontData);
let M;
export async function initGeometry(factory,options={}){M=await factory(options);M.setup();}
export function magnetLayout(p){
 const {shape,count,length,width,height,tolerance}=p;
 for(const [name,value] of Object.entries({count,length,width,height,tolerance}))if(!Number.isFinite(value))throw Error(`${name}: ungültiger Wert`);
 if(!['round','rect'].includes(shape)||!Number.isInteger(count)||count<0||count>6)throw Error('Bitte 0 bis 6 Magnete wählen.');
 if(count===0)return [];
 if(length<.1||(shape==='rect'&&width<.1)||height<.1||tolerance<0||tolerance>1)throw Error('Magnetmaße und Toleranz prüfen.');
 const w=length+tolerance,h=(shape==='round'?length:width)+tolerance,z=height+Math.min(tolerance,.2);
 if(w>46||h>26||z>15)throw Error('Magnete passen nicht in die Platte: maximal 46 × 26 mm und 15 mm Kammerhöhe inklusive Toleranz.');
 const balanced=Math.min(count,Math.ceil(Math.sqrt(count*50/30)));
 const columns=Array.from({length:count},(_,i)=>i+1).sort((a,b)=>Math.abs(a-balanced)-Math.abs(b-balanced));
 const cols=columns.find(c=>w+1<=48/c&&h+1<=28/Math.ceil(count/c));
 if(!cols)throw Error('Die Magnete passen mit dem erforderlichen Abstand nicht in die Trägerfläche.');
 const rows=Math.ceil(count/cols),dx=48/cols,dy=28/rows;
 return Array.from({length:count},(_,i)=>{
  const row=Math.floor(i/cols),rowCount=Math.min(cols,count-row*cols);
  return {x:(i%cols-(rowCount-1)/2)*dx,y:(row-(rows-1)/2)*dy,w,h,z};
 });
}
export function textInfo(text, side, edge = side * 25.6, y = -10) {
 const { bounds, polygons } = lettering(font, text, 5.7, true);
 if (!bounds) return null;
 const width = Math.max(8, bounds.max.x - bounds.min.x + 4);
 const height = Math.max(9, bounds.max.y - bounds.min.y + 4);
 const carrierMin = side < 0 ? edge - width : edge, carrierMax = carrierMin + width;
 const x = carrierMin + 2 - bounds.min.x, baseline = y - (bounds.min.y + bounds.max.y) / 2;
 return { width, height, carrierMin, carrierMax, textMin: x + bounds.min.x, textMax: x + bounds.max.x,
  polys: polygons.map(triangle => triangle.map(([px, py]) => [px + x, py + baseline])) };
}

function withGeometry(build) {
 if (!M) throw Error('Geometrie-Bibliothek ist noch nicht geladen.');
 const objects = [];
 const own = object => { objects.push(object); return object; };
 try { return build(own); }
 finally { for (const object of objects.reverse()) object.delete(); }
}

function pocket(section, magnet, shape, own) {
 const footprint = shape === 'round'
  ? own(section.circle(magnet.w / 2, 96))
  : own(section.square([magnet.w, magnet.h], true));
 return own(footprint.translate([magnet.x, magnet.y]));
}

function checkSolid(part, own) {
 const status = part.status();
 if (status !== 'NoError' || !part.numTri()) throw Error('Geometrie konnte nicht geschlossen werden: ' + status);
 const components = part.decompose().map(own);
 if (components.filter(c => c.volume() > 1e-6).length !== 1) throw Error('Die Geometrie enthält freistehende Teile.');
}

export function buildModel(svg, settings) {
 return withGeometry(own => {
  const section = M.CrossSection;
  const magnets = magnetLayout(settings.magnets);
  const plate = plateHeight(magnets);
  const symbol = symbolSections(svg, font, section, own, settings);
  let { backing, raised } = symbol;
  const { frameBounds, unitLayout } = symbol;
  const pockets = magnets.map(magnet => pocket(section, magnet, settings.magnets.shape, own));
  // Extend the local backing only where a pocket needs more wall material.
  const core = own(section.circle(1, 16));
  for (const cut of pockets) {
   const wall = own(cut.offset(1, 'Round', 2, 32));
   if (own(wall.subtract(backing)).area() < 1e-5) continue;
   backing = own(backing.add(own(section.hull([wall, core]))));
  }
  const labelY = frameBounds.min[1] + (unitLayout ? 6 : (frameBounds.max[1] - frameBounds.min[1]) * 0.3);
  for (const [side, text] of [[-1, settings.left], [1, settings.right]]) {
   const edge = side < 0 ? frameBounds.min[0] + .2 : frameBounds.max[0] - .2;
   const item = textInfo(designationText(text), side, edge, labelY);
   if (!item) continue;
   if (unitLayout) {
    const outside = side < 0 ? item.carrierMin : item.carrierMax;
    const inside = -2 * side;
    const carrier = roundedRectangle(section, own, [Math.abs(outside - inside), 12], [(outside + inside) / 2, labelY]);
    backing = own(backing.add(carrier));
   } else {
    const square = own(section.square([item.width, item.height], true));
    const carrier = own(square.translate([(item.carrierMin + item.carrierMax) / 2, labelY]));
    const join = own(core.translate([0, labelY * .75]));
    backing = own(backing.add(own(section.hull([carrier, join]))));
   }
   raised = own(raised.add(own(new section(item.polys, 'Positive'))));
  }
  if (settings.set === '27' && settings.echelon === '72') {
   const y = frameBounds.max[1] - 4.5;
   const item = textInfo('Stv.', 1, frameBounds.max[0] + .2, y);
   if (!item) throw Error('Stellvertreter-Kennung kann nicht dargestellt werden.');
   const carrier = roundedRectangle(section, own, [item.width, item.height], [(item.carrierMin + item.carrierMax) / 2, y]);
   const join = own(core.translate([0, y * .75]));
   backing = own(backing.add(own(section.hull([carrier, join]))));
   raised = own(raised.add(own(new section(item.polys, 'Positive'))));
  }
  const bottomText = designationText(settings.bottom);
  if (bottomText) {
   const { bounds, polygons: letters } = lettering(font, bottomText, 5.7, true);
   if (!bounds || !letters.length) throw Error('Die untere Kennung kann nicht dargestellt werden.');
   const cx = (frameBounds.min[0] + frameBounds.max[0]) / 2;
   const cy = frameBounds.min[1] - 4.5;
   const dx = cx - (bounds.min.x + bounds.max.x) / 2;
   const dy = cy - (bounds.min.y + bounds.max.y) / 2;
   const width = Math.max(12, bounds.max.x - bounds.min.x + 4);
   const carrier = roundedRectangle(section, own, [width, 11], [cx, cy]);
   backing = own(backing.add(carrier));
   const letterShapes = letters.map(triangle => triangle.map(([x,y]) => [x+dx,y+dy]));
   raised = own(raised.add(own(new section(letterShapes, 'Positive'))));
  }
  // Keep the entire relief supported even with small holes in the source art.
  backing = own(backing.add(own(raised.offset(.65, 'Round', 2, 24))));
  for (const tolerance of [0, .018, .045, .09]) {
   const base = printContour(backing, tolerance, own);
   const art = printContour(raised, tolerance, own);
   if (art.isEmpty()) continue;
   let part = own(base.extrude(plate));
   for (let i = 0; i < pockets.length; i++) {
    const cut = own(own(pockets[i].extrude(magnets[i].z)).translate([0, 0, .8]));
    part = own(part.subtract(cut));
   }
   const top = own(own(art.extrude(.84)).translate([0, 0, plate - .04]));
   part = own(own(part.add(top)).simplify(.005));
   if (part.status() !== 'NoError' || !part.numTri()) continue;
   const model = manifoldToMesh(part);
   if (!model) continue;
   checkSolid(part, own);
   return model;
  }
  throw Error('Das Symbol konnte nicht zu einem geschlossenen STL-Netz verbunden werden.');
 });
}
function printContour(shape, tolerance, own) {
 if (!tolerance) return own(shape.simplify(.005));
 // Curves that only touch at a point can be manifold in double precision
 // but lose an edge when serialized to STL. Join those sub-nozzle gaps.
 const outset = own(shape.offset(tolerance, 'Round', 2, 20));
 return own(outset.simplify(.005));
}
function manifoldToMesh(part) {
 const mesh = part.getMesh(), positions = [], vertices = new Map(), remap = [];
 for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) {
  const point = [mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]];
  const key = point.join(',');
  if (!vertices.has(key)) {
   vertices.set(key, positions.length / 3);
   positions.push(...point);
  }
  remap.push(vertices.get(key));
 }
 // STL stores single-precision coordinates. An edge that collapses at that
 // precision produces zero-area faces, which have no printable surface.
 const faces = [], edges = new Map();
 for (let i = 0; i < mesh.triVerts.length; i += 3) {
  const [a, b, c] = [remap[mesh.triVerts[i]], remap[mesh.triVerts[i + 1]], remap[mesh.triVerts[i + 2]]];
  if (a === b || b === c || a === c) continue;
  faces.push(a, b, c);
  for (const [from, to] of [[a, b], [b, c], [c, a]]) {
   const key = Math.min(from, to) * remap.length + Math.max(from, to);
   const edge = edges.get(key) || { count: 0, direction: 0 };
   edge.count++;
   edge.direction += from < to ? 1 : -1;
   edges.set(key, edge);
  }
 }
 if (!faces.length || [...edges.values()].some(edge => edge.count !== 2 || edge.direction)) return null;
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
 geometry.setIndex(faces);
 geometry.computeVertexNormals();
 return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x637b58 }));
}
export function originalModel(bytes, settings) {
 const array = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
 const geometry = new STLLoader().parse(array);
 geometry.translate(-25, -15, 0);
 const position = geometry.getAttribute('position'), config = settings.magnets;
 if (config.shape === 'round' && config.count === 1 && config.length === 10 && config.height === 2 && config.tolerance === .3) {
  const model = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x637b58 }));
  model.originalBytes = bytes;
  return model;
 }
 try {
  return withGeometry(own => {
   const magnets = magnetLayout(config), section = M.CrossSection;
   const vertices = new Float32Array(position.array), faces = Uint32Array.from({ length: position.count }, (_, i) => i);
   const mesh = new M.Mesh({ numProp: 3, vertProperties: vertices, triVerts: faces });
   mesh.merge();
   let part = own(new M.Manifold(mesh));
   checkSolid(part, own);
   const plug = own(own(M.Manifold.cylinder(2.24, 5.17, 5.17, 128)).translate([0, 0, .78]));
   part = own(part.add(plug));
   const delta = plateHeight(magnets) - 3.8;
   if (delta > 0) part = own(part.warp(vertex => { if (vertex[2] >= 3.02) vertex[2] += delta; }));
   for (const magnet of magnets) {
    const shape = pocket(section, magnet, config.shape, own);
    const wall = own(shape.offset(.8, 'Round', 2, 32));
    const clearance = own(own(wall.extrude(magnet.z + .2)).translate([0, 0, .7]));
    if (own(clearance.subtract(part)).volume() > .001) {
     throw Error('Die Magnetkammern passen mit der nötigen Wandstärke nicht in die Originalvorlage.');
    }
    const cut = own(own(shape.extrude(magnet.z)).translate([0, 0, .8]));
    part = own(part.subtract(cut));
   }
   checkSolid(part, own);
   const model = manifoldToMesh(part);
   if (!model) throw Error('Die veränderte Originalvorlage hat kein geschlossenes STL-Netz.');
   return model;
  });
 } finally { geometry.dispose(); }
}
export function plateHeight(magnets){return magnets.length?Math.max(3.8,Math.ceil((1.6+magnets[0].z-1e-8)*5)/5):3.8;}
export function exportSTL(part){part.updateMatrixWorld();return new STLExporter().parse(part,{binary:true});}
