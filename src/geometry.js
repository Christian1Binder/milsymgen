import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import fontData from 'three/examples/fonts/helvetiker_bold.typeface.json';
const font=new FontLoader().parse(fontData);
let M;
export async function initGeometry(factory,options={}){M=await factory(options);M.setup();}
export function magnetLayout(p){
 const {shape,count,length,width,height,tolerance}=p;
 for(const [name,value] of Object.entries({count,length,width,height,tolerance}))if(!Number.isFinite(value))throw Error(`${name}: ungültiger Wert`);
 if(!['round','rect'].includes(shape)||!Number.isInteger(count)||count<0||count>6)throw Error('Bitte 0 bis 6 Magnete wählen.');
 if(count===0)return [];
 if(length<=0||width<=0||height<=0||tolerance<0||tolerance>1)throw Error('Magnetmaße und Toleranz prüfen.');
 const w=length+tolerance,h=(shape==='round'?length:width)+tolerance,z=height+Math.min(tolerance,.2);
 if(w>46||h>26||z>15)throw Error('Magnete passen nicht in die Platte: maximal 46 × 26 mm und 15 mm Kammerhöhe inklusive Toleranz.');
 const cols=Math.min(count,Math.ceil(Math.sqrt(count*50/30))),rows=Math.ceil(count/cols),dx=48/cols,dy=28/rows;
 if(w+1>dx||h+1>dy)throw Error('Magnete überschneiden sich oder passen nicht mit 1 mm Abstand in die Platte.');
 return Array.from({length:count},(_,i)=>({x:(i%cols-(cols-1)/2)*dx,y:(Math.floor(i/cols)-(rows-1)/2)*dy,w,h,z}));
}
function box(w,h,d,x,y,z){return M.Manifold.cube([w,h,d],true).translate([x,y,z]);}
function triangles(g,transform=(x,y)=>[x,y]){
 const p=g.getAttribute('position'),ix=g.getIndex(),n=ix?ix.count:p.count,poly=[];
 for(let i=0;i<n;i+=3){let t=[0,1,2].map(j=>{const k=ix?ix.getX(i+j):i+j;return transform(p.getX(k),p.getY(k));});const area=(t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]);if(Math.abs(area)<1e-8)continue;if(area<0)t.reverse();poly.push(t);}
 return poly;
}
const HALF_PLATE=25.8;
export function textInfo(text,side){if(!text)return null;const shapes=font.generateShapes(text,5.7),g=new THREE.ShapeGeometry(shapes);g.computeBoundingBox();const bounds=g.boundingBox,width=Math.max(8,bounds.max.x-bounds.min.x+4),inner=HALF_PLATE-.2,carrierMin=side<0?-inner-width:inner,carrierMax=carrierMin+width,x=carrierMin+2-bounds.min.x;return {width,side,carrierMin,carrierMax,textMin:x+bounds.min.x,textMax:x+bounds.max.x,polys:triangles(g,(px,py)=>[px+x,py-13])};}
function relief(svg,set='10'){const loader=new SVGLoader(),parsed=loader.parse(svg),all=[],tf=(x,y)=>set==='10'?[x/3-100/3,y<50?15+(50-y)*6/35:30-y*.3]:[(x-100)*.3,(100-y)*.22];for(const path of parsed.paths){const style=path.userData.style||{},fill=String(style.fill||'').toLowerCase();if(['black','#000','#000000'].includes(fill)){const shapes=SVGLoader.createShapes(path);if(shapes.length)all.push(...triangles(new THREE.ShapeGeometry(shapes,20),tf));}if(style.stroke&&style.stroke!=='none')for(const sub of path.subPaths){const g=SVGLoader.pointsToStroke(sub.getPoints(32),style);if(g)all.push(...triangles(g,tf));}}
 const doc=new DOMParser().parseFromString(svg,'image/svg+xml');for(const t of Array.from(doc.getElementsByTagName('text'))){const value=t.textContent||'',size=Number(t.getAttribute('font-size'))||20,x=Number(t.getAttribute('x'))||0,y=Number(t.getAttribute('y'))||0,shapes=font.generateShapes(value,size),g=new THREE.ShapeGeometry(shapes,12);g.computeBoundingBox();const width=g.boundingBox?g.boundingBox.max.x-g.boundingBox.min.x:0,anchor=t.getAttribute('text-anchor'),shift=anchor==='middle'?width/2:anchor==='end'?width:0;all.push(...triangles(g,(px,py)=>set==='10'?[(px+x-shift)/3-100/3,30-y*.3+py*.3]:[(px+x-shift-100)*.3,(100-y+py)*.22]));}
 return all;}
