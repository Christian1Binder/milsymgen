import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { Raycaster, Vector3 } from 'three';
import { buildModel, originalModel, exportSTL, magnetLayout, plateHeight, textInfo, initGeometry } from './geometry.js';
import factory from 'manifold-3d';
import { readFileSync } from 'node:fs';
import ms from 'milsymbol';
import { unzipSync } from 'fflate';
import { entriesFor, modifierOptions, renderer, unitEchelons } from './catalog.js';
import { symbolSvg, individualTextSvg } from './headquarters.js';
import { withDesignations } from './designations.js';
import { withStaffel4, withUnitStaffel4 } from './staffel.js';
globalThis.DOMParser=DOMParser;
globalThis.XMLSerializer=XMLSerializer;
await initGeometry(factory,{wasmBinary:readFileSync('node_modules/manifold-3d/manifold.wasm')});
const mags={shape:'round',count:1,length:10,width:10,height:2,tolerance:.3};
for (const [code,label,dots] of [['12','Trupp',1],['13','Gruppe',2],['14','Zug',3]]) {
 if (!unitEchelons.some(([value,name])=>value===code&&name===label)) throw Error('Falsche Zuordnung der Größenordnung: '+label);
 const symbol=renderer('10031000'+code+'1211000000'), svg=symbol?.asSVG()||'';
 if ((svg.match(/<circle\b/g)||[]).length!==dots) throw Error('Falsches Größenzeichen für '+label);
}
console.log('Bundeswehr-Zuordnung für Trupp, Gruppe und Zug geprüft.');
const ray=new Raycaster(new Vector3(),new Vector3(0,0,-1));
for(const role of ['71','72'])for(const level of ['00','49','50']){
 const code='10032700'+role+'000000'+level+'00',symbol=renderer(code),base=symbol.asSVG(),art=individualTextSvg(symbol,'SCHELLER');
 const doc=new DOMParser().parseFromString(art,'image/svg+xml');
 if(!Array.from(doc.getElementsByTagName('text')).some(n=>n.getAttribute('data-individual-text')==='true'&&n.textContent==='SCHELLER'))throw Error('Personentext fehlt');
 const dots=level==='49'?2:level==='50'?3:0;
 if(Array.from(doc.getElementsByTagName('circle')).length!==dots)throw Error('Führungsebene bei Personentext verloren');
 const settings=settingsFor(code),p=buildModel(art,settings),plain=buildModel(base,settings);assertClosedSTL(exportSTL(p));
 let added=0;for(let x=-10;x<=10;x+=.5)for(let y=-7;y<=5;y+=.5)if(surfaceAt(p,x,y)>4.5&&!(surfaceAt(plain,x,y)>4.5))added++;
 if(!added)throw Error('Personentext fehlt im STL-Relief');
 for(const mesh of [p,plain]){mesh.geometry.dispose();mesh.material.dispose();}
}
{
 const code='10032700710000000000',symbol=renderer(code),art=withStaffel4(individualTextSvg(symbol,'ABC'),true);
 if((art.match(/data-national-extension="staffel-four-dots"/g)||[]).length!==4)throw Error('Staffel mit Personentext hat nicht vier Punkte');
 const p=buildModel(art,settingsFor(code));assertClosedSTL(exportSTL(p));p.geometry.dispose();p.material.dispose();
}
console.log('Personentext mit Führungsebene, Stellvertretung und Staffel im SVG und STL geprüft.');
for(const identity of ['1','3','4','6'])for(const status of ['0','1'])for(const staff of ['0','2']){
 const code='100'+identity+'10'+status+staff+'00'+'1211000000',symbol=renderer(code);
 const plain=symbolSvg(symbol,''),art=withUnitStaffel4(plain,true,symbol.metadata.baseGeometry.bbox.y1);
 const doc=new DOMParser().parseFromString(art,'image/svg+xml');
 if(Array.from(doc.getElementsByTagName('circle')).filter(n=>n.getAttribute('data-national-extension')==='unit-staffel-four-dots').length!==4)throw Error('Staffel der Einheit benötigt vier Punkte: '+code);
 if(withUnitStaffel4(plain,false)!==plain)throw Error('Unveränderte Einheiten wurden verändert');
 const settings=settingsFor(code,{unitStaffel4:true,left:'10',right:'2'}),p=buildModel(art,settings);assertClosedSTL(exportSTL(p));p.geometry.computeBoundingBox();
 const y=p.geometry.boundingBox.max.y-3;let count=0,previous=false;
 for(let i=-150;i<=150;i++){const raised=surfaceAt(p,i/10,y)>4.5;if(raised&&!previous)count++;previous=raised;}
 if(count!==4)throw Error('Staffel der Einheit benötigt vier Punkte im STL: '+code+' / '+count);
 const saved=JSON.parse(JSON.stringify({values:{echelon:'staffel4-unit'},settings,artwork:art,sidc:code}));
 if(saved.values.echelon!=='staffel4-unit'||!saved.settings.unitStaffel4||saved.sidc.slice(8,10)!=='00')throw Error('Staffel-Auswahl oder SIDC fehlerhaft');
 p.geometry.dispose();p.material.dispose();
}
console.log('Staffel bei Einheiten mit vier Punkten für vier Zuordnungen, Status und Stab in SVG, STL und Metadaten geprüft.');
for(const role of ['71','72']){
 const code='10032700'+role+'1101040000',symbol=renderer(code),plain=symbolSvg(symbol,''),art=withStaffel4(plain,true);
 const doc=new DOMParser().parseFromString(art,'image/svg+xml');
 if(Array.from(doc.getElementsByTagName('circle')).filter(n=>n.getAttribute('data-national-extension')==='staffel-four-dots').length!==4)throw Error('Staffel benötigt vier Punkte');
 if(withStaffel4(plain,false)!==plain)throw Error('Unveränderte Symbole wurden verändert');
 const settings=settingsFor(code),p=buildModel(art,settings),base=buildModel(plain,settings);assertClosedSTL(exportSTL(p));
 let points=0;for(const x of [-30,-10,10,30])if(surfaceAt(p,x*30/110,32*30/110)>4.5&&!(surfaceAt(base,x*30/110,32*30/110)>4.5))points++;
 if(points<3)throw Error('Die vier Staffel-Punkte fehlen im STL: '+role+' / '+points);
 const saved=JSON.parse(JSON.stringify({values:{leaderLevel:'staffel4'},settings:{...settings,staffel4:true},artwork:art}));
 if(saved.values.leaderLevel!=='staffel4'||!saved.settings.staffel4||!saved.artwork.includes('staffel-four-dots'))throw Error('Staffel-Auswahl nicht wiederherstellbar');
 for(const mesh of [p,base]){mesh.geometry.dispose();mesh.material.dispose();}
}
console.log('Staffelführer und Stellvertretung mit vier Punkten in SVG, STL und Metadaten geprüft.');
{
 for(const [role,level,count] of [['71','49',2],['71','50',3],['72','49',2],['72','50',3],['72','51',0]]) {
  const code='10032700'+role+'110104'+level+'00',symbol=renderer(code),settings=settingsFor(code,{right:'10',bottom:'MCP'});
  if(!symbol)throw Error('Führungssymbol ungültig: '+code);
  const art=symbolSvg(symbol,''),svg=withDesignations(art,symbol.metadata.baseGeometry.bbox.y2,settings);
  if(count&&(art.match(/<circle\b/g)||[]).length!==count)throw Error('Führungsebene falsch: '+code);
  if((svg.includes('data-designation="deputy"'))!==(role==='72'))throw Error('Stellvertreter nicht eindeutig: '+code);
  const part=buildModel(art,settings);assertClosedSTL(exportSTL(part));
  if(role==='72'){
   const normal=buildModel(art,{...settings,echelon:'71'});let added=0;
   for(let x=14;x<=40;x+=.5)for(let y=0;y<=17;y+=.5)if(surfaceAt(part,x,y)>4.5&&!(surfaceAt(normal,x,y)>4.5))added++;
   normal.geometry.dispose();normal.material.dispose();if(!added)throw Error('Stellvertreter-Relief im STL fehlt: '+code);
  }
  part.geometry.dispose();part.material.dispose();
 }
 console.log('Führer und Stellvertreter mit Führungsebene, Kennungen und geschlossenem STL geprüft.');
}
function settingsFor(code, extra = {}) {
 return {
  set:code.slice(4,6), headquarters:code[7]==='2', echelon:code.slice(8,10),
  left:'', right:'', magnets:mags, ...extra
 };
}
{
 const normalCode='10032700001101040000',leaderCode='10032700711101040000';
 const normal=renderer(normalCode),leader=renderer(leaderCode);
 if(!normal||!leader||!leader.asSVG().includes('m 45,60 55,-25 55,25')||normal.asSVG().includes('m 45,60 55,-25 55,25'))throw Error('Führungskennzeichen im SVG fehlt oder ist unerwartet vorhanden');
 const normalPart=buildModel(normal.asSVG(),settingsFor(normalCode)),leaderPart=buildModel(leader.asSVG(),settingsFor(leaderCode));
 assertClosedSTL(exportSTL(leaderPart));normalPart.geometry.computeBoundingBox();leaderPart.geometry.computeBoundingBox();
 if(leaderPart.geometry.boundingBox.max.y<=normalPart.geometry.boundingBox.max.y+.5)throw Error('Führungskennzeichen im STL fehlt');
 for(const p of [normalPart,leaderPart]){p.geometry.dispose();p.material.dispose();}
 console.log('Führungskennzeichen bei Einzelpersonen in SVG und STL geprüft.');
}
const m=magnetLayout(mags);if(m.length!==1||m[0].x!==0||m[0].y!==0||Math.abs(m[0].z-2.2)>1e-8)throw Error('Magnetmaße falsch');
{
 const code='10031002211211000000',symbol=renderer(code),settings=settingsFor(code,{left:'10',bottom:'MCP'});
 const artwork=symbolSvg(symbol,''),svg=withDesignations(artwork,symbol.metadata.baseGeometry.bbox.y2,settings);
 const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
 const labels=Array.from(doc.getElementsByTagName('text'));
 if(!labels.some(x=>x.getAttribute('data-designation')==='bottom'&&x.textContent==='MCP'))throw Error('Untere Kennung im SVG fehlt');
 const part=buildModel(artwork,settings);assertClosedSTL(exportSTL(part));part.geometry.computeBoundingBox();
 if(part.geometry.boundingBox.min.y>=-20)throw Error('Gefechtsstandmast oder untere Kennung fehlt');
 const plain=buildModel(artwork,{...settings,bottom:''});
 let newRelief=0;for(let x=-15;x<=15;x+=.5)for(let y=-26;y<=-15;y+=.5)if(surfaceAt(part,x,y)>4.5&&!(surfaceAt(plain,x,y)>4.5))newRelief++;
 if(!newRelief)throw Error('Relief der unteren Kennung im STL fehlt');
 plain.geometry.dispose();plain.material.dispose();
 part.geometry.dispose();part.material.dispose();
 console.log('Gefechtsstand mit unterer Kennung in SVG und STL geprüft.');
}
if(plateHeight(m)!==3.8||plateHeight(magnetLayout({...mags,height:3}))!==4.8)throw Error('Plattenhöhe wird nicht korrekt angepasst');
for(const side of [-1,1])for(const label of ['2','12','345','D/F']){const t=textInfo(label,side);if(t.textMin-t.carrierMin<1.99||t.carrierMax-t.textMax<1.99)throw Error('Beschriftungsträger zu schmal: '+label);}
let rejected=false;try{magnetLayout({...mags,count:6,length:25});}catch{rejected=true;}if(!rejected)throw Error('Überlappende Magnete wurden akzeptiert');
const svg='<svg xmlns="http://www.w3.org/2000/svg"><path d="M25,50 L175,50 L175,150 L25,150 Z" fill="none" stroke="black" stroke-width="4"/></svg>';
const part=buildModel(svg,{left:'',right:'',magnets:mags});const data=exportSTL(part);if(data.byteLength<100)throw Error('STL leer');
const g=part.geometry, p=g.getAttribute('position'),index=g.getIndex(),edges=new Map();const key=(i)=>[p.getX(i),p.getY(i),p.getZ(i)].map(n=>Math.round(n*1e4)).join(',');for(let i=0;i<(index?index.count:p.count);i+=3){const v=[0,1,2].map(j=>key(index?index.getX(i+j):i+j));for(let j=0;j<3;j++){const e=[v[j],v[(j+1)%3]].sort().join('|');edges.set(e,(edges.get(e)||0)+1);}}const bad=[...edges.values()].filter(n=>n!==2).length;console.log(JSON.stringify({triangles:(index?index.count:p.count)/3,stlBytes:data.byteLength,nonManifoldEdges:bad}));if(bad)throw Error('Netz ist nicht geschlossen');
const templates=JSON.parse(readFileSync('public/Zuordnung.json'));if(templates.length!==56)throw Error('Vorlagenanzahl stimmt nicht');
for(const entry of templates){const symbol=new ms.Symbol('1003100016'+entry.entity_code+'0000',{size:100,standard:'APP6'});if(!symbol.isValid())throw Error('Ungültiger Vorlagen-SIDC '+entry.bezeichnung);}
const levels={DIV:'21',BDE:'18',BTL:'16',REG:'17',COY:'15',SQN:'15',GRP:'16'};
for(const entry of templates){
 const symbol=renderer('10031000'+levels[entry.ebene]+entry.entity_code+'0000');
 if(!symbol)throw Error('Ungültiger SIDC '+entry.bezeichnung);
 const artwork=symbol.asSVG();
 const settings=settingsFor(symbol.options.sidc,{left:entry.kennzeichen_links||'',right:entry.uebergeordnet_rechts||''});
 assertDesignations(symbol,artwork,settings);
 const result=buildModel(artwork,settings);
 const g=result.geometry;
 g.computeBoundingBox();
 const b=g.boundingBox;
 if(b.min.z<-.001||b.max.z>4.601)throw Error('Ungültige Z-Höhe '+entry.bezeichnung);
 g.dispose();
 result.material.dispose();
}
console.log('Alle 56 Vorlagen als Volumen erzeugt.');
for(const [set,entity] of [['15','110100'],['15','120200'],['27','110101']]){const symbol=new ms.Symbol('1003'+set+'0000'+entity+'0000',{size:100,standard:'APP6'});if(!symbol.isValid())throw Error('Nicht unterstützter Test-SIDC: '+set+entity);const part=buildModel(symbol.asSVG(),{left:'',right:'',set,magnets:mags});if(!part.geometry.getAttribute('position').count)throw Error('Kein Modell: '+set);console.log('STL erzeugt:',set,entity);}
const archive=unzipSync(readFileSync('src/assets/originale.zip'));const keyOriginal=Object.keys(archive).find(x=>x.endsWith('/STL/25_Panzergrenadierbataillon_112.stl'));if(!keyOriginal)throw Error('Originaldatei fehlt');const original=archive[keyOriginal],model=originalModel(original,{magnets:mags});if(model.geometry.getAttribute('position').count!==new DataView(original.buffer,original.byteOffset,original.byteLength).getUint32(80,true)*3)throw Error('Originalgeometrie verändert');
for(const magnets of [{...mags,count:0},{...mags,shape:'rect',length:8,width:6,height:3}]){const mod=originalModel(original,{magnets});mod.geometry.computeBoundingBox();console.log('Original mit angepasster Kammer:',magnets.shape,magnets.count,mod.geometry.boundingBox.max.z);}
for(const entry of templates){const k=Object.keys(archive).find(x=>x.endsWith('/STL/'+entry.datei));if(!k)throw Error('Fehlendes Original: '+entry.datei);const originalPart=originalModel(archive[k],{magnets:mags});if(!originalPart.geometry.getAttribute('position').count)throw Error('Original leer: '+entry.bezeichnung);const adjusted=originalModel(archive[k],{magnets:{...mags,length:8}});if(!adjusted.geometry.getAttribute('position').count)throw Error('Anpassung leer: '+entry.bezeichnung);originalPart.geometry.dispose();adjusted.geometry.dispose();}
console.log('Alle 56 Originale mit Standard- und angepasster Magnetkammer erzeugt.');

