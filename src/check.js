import { DOMParser } from '@xmldom/xmldom';
import { buildModel, exportSTL, magnetLayout, plateHeight, textInfo, initGeometry } from './geometry.js';
import factory from 'manifold-3d';
import { readFileSync } from 'node:fs';
import ms from 'milsymbol';
globalThis.DOMParser=DOMParser;
await initGeometry(factory,{wasmBinary:readFileSync('node_modules/manifold-3d/manifold.wasm')});
const mags={shape:'round',count:1,length:10,width:10,height:2,tolerance:.3};
const m=magnetLayout(mags);if(m.length!==1||m[0].x!==0||m[0].y!==0||Math.abs(m[0].z-2.2)>1e-8)throw Error('Magnetmaße falsch');
if(plateHeight(m)!==3.8||plateHeight(magnetLayout({...mags,height:3}))!==4.8)throw Error('Plattenhöhe wird nicht korrekt angepasst');
for(const side of [-1,1])for(const label of ['2','12','345','D/F']){const t=textInfo(label,side);if(t.textMin-t.carrierMin<1.99||t.carrierMax-t.textMax<1.99)throw Error('Beschriftungsträger zu schmal: '+label);}
let rejected=false;try{magnetLayout({...mags,count:6,length:25});}catch{rejected=true;}if(!rejected)throw Error('Überlappende Magnete wurden akzeptiert');
const svg='<svg xmlns="http://www.w3.org/2000/svg"><path d="M25,50 L175,50 L175,150 L25,150 Z" fill="none" stroke="black" stroke-width="4"/></svg>';
const part=buildModel(svg,{left:'',right:'',magnets:mags});const data=exportSTL(part);if(data.byteLength<100)throw Error('STL leer');
const g=part.geometry, p=g.getAttribute('position'),index=g.getIndex(),edges=new Map();const key=(i)=>[p.getX(i),p.getY(i),p.getZ(i)].map(n=>Math.round(n*1e4)).join(',');for(let i=0;i<(index?index.count:p.count);i+=3){const v=[0,1,2].map(j=>key(index?index.getX(i+j):i+j));for(let j=0;j<3;j++){const e=[v[j],v[(j+1)%3]].sort().join('|');edges.set(e,(edges.get(e)||0)+1);}}const bad=[...edges.values()].filter(n=>n!==2).length;console.log(JSON.stringify({triangles:(index?index.count:p.count)/3,stlBytes:data.byteLength,nonManifoldEdges:bad}));if(bad)throw Error('Netz ist nicht geschlossen');
const templates=JSON.parse(readFileSync('public/Zuordnung.json'));if(templates.length!==56)throw Error('Vorlagenanzahl stimmt nicht');
for(const entry of templates){const symbol=new ms.Symbol('1003100016'+entry.entity_code+'0000',{size:100,standard:'APP6'});if(!symbol.isValid())throw Error('Ungültiger Vorlagen-SIDC '+entry.bezeichnung);}
const levels={DIV:'21',BDE:'18',BTL:'16',REG:'17',COY:'15',SQN:'15',GRP:'16'};
for(const entry of templates){const symbol=new ms.Symbol('10031000'+levels[entry.ebene]+entry.entity_code+'0000',{size:100,standard:'APP6'});if(!symbol.isValid())throw Error('Ungültiger SIDC '+entry.bezeichnung);const result=buildModel(symbol.asSVG(),{left:entry.kennzeichen_links||'',right:entry.uebergeordnet_rechts||'',magnets:mags});const g=result.geometry;g.computeBoundingBox();const b=g.boundingBox;if(b.min.z<-.001||b.max.z>4.601)throw Error('Ungültige Z-Höhe '+entry.bezeichnung);if(b.max.y>21.5)throw Error('Größenzeichen liegt außerhalb der Lasche: '+entry.bezeichnung);}
console.log('Alle 56 Vorlagen als Volumen erzeugt.');