export function buildModel(svg,settings){
 if(!M)throw Error('Geometrie-Bibliothek ist noch nicht geladen.');const magnets=magnetLayout(settings.magnets),left=textInfo(settings.left.trim().slice(0,8),-1),right=textInfo(settings.right.trim().slice(0,8),1);
 const plate=plateHeight(magnets);let part=box(51.6,31.6,plate,0,0,plate/2).add(box(12,6,plate,0,17.9,plate/2));
 for(const item of [left,right])if(item)part=part.add(box(item.width,11,plate,(item.carrierMin+item.carrierMax)/2,-10,plate/2));
 for(const m of magnets){const cut=settings.magnets.shape==='round'?M.Manifold.cylinder(m.z,m.w/2,m.w/2,96).translate([m.x,m.y,.8]):box(m.w,m.h,m.z,m.x,m.y,.8+m.z/2);part=part.subtract(cut);}
 const polygons=[...relief(svg,settings.set),...(left?.polys||[]),...(right?.polys||[])];if(polygons.length){const section=new M.CrossSection(polygons,'Positive');part=part.add(section.extrude(.82).translate([0,0,plate-.02]));}
 if(part.status()!=='NoError'||part.numTri()===0)throw Error('Geometrie konnte nicht geschlossen werden: '+part.status());
 const components=part.decompose();const disconnected=components.filter(c=>c.volume()>1e-6).length!==1;for(const c of components)c.delete();if(disconnected){part.delete();throw Error('Das Zeichen erzeugt freistehende Teile. Bitte eine andere Symbolkonfiguration wählen.');}
 return manifoldToMesh(part);
}
function manifoldToMesh(part){const mesh=part.getMesh(),pos=new Float32Array(mesh.vertProperties.length/mesh.numProp*3);for(let i=0;i<pos.length/3;i++)for(let j=0;j<3;j++)pos[i*3+j]=mesh.vertProperties[i*mesh.numProp+j];const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(pos,3));geometry.setIndex(new THREE.BufferAttribute(mesh.triVerts,1));geometry.computeVertexNormals();part.delete();return new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0x637b58}));}
export function originalModel(bytes,settings){
 const array=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),g=new STLLoader().parse(array);g.translate(-25,-15,0);const p=g.getAttribute('position'),magnets=magnetLayout(settings.magnets);const q=settings.magnets;
 if(q.shape==='round'&&q.count===1&&q.length===10&&q.height===2&&q.tolerance===.3)return new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x637b58}));
 const vertices=new Float32Array(p.array),faces=Uint32Array.from({length:p.count},(_,i)=>i),mesh=new M.Mesh({numProp:3,vertProperties:vertices,triVerts:faces});mesh.merge();let part=new M.Manifold(mesh);if(part.status()!=='NoError')throw Error('Das Originalnetz konnte nicht als geschlossener Körper eingelesen werden: '+part.status());
 part=part.add(M.Manifold.cylinder(2.24,5.17,5.17,128).translate([0,0,.78]));const height=plateHeight(magnets),delta=height-3.8;if(delta>0)part=part.warp(v=>{if(v[2]>=3.02)v[2]+=delta;});
 for(const m of magnets){const cut=q.shape==='round'?M.Manifold.cylinder(m.z,m.w/2,m.w/2,96).translate([m.x,m.y,.8]):box(m.w,m.h,m.z,m.x,m.y,.8+m.z/2);part=part.subtract(cut);}
 if(part.status()!=='NoError')throw Error('Magnetkammer konnte nicht verändert werden: '+part.status());const components=part.decompose();const disconnected=components.filter(c=>c.volume()>1e-6).length!==1;for(const c of components)c.delete();if(disconnected)throw Error('Magnetkammer erzeugt unverbundene Körper.');return manifoldToMesh(part);
}
export function plateHeight(magnets){return magnets.length?Math.max(3.8,Math.ceil((1.6+magnets[0].z-1e-8)*5)/5):3.8;}
export function exportSTL(part){part.updateMatrixWorld();return new STLExporter().parse(part,{binary:true});}