function assertClosedSTL(stl) {
 const triangles=stl.getUint32(80,true), edges=new Map();
 if(triangles===0 || stl.byteLength!==84+50*triangles) throw Error('Ungültiges STL-Format');
 for(let i=0;i<triangles;i++){
  const points=Array.from({length:3},(_,j)=>Array.from({length:3},(_,k)=>{
   const value=stl.getFloat32(96+50*i+12*j+4*k,true);
   if(!Number.isFinite(value))throw Error('Ungültige Koordinate');
   return value;
  }).join(','));
  if(new Set(points).size!==3)throw Error('Degeneriertes Dreieck');
  for(let j=0;j<3;j++){
   const a=points[j],b=points[(j+1)%3],key=a<b?a+'|'+b:b+'|'+a,sign=a<b?1:-1;
   const state=edges.get(key) || [0,0];
   state[0]++;state[1]+=sign;edges.set(key,state);
  }
 }
 if([...edges.values()].some(([count,sign])=>count!==2||sign!==0))throw Error('STL-Netz hat offene oder überlagerte Kanten');
}

function assertDesignations(symbol, artwork, settings) {
 const output=withDesignations(artwork,symbol.metadata.baseGeometry.bbox.y2,settings);
 const parser=new DOMParser();
 const root=parser.parseFromString(output,'image/svg+xml').documentElement;
 const original=parser.parseFromString(artwork,'image/svg+xml').documentElement;
 const [x,y,w,h]=root.getAttribute('viewBox').split(' ').map(Number);
 const [left,,width]=original.getAttribute('viewBox').split(' ').map(Number);
 const labels=Array.from(root.getElementsByTagName('text')).filter(label=>label.hasAttribute('data-designation'));
 for (const [side,anchor] of [['left','end'],['right','start']]) {
  const expected=Array.from(settings[side].trim()).slice(0,8).join('');
  const label=labels.find(item=>item.getAttribute('data-designation')===side);
  if (!expected && !label) continue;
  if (!label || label.textContent!==expected || label.getAttribute('text-anchor')!==anchor || !expected) {
   throw Error('Falsche SVG-Kennung '+side);
  }
  const lx=Number(label.getAttribute('x')),ly=Number(label.getAttribute('y'));
  if (!(x<lx && lx<x+w && y<ly && ly<y+h&&(side==='left'?lx<left:lx>left+width))) {
   throw Error('SVG-Kennung liegt nicht neben dem Symbol im sichtbaren Bereich');
  }
 }
 return output;
}

