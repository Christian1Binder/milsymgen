import { headquartersFont } from './headquarters.js';

export function designationText(value) {
 return Array.from((value || '').trim()).slice(0, 8).join('');
}

export function withDesignations(svg, frameBottom, { left, right, bottom, set, echelon }) {
 const leftText = designationText(left);
 const rightText = designationText(right);
 const bottomText = designationText(bottom);
 const deputyText = set === '27' && echelon === '72' ? 'Stv.' : '';
 if (!leftText && !rightText && !bottomText && !deputyText) return svg;

 const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
 const root = document.documentElement;
 const [x, y, width, height] = root.getAttribute('viewBox').split(/\s+/).map(Number);
 const size = Math.min(24, height * .45);
 const gap = 6;
 const baseline = Math.max(y + size, Math.min(frameBottom - 2, y + height - size / 4));
 const { glyphs, resolution } = headquartersFont.data;

 function append(text, side, edge, anchor, textBaseline = baseline) {
  if (!text) return 0;
  const label = document.createElementNS(root.namespaceURI, 'text');
  for (const [name, value] of Object.entries({
   'data-designation': side, x: edge, y: textBaseline, 'text-anchor': anchor,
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
 const rightSpace = Math.max(append(rightText, 'right', x + width + gap, 'start'),append(deputyText, 'deputy', x + width + gap, 'start', y + size));
 let bottomEdge = y + height;
 if (bottomText) {
  const label = document.createElementNS(root.namespaceURI, 'text');
  const bottomBaseline = frameBottom + size;
  for (const [name,value] of Object.entries({'data-designation':'bottom',x:100,y:bottomBaseline,'text-anchor':'middle','font-family':'Arial, sans-serif','font-size':size,'font-weight':'bold',fill:'black'})) label.setAttribute(name,String(value));
  label.textContent=bottomText;root.appendChild(label);
  bottomEdge=Math.max(bottomEdge,bottomBaseline+size*.35);
 }
 const fullWidth = width + leftSpace + rightSpace;
 root.setAttribute('viewBox', [x - leftSpace, y, fullWidth, bottomEdge-y].join(' '));
 root.setAttribute('width', String(fullWidth));
 root.setAttribute('height', String(bottomEdge-y));
 return new XMLSerializer().serializeToString(root);
}
