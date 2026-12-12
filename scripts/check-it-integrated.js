import {DOMParser,XMLSerializer} from '@xmldom/xmldom';
import {readFileSync} from 'node:fs';
import {buildModel,exportSTL,initGeometry} from '../src/geometry.js';
import factory from 'manifold-3d';
globalThis.DOMParser=DOMParser;globalThis.XMLSerializer=XMLSerializer;
await initGeometry(factory,{wasmBinary:readFileSync('node_modules/manifold-3d/manifold.wasm')});
const catalogue=JSON.parse(readFileSync('src/it-signatures.json','utf8'));const lib={items:catalogue.map(x=>({sidc:'IT:'+x.id,values:{name:x.name},artwork:x.svg,settings:{set:'it',headquarters:false,echelon:'00',left:'',right:'',bottom:'',magnets:{shape:'round',count:1,length:10,width:10,height:2,tolerance:.3}}}))};
let failed=[];
for(const item of lib.items){
 try{let model=buildModel(item.artwork,item.settings);model.geometry.computeBoundingBox();let b=model.geometry.boundingBox, size=[b.max.x-b.min.x,b.max.y-b.min.y,b.max.z-b.min.z];if(['IT:sina-box','IT:switch','IT:fu-infosys-fatclient','IT:fu-infosys-thinclient','IT:fu-infosys-virtual-workstation','IT:lvn-netzwerkkernmodul','IT:lvn-teilnehmeranschaltmodul'].includes(item.sidc)&&Math.abs(size[0]-size[1])>.05)throw Error('Druckkörper nicht quadratisch: '+size);let stl=exportSTL(model);let d=new DataView(stl.buffer,stl.byteOffset,stl.byteLength);let triangles=d.getUint32(80,true);assertClosed(d);if(size.some(x=>!Number.isFinite(x)||x<=0)||size[0]>100||size[1]>100||triangles<2||stl.byteLength!==84+50*triangles)throw Error(`Abmessung oder STL ungültig ${size} ${triangles}`);model.geometry.dispose();model.material.dispose();console.log('OK',item.values.name,triangles,size.map(n=>n.toFixed(2)).join(' x '));}
 catch(e){console.log('FEHLER',item.values.name,e.message);failed.push(item.values.name+': '+e.message);}
}
console.log('Ergebnis',lib.items.length-failed.length,'/',lib.items.length);if(failed.length)process.exitCode=1;

function assertClosed(stl){const count=stl.getUint32(80,true),edges=new Map();for(let i=0;i<count;i++){const pts=Array.from({length:3},(_,j)=>Array.from({length:3},(_,k)=>{const v=stl.getFloat32(96+50*i+12*j+4*k,true);if(!Number.isFinite(v))throw Error('Ungültige Koordinate');return v}).join(','));if(new Set(pts).size!==3)throw Error('Degeneriertes Dreieck');for(let j=0;j<3;j++){const a=pts[j],b=pts[(j+1)%3],key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1,state=edges.get(key)||[0,0];state[0]++;state[1]+=sign;edges.set(key,state)}}if([...edges.values()].some(([n,s])=>n!==2||s!==0))throw Error('Nicht geschlossenes Netz')}