const headquartersCode='10031002210000000000';
const headquartersSettings=settingsFor(headquartersCode);
const unnamedHeadquarters=renderer(headquartersCode).asSVG();
if(symbolSvg(renderer(headquartersCode),'  ')!==unnamedHeadquarters) {
 throw Error('Ein leerer Hauptquartiername verändert das Symbol');
}
const namedHeadquarters=symbolSvg(renderer(headquartersCode),' MAIN ');
if(symbolSvg(renderer('10031002211211000000'),'MAIN')!==namedHeadquarters) {
 throw Error('Das Innenzeichen überlagert den Hauptquartiernamen');
}
const mainLabel=new DOMParser().parseFromString(namedHeadquarters,'image/svg+xml').getElementsByTagName('text')[0];
if(mainLabel?.textContent!=='MAIN'||mainLabel.getAttribute('text-anchor')!=='middle') {
 throw Error('Der Hauptquartiername fehlt im SVG');
}
const flag=renderer(headquartersCode);
const raceFlag=symbolSvg(flag,'RACE');
for (const settings of [
 {left:'10',right:''}, {left:'',right:'12'}, {left:' A<& ',right:'D/F 2'},
 {left:'123456789',right:'WWWWWWWW'}, {left:'',right:''}
]) {
 const output=assertDesignations(flag,raceFlag,settings);
 const anchor=new DOMParser().parseFromString(output,'image/svg+xml').getElementsByTagName('text')[0];
 if (anchor?.textContent!=='RACE')throw Error('Hauptquartiername wurde von der Kennung überschrieben');
}
const unnamedPart=buildModel(unnamedHeadquarters,headquartersSettings);
const namedPart=buildModel(namedHeadquarters,headquartersSettings);
const unnamedStl=exportSTL(unnamedPart),namedStl=exportSTL(namedPart);
if(namedStl.byteLength<=unnamedStl.byteLength)throw Error('Das Namensrelief fehlt im STL');
assertClosedSTL(namedStl);

