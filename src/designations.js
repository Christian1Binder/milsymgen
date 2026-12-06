import { headquartersFont } from './headquarters.js';

export function designationText(value) {
 return Array.from((value || '').trim()).slice(0, 8).join('');
}

export function withDesignations(svg, frameBottom, { left, right }) {
 const leftText = designationText(left);
 const rightText = designationText(right);
 if (!leftText && !rightText) return svg;

 const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
 const root = document.documentElement;
 const [x, y, width, height] = root.getAttribute('viewBox').split(/\s+/).map(Number);
 const size = Math.min(24, height * .45);
 const gap = 6;
 const baseline = Math.max(y + size, Math.min(frameBottom - 2, y + height - size / 4));
 const { glyphs, resolution } = headquartersFont.data;

 function append(text, side, edge, anchor) {
  if (!text) return 0;
  const label = document.createElementNS(root.namespaceURI, 'text');
  for (const [name, value] of Object.entries({
   'data-designation': side, x: edge, y: baseline, 'text-anchor': anchor,
   'font-family': 'Arial, sans-serif', 'font-size': size, 'font-weight': 'bold', fill: 'black'
  })) label.setAttribute(name, String(value));
  label.textContent = text;
  root.appendChild(label);

  // Reserve room for the label even when the SVG viewer uses a fallback font.
  const advance = Array.from(text).reduce((sum, char) =>
   sum + (glyphs[char]?.ha ?? glyphs.W.ha), 0);
  return Math.ceil(size * advance / resolution) + gap + 4;
 }

 const leftSpace = append(leftText, 'left', x - gap, 'end');
 const rightSpace = append(rightText, 'right', x + width + gap, 'start');
 const fullWidth = width + leftSpace + rightSpace;
 root.setAttribute('viewBox', [x - leftSpace, y, fullWidth, height].join(' '));
 root.setAttribute('width', String(fullWidth));
 return new XMLSerializer().serializeToString(root);
}
