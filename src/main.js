import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { entriesFor, modifierOptions, renderer as symbolRenderer } from './catalog.js';
import { symbolSvg } from './headquarters.js';
import { withDesignations } from './designations.js';
import { buildModel, originalModel, exportSTL, magnetLayout, plateHeight, initGeometry } from './geometry.js';
import manifoldFactory from 'manifold-3d';
import manifoldWasm from 'manifold-3d/manifold.wasm?url';
import originalsUrl from './assets/originale.zip?url';
import { unzipSync } from 'fflate';
import templates from '../public/Zuordnung.json';
import printNotes from '../public/Druckhinweise_und_Quellen.txt?raw';
import headquartersFontNotice from '../node_modules/three/examples/fonts/droid/NOTICE?raw';
import './style.css';

const root=document.querySelector('#app');
root.innerHTML=`<header><div><small>APP-6 · 3D-DRUCK</small><h1>Symbolgenerator</h1></div><span>Lokale Verarbeitung</span></header><main><section class="panel"><h2>1 · Symbol auswählen</h2><label>Vorlage<select id="preset"><option value="">Eigenes Symbol</option></select></label><p class="hint" id="note"></p><label>Symbolbereich<select id="set"></select></label><label>Basissymbol suchen<input id="search" type="search" placeholder="Name oder Code"></label><label>Basissymbol<select id="entity" size="7"></select></label><div class="row"><label>Gesinnung<select id="identity"><option value="3">Eigene Kräfte</option><option value="4">Neutral</option><option value="6">Feindlich</option><option value="1">Unbekannt</option></select></label><label>Status<select id="status"><option value="0">Vorhanden</option><option value="1">Geplant</option></select></label></div><div class="row"><label>Größenordnung<select id="echelon"><option value="00">Keine</option><option value="14">Zug</option><option value="15">Kompanie</option><option value="16">Bataillon</option><option value="17">Regiment</option><option value="18">Brigade</option><option value="21">Division</option><option value="22">Heer (XXX)</option><option value="23">Armee (XXXX)</option></select></label><label>Stab<select id="hq"><option value="0">Nein</option><option value="2">Ja</option></select></label></div><label>Name für Datei<input id="name" value="Symbol"></label><div class="row"><label>Kennung links<input id="left" maxlength="8"></label><label>Kennung rechts<input id="right" maxlength="8"></label></div><details><summary>SIDC</summary><output id="code"></output></details></section><section class="panel preview"><h2>2 · Vorschau</h2><div id="symbol"></div><p class="hint">Beschriftungen stehen auf seitlichen Trägerflächen. Die obere Lasche trägt die Größenordnung.</p><div id="viewer"><p>Nach „3D-Modell erstellen“ erscheint hier das Modell.</p></div><div class="actions"><button id="build">3D-Modell erstellen</button><button id="download" disabled>STL herunterladen</button><button id="svg">SVG herunterladen</button></div><p id="statusText" role="status" class="hint"></p></section><section class="panel"><h2>3 · Magnet & Druck</h2><div class="spec">Grundplatte <b>50 × 30 mm</b><br>Lasche <b>6 mm</b><br>Grundkörper <b>3,8 mm</b><br>Relief <b>0,8 mm</b></div><label>Magnetform<select id="shape"><option value="round">Rund</option><option value="rect">Rechteckig</option></select></label><div class="row"><label>Anzahl<input id="count" type="number" min="0" max="6" value="1"></label><label>Toleranz (mm)<input id="tolerance" type="number" min="0" max="1" step="0.05" value="0.3"></label></div><div class="row"><label id="lengthLabel">Durchmesser (mm)<input id="length" type="number" min="0.1" step="0.1" value="10"></label><label id="widthLabel">Breite (mm)<input id="width" type="number" min="0.1" step="0.1" value="10"></label></div><label>Magnethöhe (mm)<input id="height" type="number" min="0.1" max="2.2" step="0.1" value="2"></label><p class="hint" id="pause"></p><p class="hint">Geschlossene Kammer mit 0,8 mm Boden und mindestens 0,8 mm Deckschicht. Vor dem Druck Pause und Brücken in der Slicer-Vorschau kontrollieren; ein physischer Probedruck ist erforderlich.</p><a href="./Druckhinweise_und_Quellen.txt" download>Druckhinweise und Quellen zu den Vorlagen</a></section></main>`;
const $=id=>document.getElementById(id); const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const notesLink=document.querySelector('a[download]');notesLink.href=URL.createObjectURL(new Blob([printNotes,'\n\nDroid Sans Bold\n',headquartersFontNotice],{type:'text/plain;charset=utf-8'}));notesLink.download='Druckhinweise_und_Quellen.txt';
$('height').max='14.8';
document.querySelector('.preview .hint').textContent = 'Der Träger folgt der Symbolkontur. Beschriftungsträger und Laschen entstehen bei Bedarf.';
const setNames={'01':'Luft','02':'Flugkörper','05':'Weltraum','10':'Land · Einheiten','11':'Zivile Organisationen','15':'Ausrüstung · Fahrzeuge','20':'Einrichtungen','25':'Führungssymbole · Punkte','27':'Einzelpersonen · Schützen','30':'See','35':'Unterwasser','36':'Minenkrieg','40':'Aktivitäten'};
const levels={DIV:'21',BDE:'18',BTL:'16',REG:'17',KP:'15',Kp:'15',KOMP:'15',COY:'15',SQN:'15',GRP:'16'};
const options=(items)=>items.map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('');
$('preset').insertAdjacentHTML('beforeend',options(templates.map((p,i)=>[i,p.bezeichnung+(p.datei.includes('vorlaeufig')?' · vorläufig':'')])));
const renderability=new Map();
function isRenderable(sidc){
 if(renderability.has(sidc))return renderability.get(sidc);
 if(renderability.size>=8000)renderability.clear();
 const available=Boolean(symbolRenderer(sidc));
 renderability.set(sidc,available);
 return available;
}
$('set').innerHTML=options(Object.entries(setNames).filter(([key])=>entriesFor(key).some(row=>baseSymbol(key,row.Code))));
$('set').value='10';
const mods=document.createElement('details');mods.innerHTML='<summary>Weitere Symbolmerkmale</summary><label>Merkmal 1<select id="mod1"></select></label><label>Merkmal 2<select id="mod2"></select></label>';$('hq').closest('.row').after(mods);
$('hq').parentElement.firstChild.textContent='Stab / Hauptquartier';
const hqNameLabel=document.createElement('label');
hqNameLabel.innerHTML='<span>Spezial-C2-Hauptquartiername</span><input id="hqName" maxlength="16" placeholder="z. B. MAIN" aria-describedby="hqNameHint"><span id="hqNameHint" class="hint">Optional. Der Name ersetzt das Innenzeichen und erscheint als Relief.</span>';
mods.after(hqNameLabel);
let currentSymbol=null, model=null, renderer, scene, camera, controls, display, revision=0;
function nameOf(row){
 const name=[row.Entity,row['Entity Type'],row['Entity Subtype']].filter(Boolean).join(' › ');
 const aliases=[
  [/\binfantry\b/i,'Infanterie · Schütze'],[/\btank\b/i,'Panzer'],[/\bvehicle\b/i,'Fahrzeug'],
  [/\barmou?red\b/i,'gepanzert'],[/\brifle\b/i,'Gewehr'],[/\bsignal\b/i,'Fernmelde'],
  [/\breconnaissance\b/i,'Aufklärung'],[/\bmedical\b/i,'Sanität'],[/\bjoint fire support\b/i,'JFS']
 ].filter(([pattern])=>pattern.test(name)).map(([,value])=>value);
 return [name,...aliases].join(' · ');
}
function baseSymbol(set, entity){return isRenderable('1003'+set+'0000'+entity+'0000');}
function list(preferred = $('entity').value) {
 const set=$('set').value, q=$('search').value.trim().toLowerCase();
 const rows=entriesFor(set).filter(row => (row.Code+' '+nameOf(row)).toLowerCase().includes(q) && baseSymbol(set,row.Code));
 $('entity').innerHTML=options(rows.map(row=>[row.Code,`${row.Code} · ${nameOf(row)}`]));
 $('entity').value=rows.some(row=>row.Code===preferred) ? preferred : rows[0]?.Code ?? '';
 update();
}
function setModifiers(){
 const set=$('set').value;
 for(const [id,number] of [['mod1',1],['mod2',2]]) {
  const items=modifierOptions(set,number);
  $(id).innerHTML=options(items);
  $(id).parentElement.hidden=items.length===1;
 }
 mods.hidden=$('mod1').parentElement.hidden&&$('mod2').parentElement.hidden;
 for(const id of ['hq','echelon']) {
  $(id).parentElement.hidden=!['10','11'].includes(set);
  if($(id).parentElement.hidden) $(id).selectedIndex=0;
 }
}
function code(overrides={}){
 return '100'+['identity','set','status','hq','echelon','entity','mod1','mod2']
  .map(id=>overrides[id]??$(id).value).join('');
}
function syncModifiers(){
 if(!$('entity').value)return;
 for(const id of ['mod1','mod2']) {
  if(!isRenderable(code({[id==='mod1'?'mod2':'mod1']:'00'}))) $(id).value='00';
 }
 for(const id of ['mod1','mod2']) {
  for(const option of $(id).options) option.disabled=!isRenderable(code({[id]:option.value}));
 }
}
function update(){
 revision++;
 if(model) {model.geometry.dispose();model.material.dispose();model=null;}
 if(display){
  scene.remove(display);
  display.geometry.dispose();
  display.material.dispose();
  display=null;
  $('viewer').textContent='Erstelle das 3D-Modell für die aktuelle Auswahl.';
 }
 $('download').disabled=true;
 $('build').disabled=true;
 $('svg').disabled=true;
 $('pause').textContent='';
 $('statusText').textContent='';
 document.querySelector('.spec').innerHTML=selectedOriginal()
  ? 'Originalvorlage aus dem ZIP<br>Grundsymbol <b>50 × 30 mm</b><br>Magnetkammer individuell anpassbar'
  : 'Kontur und Träger passen sich dem Symbol an.<br>Grundkörper <b>ab 3,8 mm</b><br>Relief <b>0,8 mm</b>';
 syncModifiers();
 const sidc=code(),symbol=symbolRenderer(sidc);
 hqNameLabel.hidden=$('hq').value!=='2';
 currentSymbol=null;
 $('symbol').replaceChildren();
 $('code').textContent=symbol?sidc:'';
 if(!symbol){
  $('statusText').textContent=$('entity').value?'Diese Kombination ist im Katalog nicht darstellbar.':'Keine darstellbaren Punktsymbole in der Auswahl.';
  return;
 }
 try {
  const config=settings();
  const artwork=symbolSvg(symbol,hqNameLabel.hidden?'':$('hqName').value);
  const svg=withDesignations(artwork,symbol.metadata.baseGeometry.bbox.y2,config);
  currentSymbol={artwork,svg};
  $('symbol').innerHTML=svg;
  $('svg').disabled=false;
  const magnets=magnetLayout(config.magnets),plate=plateHeight(magnets);
  const pause=magnets.length?`Einlegepause nach Z = ${(.8+magnets[0].z).toFixed(2)} mm. `:'Keine Magnetkammer. ';
  $('pause').textContent=pause+`Grundkörper ${plate.toFixed(2)} mm. Farbwechsel bei Z = ${plate.toFixed(2)} mm.`;
  $('build').disabled=false;
 } catch(error) {
  $('statusText').textContent=error.message;
 }
}
function settings(){return {set:$('set').value,headquarters:$('hq').value==='2',echelon:$('echelon').value,left:$('left').value,right:$('right').value,magnets:{shape:$('shape').value,count:Number($('count').value),length:Number($('length').value),width:Number($('width').value),height:Number($('height').value),tolerance:Number($('tolerance').value)}};}
let originalsPromise;
async function originalBytes(entry){
 if(!originalsPromise){
  originalsPromise=fetch(originalsUrl).then(response=>{
   if(!response.ok)throw Error('Originalbibliothek konnte nicht geladen werden.');
   return response.arrayBuffer();
  }).then(data=>unzipSync(new Uint8Array(data), { filter: file => /\/STL\/[^/]+\.stl$/.test(file.name) }))
   .catch(error=>{originalsPromise=undefined;throw error;});
 }
 const files=await originalsPromise,key=Object.keys(files).find(k=>k.endsWith('/STL/'+entry.datei));
 if(!key)throw Error('Die Originalvorlage fehlt: '+entry.datei);
 return files[key];
}
function selectedOriginal(){if($('preset').value==='')return null;const p=templates[Number($('preset').value)];if(!p)return null;return $('set').value==='10'&&$('entity').value===p.entity_code&&$('echelon').value===(levels[p.ebene]||'00')&&$('identity').value==='3'&&$('status').value==='0'&&$('hq').value==='0'&&$('mod1').value==='00'&&$('mod2').value==='00'&&$('left').value===(p.kennzeichen_links||'')&&$('right').value===(p.uebergeordnet_rechts||'')?p:null;}
function save(data,name,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function safeName(){return $('name').value.trim().replace(/[^a-z0-9äöüß_-]+/gi,'_').slice(0,80)||'Symbol';}
function draw3d(part){
 const host=$('viewer');
 if(!renderer){
  renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0xf0f3ed);
  camera=new THREE.PerspectiveCamera(35,1,.1,2000);
  camera.up.set(0,0,1);
  controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;
  scene.add(new THREE.HemisphereLight(0xffffff,0x697b63,2));
  const light=new THREE.DirectionalLight(0xffffff,2);
  light.position.set(40,-50,90);
  scene.add(light);
  renderer.setAnimationLoop(()=>{
   if(!display)return;
   const w=Math.max(host.clientWidth,1),h=Math.max(host.clientHeight,1);
   if(camera.aspect!==w/h){
    renderer.setSize(w,h);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
   }
   controls.update();
   renderer.render(scene,camera);
  });
 }
 if(display){
  scene.remove(display);
  display.geometry.dispose();
  display.material.dispose();
 }
 const geometry=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
 const pos=geometry.getAttribute('position'),colors=new Float32Array(pos.count*3);
 const plate=plateHeight(magnetLayout(settings().magnets));
 const ink=new THREE.Color(0x293832), backing=new THREE.Color(0xa6c8c0);
 for(let i=0;i<pos.count;i+=3){
  const color=Math.max(pos.getZ(i),pos.getZ(i+1),pos.getZ(i+2))>plate+.04?ink:backing;
  for(let j=0;j<3;j++)color.toArray(colors,3*(i+j));
 }
 geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
 geometry.computeVertexNormals();
 geometry.computeBoundingBox();
 display=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.85}));
 scene.add(display);
 host.replaceChildren(renderer.domElement);
 const size=geometry.boundingBox.getSize(new THREE.Vector3());
 const center=geometry.boundingBox.getCenter(new THREE.Vector3());
 const aspect=Math.max(host.clientWidth,1)/Math.max(host.clientHeight,1);
 const distance=Math.max(size.x/Math.min(aspect,1),size.y)*1.85+size.z;
 camera.position.copy(center).addScaledVector(new THREE.Vector3(.08,-.42,1).normalize(),distance);
 controls.target.copy(center);
 controls.update();
}
$('preset').onchange=()=>{const p=templates[Number($('preset').value)];if($('preset').value===''||!p){$('note').textContent='';update();return;}$('set').value='10';$('identity').value='3';$('status').value='0';$('hq').value='0';setModifiers();$('search').value='';$('name').value=p.bezeichnung;$('left').value=p.kennzeichen_links||'';$('right').value=p.uebergeordnet_rechts||'';$('echelon').value=levels[p.ebene]||'00';$('note').textContent=p.datei.includes('vorlaeufig')?'Originalvorlage; die 4. Kompanie ist eine vorläufige Annahme.':'Original aus dem ZIP. Änderungen an Symbol oder Kennungen erzeugen eine neue Variante.';list(p.entity_code);};
$('search').oninput=() => list();$('set').onchange=()=>{$('echelon').value='00';$('hq').value='0';setModifiers();list();};for(const id of ['entity','identity','status','hq','echelon','mod1','mod2','left','right','shape','count','length','width','height','tolerance'])$(id).addEventListener('input',()=>{if(id==='shape'){$('widthLabel').hidden=$('shape').value==='round';$('lengthLabel').firstChild.textContent=$('shape').value==='round'?'Durchmesser (mm)':'Länge (mm)';}update();});
$('svg').onclick=()=>{if(currentSymbol)save(currentSymbol.svg,safeName()+'.svg','image/svg+xml');};
$('hqName').oninput=update;
$('build').onclick=async()=>{
 if(!currentSymbol||$('build').disabled)return;
 const ticket=revision, cfg=settings(), {artwork}=currentSymbol, preset=selectedOriginal();
 $('build').disabled=true;
 $('download').disabled=true;
 $('statusText').textContent='Modell wird berechnet …';
 try {
  const [bytes]=await Promise.all([preset?originalBytes(preset):null, geometryReady, new Promise(resolve=>setTimeout(resolve,30))]);
  if(ticket!==revision)return;
  const next=bytes?originalModel(bytes,cfg):buildModel(artwork,cfg);
  if(model) {model.geometry.dispose();model.material.dispose();}
  model=next;
  $('download').disabled=false;
  $('statusText').textContent=next.originalBytes?'Original-STL aus dem ZIP geladen.'
   :preset?'Originalsymbol mit angepasster Magnetkammer erzeugt.':'Modell erzeugt.';
  try { draw3d(model); }
  catch(error) {
   console.warn(error);
   $('viewer').textContent='3D-Vorschau ist in diesem Browser nicht verfügbar.';
  }
 } catch(error) {
  if(ticket===revision)$('statusText').textContent='Modell konnte nicht erstellt werden: '+error.message;
 } finally {
  if(ticket===revision)$('build').disabled=false;
 }
};
$('download').onclick=()=>{if(model)save(model.originalBytes||exportSTL(model),safeName()+'.stl','model/stl');};
const geometryReady=initGeometry(manifoldFactory,{locateFile:()=>manifoldWasm});
$('widthLabel').hidden=true;setModifiers();list('121100');