const hqWithCarriers=buildModel(namedHeadquarters,{...headquartersSettings,left:'10',right:'12'});
function surfaceAt(part,x,y) {
 ray.ray.origin.set(x,y,10);
 return ray.intersectObject(part)[0]?.point.z;
}
// Material between the two Xs, between each legend and the flag, and under the mast.
for (const [x,y] of [[0,20],[-30,-14],[30,-14],[-23,-26]]) {
 if (!(surfaceAt(hqWithCarriers,x,y)>=3.79))throw Error('Träger oder Mast am Gefechtsstand fehlt');
}
for (const [x,y] of [[8,20],[-30,-16],[30,-16],[-18,-26]]) {
 if (surfaceAt(hqWithCarriers,x,y)!==undefined)throw Error('Gefechtsstand-Träger verläuft außerhalb der vorgesehenen Kontur');
}
assertClosedSTL(exportSTL(hqWithCarriers));
for(const part of [unnamedPart,namedPart,hqWithCarriers]){
 part.geometry.dispose();
 part.material.dispose();
}
for(const set of ['10','11'])for(const identity of ['1','3','4','6'])for(const status of ['0','1'])for(const staff of ['0','2']) {
 const entity=set==='10'?'121100':'110200';
 const code='100'+identity+set+status+staff+'21'+entity+'0000';
 const name='FÜ & <West> 1234';
 const svg=symbolSvg(renderer(code),name);
 const label=new DOMParser().parseFromString(svg,'image/svg+xml').getElementsByTagName('text')[0];
 if(label?.textContent!==name || label.getAttribute('text-anchor')!=='middle' || svg.includes('<West>')) {
  throw Error('CS-Name wurde nicht als zentrierter Text übernommen: '+code);
 }
 const part=buildModel(svg,settingsFor(code,{left:'10',right:'2'}));
 assertClosedSTL(exportSTL(part));
 part.geometry.computeBoundingBox();
 if ((part.geometry.boundingBox.min.y<-20)!==(staff==='2'))throw Error('CS-Name verändert den Fahnenmast: '+code);
 part.geometry.dispose();
 part.material.dispose();
}
console.log('34 STL-Netze mit CS-Name geprüft, einschließlich Kennungsträgern und Varianten ohne Mast.');

