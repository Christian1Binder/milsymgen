// National extension: four dots in sector 1. This is not encoded as an APP-6D SIDC value.
export function withStaffel4(svg, enabled) {
 if (!enabled) return svg;
 const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
 const root = document.documentElement;
 for (const x of [70,90,110,130]) {
  const dot = document.createElementNS(root.namespaceURI, 'circle');
  for (const [name,value] of Object.entries({cx:x,cy:68,r:6,fill:'black',stroke:'none','data-national-extension':'staffel-four-dots'})) dot.setAttribute(name,String(value));
  root.appendChild(dot);
 }
 return new XMLSerializer().serializeToString(root);
}

// German unit-size extension; the four-dot size has no APP-6D echelon SIDC value.
export function withUnitStaffel4(svg, enabled, frameTop = 50) {
 if (!enabled) return svg;
 const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
 const root = document.documentElement;
 const viewBox = root.getAttribute('viewBox').split(/[\s,]+/).map(Number);
 if (viewBox.length !== 4 || viewBox.some(n=>!Number.isFinite(n))) throw Error('Symbolvorschau hat keinen gültigen Sichtbereich.');
 const [x,y,width,height] = viewBox, top = Math.min(y, frameTop - 31.5);
 root.setAttribute('viewBox',[x,top,width,height+y-top].join(' '));
 root.setAttribute('height',String(height+y-top));
 for (const x of [55,85,115,145]) {
  const dot=document.createElementNS(root.namespaceURI,'circle');
  for(const [name,value] of Object.entries({cx:x,cy:frameTop-20,r:7.5,fill:'black',stroke:'none','data-national-extension':'unit-staffel-four-dots'}))dot.setAttribute(name,String(value));
  root.appendChild(dot);
 }
 return new XMLSerializer().serializeToString(root);
}
