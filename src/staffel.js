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