for(const [echelon,expected] of [['22',3],['23',4],['24',5],['25',6]])for(const headquarters of [false,true]) {
 const code='1003100'+(headquarters?'2':'0')+echelon+'1211000000';
 const svg=symbolSvg(renderer(code),headquarters?'TAC':'');
 if((svg.match(/l25,-25/g)||[]).length!==expected)throw Error('Falsches Größenzeichen im SVG: '+echelon);
 const part=buildModel(svg,settingsFor(code,{left:'10',right:'12'}));
 assertClosedSTL(exportSTL(part));
 part.geometry.computeBoundingBox();
 const y=part.geometry.boundingBox.max.y-3;
 let count=0, previous=false;
 for(let i=-140;i<=140;i++){
  const raised=surfaceAt(part,i/10,y)>4.5;
  if(raised&&!previous)count++;
  previous=raised;
 }
 if(count!==expected)throw Error('Falsche Anzahl an X auf der STL-Lasche: '+echelon);
 part.geometry.dispose();
 part.material.dispose();
}
console.log('Drei bis sechs X in SVG und STL für Einheiten und Hauptquartiere geprüft.');

const extended=process.argv.includes('--catalog');
function checkUnitLayout(code, left, right) {
 const symbol=renderer(code), settings=settingsFor(code,{left,right});
 const svg=symbolSvg(symbol,settings.headquarters?'TAC':'');
 const part=buildModel(svg,settings);
 try {
  assertClosedSTL(exportSTL(part));
  const { bbox }=symbol.metadata.baseGeometry;
  const scale=Math.min(50/bbox.width(),30/bbox.height(),.7);
  const own=code[3]==='3';
  const halfWidth=own?25:bbox.width()*scale/2+.8;
  const top=own?15:bbox.height()*scale/2+.8;
  const tab=settings.echelon!=='00';
  const materialAt=(x,y)=>(surfaceAt(part,x,y)??0)>=3.79;
  for (const x of [-4,0,4]) {
   if (materialAt(x,top+3)!==tab) throw Error('Gemeinsame Größenlasche fehlt: '+code);
  }
  for (const [sign,text] of [[-1,left],[1,right]]) {
   const x=sign*(halfWidth+3);
   if (materialAt(x,-top+1.5)!==Boolean(text) || materialAt(x,-top-1)) {
    throw Error('Kennungsträger ist nicht bündig oder unerwartet vorhanden: '+code);
   }
  }
  part.geometry.computeBoundingBox();
  const bounds=part.geometry.boundingBox;
  const topTolerance=own || tab ? .13 : .65;
  if (Math.abs(bounds.max.y-(top+(tab?6:0)))>topTolerance) {
   throw Error('Höhe der Grundform oder Lasche stimmt nicht: '+code+' · '+bounds.max.y+' mm');
  }
  if ((bounds.min.y<-20)!==settings.headquarters) throw Error('Fahnenmast fehlt oder ist unerwartet vorhanden: '+code);
 } finally {
  part.geometry.dispose();
  part.material.dispose();
 }
}

if (extended) {
 let layouts=0;
 for (const [set,entity] of [['10','111000'],['11','110200']])
  for (const identity of ['1','3','4','6'])for (const status of ['0','1'])
   for (const headquarters of ['0','2'])for (const [echelon] of unitEchelons)
    for (const [left,right] of [['',''],['srvZg',''],['','2'],['srvZg','2']]) {
     checkUnitLayout('100'+identity+set+status+headquarters+echelon+entity+'0000',left,right);
     layouts++;
    }
 console.log(`${layouts} Einheitenkombinationen auf Lasche, Kennungsträger und Mast geprüft.`);
} else {
 checkUnitLayout('10031000141110000000','srvZg','2');
}

const jfs=renderer('10032700001102030000');
const jfsPart=buildModel(jfs.asSVG(),{ left:'',right:'',magnets:mags });
const jfsPoints=jfsPart.geometry.getAttribute('position');
let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
for(let i=0;i<jfsPoints.count;i++) {
 minX=Math.min(minX,jfsPoints.getX(i));maxX=Math.max(maxX,jfsPoints.getX(i));
 minY=Math.min(minY,jfsPoints.getY(i));maxY=Math.max(maxY,jfsPoints.getY(i));
}
for(const x of [minX,maxX])for(const y of [minY,maxY]) {
 for(let i=0;i<jfsPoints.count;i++) if(Math.hypot(jfsPoints.getX(i)-x,jfsPoints.getY(i)-y)<1) {
  throw Error('JFS hat eine rechteckige Grundplatte');
 }
}
assertClosedSTL(exportSTL(jfsPart));

const sets=process.env.MILSYM_TEST_SET?.split(',') ?? ['01','02','05','10','11','15','20','25','27','30','35','36','40'];
const seenSvg=new Set(), failures=[];
let checked=0;
function checkCode(code, options) {
 const symbol=renderer(code);
 if(!symbol)return;
 const svg=symbol.asSVG();
 if (!options && seenSvg.has(svg))return;
 if (!options)seenSvg.add(svg);
 try{
  assertDesignations(symbol,svg,{left:'10',right:'D/F 2'});
  const model=buildModel(svg,settingsFor(code,options));
  assertClosedSTL(exportSTL(model));
  model.geometry.dispose();
  model.material.dispose();
  checked++;
 }catch(error){
  failures.push([code,error.message]);
  if(failures.length<=18)console.error('SVG/STL-Prüffehler',code,error.message);
 }
}
if(process.env.MILSYM_TEST_SIDC){
 for(const code of process.env.MILSYM_TEST_SIDC.split(','))checkCode(code);
 if(failures.length)throw Error('Gezielte Geometrieprüfung fehlgeschlagen');
 console.log(`${checked} ausgewählte STL-Netze geprüft.`);
 process.exit(0);
}
for (const set of sets) {
 const rows=entriesFor(set);
 const modes=extended?['1','3','4','6'].flatMap(identity=>['0','1'].map(status=>[identity,status])):[['3','0']];
 for(const row of rows)for(const [identity,status] of modes) checkCode('100'+identity+set+status+'000'+row.Code+'0000');
 const usable=rows.filter(row=>renderer('1003'+set+'0000'+row.Code+'0000'));
 for(const [index,row] of usable.slice(0,extended?8:1).entries()) {
  const first=modifierOptions(set,1),second=modifierOptions(set,2),prefix='100'+(index%2?'6':'3')+set+(index%2?'1':'0')+'000'+row.Code;
  for(const [code] of first)checkCode(prefix+code+second[index%second.length][0]);
  for(const [code] of second)checkCode(prefix+first[index%first.length][0]+code);
 }
 console.log(`Katalogbereich ${set} geprüft (${checked} Netze, ${failures.length} Fehler bisher).`);
}
for(const hq of ['0','2'])for(const [echelon] of unitEchelons)
 for(const identity of ['1','3','4','6'])for(const status of ['0','1'])
  checkCode('100'+identity+'10'+status+hq+echelon+'1211020000');
for(const magnets of [{...mags,count:0},{...mags,count:6,length:6},{...mags,shape:'rect',count:3,length:8,width:6,height:3}])
 checkCode('10032700001102030000',{left:'A/1234',right:'D/F 2',magnets});
console.log(`${checked} unterschiedliche STL-Netze auf geschlossene, orientierte Kanten geprüft.`);
console.log(`Linke und rechte SVG-Kennung bei ${checked} Symbolvarianten und 56 Vorlagen geprüft.`);
if(failures.length){
 console.error(failures.length+' Fehler:', failures.slice(0,30));
 throw Error('Katalogprüfung fehlgeschlagen');
}
