import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { entriesFor, modifierOptions, renderer as symbolRenderer, unitEchelons } from './catalog.js';
import { symbolSvg, individualTextSvg } from './headquarters.js';
import { withDesignations } from './designations.js';
import { withStaffel4, withUnitStaffel4 } from './staffel.js';
import { buildModel, originalModel, exportSTL, magnetLayout, plateHeight, initGeometry } from './geometry.js';
import manifoldFactory from 'manifold-3d';
import manifoldWasm from 'manifold-3d/manifold.wasm?url';
import originalsUrl from './assets/originale.zip?url';
import { unzipSync, zipSync, strToU8 } from 'fflate';
import templates from '../public/Zuordnung.json';
import itSignatures from './it-signatures.json';
import printNotes from '../public/Druckhinweise_und_Quellen.txt?raw';
import headquartersFontNotice from '../node_modules/three/examples/fonts/droid/NOTICE?raw';
import headerLogo from './lagezeichen-logo.png?inline';
import './style.css';

const root=document.querySelector('#app');
root.innerHTML=`<header><div><small></small><h1>Symbolgenerator nach APP-6</h1></div><span>Lokale Verarbeitung</span></header><main><section class="panel"><h2>1 · Symbol auswählen</h2><label>Vorlage<select id="preset"><option value="">Eigenes Symbol</option></select></label><p class="hint" id="note"></p><label>Symbolbereich<select id="set"></select></label><label>Basissymbol suchen<input id="search" type="search" placeholder="Name oder Code"></label><label>Basissymbol<select id="entity" size="7"></select></label><div class="row"><label>Gesinnung<select id="identity"><option value="3">Eigene Kräfte</option><option value="4">Neutral</option><option value="6">Feindlich</option><option value="1">Unbekannt</option></select></label><label>Status<select id="status"><option value="0">Vorhanden</option><option value="1">Geplant</option></select></label></div><div class="row"><label>Größenordnung<select id="echelon"></select></label><label>Stab<select id="hq"><option value="0">Nein</option><option value="2">Ja</option></select></label></div><label>Name für Datei<input id="name" value="Symbol"></label><div class="row"><label>Kennung links<input id="left" maxlength="8"></label><label>Kennung rechts<input id="right" maxlength="8"></label></div><details><summary>SIDC</summary><output id="code"></output></details></section><section class="panel preview"><h2>2 · Vorschau</h2><div id="symbol"></div><p class="hint">Beschriftungen stehen auf seitlichen Trägerflächen. Die obere Lasche trägt die Größenordnung.</p><div id="viewer"><p>Nach „3D-Modell erstellen“ erscheint hier das Modell.</p></div><div class="actions"><button id="build">3D-Modell erstellen</button><button id="download" disabled>STL herunterladen</button><button id="svg">SVG herunterladen</button></div><p id="statusText" role="status" class="hint"></p></section><section class="panel"><h2>3 · Magnet & Druck</h2><div class="spec">Grundplatte <b>50 × 30 mm</b><br>Lasche <b>6 mm</b><br>Grundkörper <b>3,8 mm</b><br>Relief <b>0,8 mm</b></div><label>Magnetform<select id="shape"><option value="round">Rund</option><option value="rect">Rechteckig</option></select></label><div class="row"><label>Anzahl<input id="count" type="number" min="0" max="6" value="1"></label><label>Toleranz (mm)<input id="tolerance" type="number" min="0" max="1" step="0.05" value="0.3"></label></div><div class="row"><label id="lengthLabel">Durchmesser (mm)<input id="length" type="number" min="0.1" step="0.1" value="10"></label><label id="widthLabel">Breite (mm)<input id="width" type="number" min="0.1" step="0.1" value="10"></label></div><label>Magnethöhe (mm)<input id="height" type="number" min="0.1" max="2.2" step="0.1" value="2"></label><p class="hint" id="pause"></p><p class="hint">Geschlossene Kammer mit 0,8 mm Boden und mindestens 0,8 mm Deckschicht. Vor dem Druck Pause und Brücken in der Slicer-Vorschau kontrollieren; ein physischer Probedruck ist erforderlich.</p><a href="./Druckhinweise_und_Quellen.txt" download>Druckhinweise und Quellen zu den Vorlagen</a></section></main>`;
const $=id=>document.getElementById(id); const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brandHeading=document.querySelector('#app > header > div');
const brandMark=document.createElement('span');brandMark.className='lagezeichen-brand';
const brandImage=document.createElement('img');brandImage.src=headerLogo;brandImage.alt='LageZeichen';brandMark.append(brandImage);brandHeading.before(brandMark);
brandHeading.querySelector('h1').textContent='Symbolgenerator nach APP-6';
const notesLink=document.querySelector('a[download]');notesLink.href=URL.createObjectURL(new Blob([printNotes,'\n\nDroid Sans Bold\n',headquartersFontNotice],{type:'text/plain;charset=utf-8'}));notesLink.download='Druckhinweise_und_Quellen.txt';
$('height').max='14.8';
document.querySelector('.preview .hint').textContent = 'Der Träger folgt der Symbolkontur. Beschriftungsträger und Laschen entstehen bei Bedarf.';
const setNames={'01':'Luft','02':'Flugkörper','05':'Weltraum','10':'Land · Einheiten','11':'Zivile Organisationen','15':'Ausrüstung · Fahrzeuge','20':'Einrichtungen','25':'Führungssymbole · Punkte','27':'Einzelpersonen · Schützen','30':'See','35':'Unterwasser','36':'Minenkrieg','40':'Aktivitäten'};
const levels={DIV:'21',BDE:'18',BTL:'16',REG:'17',KP:'15',Kp:'15',KOMP:'15',COY:'15',SQN:'15',GRP:'16'};
const options=(items)=>items.map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('');
$('echelon').innerHTML=options(unitEchelons);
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
$('set').insertAdjacentHTML('beforeend','<option value="it">IT-Signaturen</option>');
$('set').value='10';
const itGroupLabel=document.createElement('label');itGroupLabel.hidden=true;
itGroupLabel.innerHTML='<span>IT-Signaturgruppe</span><select id="itGroup"></select>';
itGroupLabel.querySelector('select').innerHTML=options([['','Alle Gruppen'],...[...new Set(itSignatures.map(x=>x.group))].map(group=>[group,group])]);
$('set').parentElement.after(itGroupLabel);
const mods=document.createElement('details');mods.innerHTML='<summary>Weitere Symbolmerkmale</summary><label>Merkmal 1<select id="mod1"></select></label><label>Merkmal 2<select id="mod2"></select></label>';$('hq').closest('.row').after(mods);
$('hq').parentElement.firstChild.textContent='Stab / Hauptquartier';
const unitNameLabel=document.createElement('label');
unitNameLabel.innerHTML='<span>CS-Name der Einheit</span><input id="unitName" maxlength="16" placeholder="z. B. ALPHA" aria-describedby="unitNameHint"><span id="unitNameHint" class="hint">Optional. Der Name ersetzt das Innenzeichen und erscheint als Relief.</span>';
mods.after(unitNameLabel);
const leadershipHint=document.createElement('span');leadershipHint.className='hint';leadershipHint.hidden=true;$('echelon').parentElement.append(leadershipHint);
const unitStaffelHint=document.createElement('span');unitStaffelHint.className='hint';unitStaffelHint.hidden=true;$('echelon').parentElement.append(unitStaffelHint);
const leaderLevelLabel=document.createElement('label');leaderLevelLabel.hidden=true;leaderLevelLabel.innerHTML='<span>Ebene der Funktion</span><select id="leaderLevel"><option value="00">Keine Angabe</option><option value="48">Trupp</option><option value="49">Gruppe</option><option value="50">Zug</option><option value="staffel4">Staffel (Teileinheit · vier Punkte)</option><option value="51">Kompanie / Batterie / Staffel (Einheit)</option><option value="52">Bataillon</option><option value="53">Regiment</option><option value="54">Brigade</option><option value="55">Division</option><option value="other" disabled>Anderes Merkmal 1 ausgewählt</option></select><span class="hint">Die Ebene belegt Merkmal 1. Vier Punkte sind eine deutsche Ergänzung und nicht im SIDC kodiert.</span>';$('echelon').parentElement.after(leaderLevelLabel);
const bottomLabel=document.createElement('label');bottomLabel.innerHTML='<span>Kennung unten</span><input id="bottom" maxlength="8" placeholder="z. B. MCP"><span class="hint">Beschriftung unter dem Symbol</span>';unitNameLabel.after(bottomLabel);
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
let lastITName='';
function suggestITName(){if($('set').value!=='it')return;const entry=itSignatures.find(x=>x.id===$('entity').value);if(entry){if(!$('name').value.trim()||$('name').value==='Symbol'||$('name').value===lastITName)$('name').value=entry.name;lastITName=entry.name;}}
function list(preferred = $('entity').value) {
 const set=$('set').value, q=$('search').value.trim().toLowerCase();
 if(set==='it'){const rows=itSignatures.filter(row=>(!$('itGroup').value||row.group===$('itGroup').value)&&`${row.id} ${row.name} ${row.group}`.toLowerCase().includes(q));$('entity').innerHTML=options(rows.map(row=>[row.id,`${row.name} · ${row.group}`]));$('entity').value=rows.some(row=>row.id===preferred)?preferred:rows[0]?.id??'';suggestITName();update();return;}
 const rows=entriesFor(set).filter(row => (row.Code+' '+nameOf(row)).toLowerCase().includes(q) && baseSymbol(set,row.Code));
 $('entity').innerHTML=options(rows.map(row=>[row.Code,`${row.Code} · ${nameOf(row)}`]));
 $('entity').value=rows.some(row=>row.Code===preferred) ? preferred : rows[0]?.Code ?? '';
 update();
}
function setModifiers(){
 const set=$('set').value;
 const individual=set==='27',hasUnitFields=['10','11'].includes(set),isIT=set==='it';
 document.body.dataset.symbolSet=set;
 itGroupLabel.hidden=!isIT;$('identity').parentElement.hidden=isIT;$('status').parentElement.hidden=isIT;$('code').parentElement.querySelector('summary').textContent=isIT?'IT-Kennung':'SIDC';
 const previousEchelon=$('echelon').value;
 const unitChoices=unitEchelons.flatMap(row=>row[0]==='14'?[row,['staffel4-unit','Staffel (Teileinheit · vier Punkte)']]:row[0]==='15'?[['15','Kompanie / Batterie / Staffel (Einheit)']]:[row]);
 $('echelon').innerHTML=options(individual?[['00','Keine'],['71','Führer / Führungskraft'],['72','Stellvertreter (Zusatz Stv.)']]:unitChoices);
 $('echelon').value=Array.from($('echelon').options).some(o=>o.value===previousEchelon)?previousEchelon:'00';
 $('echelon').parentElement.firstChild.textContent=individual?'Führungsfunktion':'Größenordnung';
 for(const [id,number] of [['mod1',1],['mod2',2]]) {
  const items=modifierOptions(set,number);
  $(id).innerHTML=options(items);
  $(id).parentElement.hidden=items.length===1;
 }
 mods.hidden=$('mod1').parentElement.hidden&&$('mod2').parentElement.hidden;
 unitNameLabel.hidden=!(hasUnitFields||individual);
 unitNameLabel.firstChild.textContent=individual?'Text im Personensymbol':'CS-Name der Einheit';
 $('unitNameHint').textContent=individual?'Optional. Ersetzt das Fachzeichen; Führungsebene und weitere Merkmale bleiben erhalten.':'Optional. Der Name ersetzt das Innenzeichen und erscheint als Relief.';
 $('hq').parentElement.hidden=!hasUnitFields;
 if(!hasUnitFields)$('hq').selectedIndex=0;
 $('echelon').parentElement.hidden=!(hasUnitFields||individual);
 if(!(hasUnitFields||individual))$('echelon').selectedIndex=0;
}
function code(overrides={}){
 if($('set').value==='it')return $('entity').value?'IT:'+$('entity').value:'';
 return '100'+['identity','set','status','hq','echelon','entity','mod1','mod2']
  .map(id=>{const value=overrides[id]??$(id).value;return id==='echelon'&&value==='staffel4-unit'?'00':value;}).join('');
}
function syncModifiers(){
 if(!$('entity').value||$('set').value==='it')return;
 for(const id of ['mod1','mod2']) {
  if(!isRenderable(code({[id==='mod1'?'mod2':'mod1']:'00'}))) $(id).value='00';
 }
 for(const id of ['mod1','mod2']) {
  for(const option of $(id).options) option.disabled=!isRenderable(code({[id]:option.value}));
 }
}
function update(){
 revision++;
 const leaderOptions=Array.from($('echelon').options).filter(o=>['71','72'].includes(o.value));
 for(const option of leaderOptions)option.disabled=$('identity').value!=='3';
 if(leaderOptions.length&&$('identity').value!=='3'&&['71','72'].includes($('echelon').value))$('echelon').value='00';
 leadershipHint.hidden=$('set').value!=='27';if(!leadershipHint.hidden)leadershipHint.textContent=$('identity').value==='3'?'Stellvertretung wird zusätzlich mit „Stv.“ gekennzeichnet.':'Führungskennzeichen derzeit nur für eigene Kräfte verfügbar.';
 unitStaffelHint.hidden=$('echelon').value!=='staffel4-unit';if(!unitStaffelHint.hidden)unitStaffelHint.textContent='Vier Punkte sind eine deutsche Ergänzung und nicht im SIDC kodiert; beim Export bleiben sie in den Bibliotheksdaten erhalten.';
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
 leaderLevelLabel.hidden=$('set').value!=='27'||!['71','72'].includes($('echelon').value);
 if(!leaderLevelLabel.hidden){const values=['00','48','49','50','51','52','53','54','55'];if(!($('leaderLevel').value==='staffel4'&&$('mod1').value==='00'))$('leaderLevel').value=values.includes($('mod1').value)?$('mod1').value:'other';}
 const sidc=code(),itEntry=$('set').value==='it'?itSignatures.find(x=>x.id===$('entity').value):null,symbol=itEntry?null:symbolRenderer(sidc);
 currentSymbol=null;
 $('symbol').replaceChildren();
 $('code').textContent=(symbol||itEntry)?sidc:'';
 if(!symbol&&!itEntry){
  $('statusText').textContent=$('entity').value?'Diese Kombination ist im Katalog nicht darstellbar.':'Keine darstellbaren Punktsymbole in der Auswahl.';
  return;
 }
 try {
  const config=settings();
  if(itEntry){
   const artwork=itEntry.svg,svg=withDesignations(artwork,103,config);currentSymbol={artwork,svg};$('symbol').innerHTML=svg;$('svg').disabled=false;const magnets=magnetLayout(config.magnets),plate=plateHeight(magnets);$('pause').textContent=(magnets.length?`Einlegepause nach Z = ${(.8+magnets[0].z).toFixed(2)} mm. `:'Keine Magnetkammer. ')+`Grundkörper ${plate.toFixed(2)} mm. Farbwechsel bei Z = ${plate.toFixed(2)} mm.`;$('build').disabled=false;return;
  }
  const personText=$('set').value==='27'&&$('unitName').value.trim();
  const blankIndividual=personText?symbolRenderer(sidc.slice(0,10)+'000000'+sidc.slice(16)):null;
  if(personText&&!blankIndividual)throw Error('Text für dieses Personensymbol kann nicht erzeugt werden.');
  const baseArtwork=personText?individualTextSvg(blankIndividual,$('unitName').value):symbolSvg(symbol,unitNameLabel.hidden?'':$('unitName').value);
  const artwork=withUnitStaffel4(withStaffel4(baseArtwork,config.staffel4),config.unitStaffel4,symbol.metadata.baseGeometry.bbox.y1);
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
function settings(){return {set:$('set').value,headquarters:$('hq').value==='2',echelon:$('echelon').value==='staffel4-unit'?'00':$('echelon').value,unitStaffel4:['10','11'].includes($('set').value)&&$('echelon').value==='staffel4-unit',staffel4:$('set').value==='27'&&['71','72'].includes($('echelon').value)&&$('leaderLevel').value==='staffel4',left:$('left').value,right:$('right').value,bottom:$('bottom').value,magnets:{shape:$('shape').value,count:Number($('count').value),length:Number($('length').value),width:Number($('width').value),height:Number($('height').value),tolerance:Number($('tolerance').value)}};}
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
function selectedOriginal(){if($('preset').value===''||$('unitName').value.trim()||$('bottom').value.trim())return null;const p=templates[Number($('preset').value)];if(!p)return null;return $('set').value==='10'&&$('entity').value===p.entity_code&&$('echelon').value===(levels[p.ebene]||'00')&&$('identity').value==='3'&&$('status').value==='0'&&$('hq').value==='0'&&$('mod1').value==='00'&&$('mod2').value==='00'&&$('left').value===(p.kennzeichen_links||'')&&$('right').value===(p.uebergeordnet_rechts||'')?p:null;}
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
$('preset').onchange=()=>{const p=templates[Number($('preset').value)];if($('preset').value===''||!p){$('note').textContent='';update();return;}$('set').value='10';$('identity').value='3';$('status').value='0';$('hq').value='0';setModifiers();$('search').value='';$('name').value=p.bezeichnung;$('unitName').value='';$('left').value=p.kennzeichen_links||'';$('right').value=p.uebergeordnet_rechts||'';$('echelon').value=levels[p.ebene]||'00';$('note').textContent=p.datei.includes('vorlaeufig')?'Originalvorlage; die 4. Kompanie ist eine vorläufige Annahme.':'Original aus dem ZIP. Änderungen an Symbol, CS-Name oder Kennungen erzeugen eine neue Variante.';list(p.entity_code);};
$('search').oninput=() => list();$('itGroup').onchange=()=>{list('');showSelectedEntity();};$('set').onchange=()=>{if($('set').value==='it'){$('preset').value='';$('note').textContent='';$('itGroup').value='';}$('leaderLevel').value='00';$('echelon').value='00';$('hq').value='0';setModifiers();list();};for(const id of ['entity','identity','status','hq','echelon','mod1','mod2','left','right','shape','count','length','width','height','tolerance'])$(id).addEventListener('input',()=>{if(id==='mod1')$('leaderLevel').value='00';if(id==='shape'){$('widthLabel').hidden=$('shape').value==='round';$('lengthLabel').firstChild.textContent=$('shape').value==='round'?'Durchmesser (mm)':'Länge (mm)';}update();});
$('entity').addEventListener('change',suggestITName);
$('svg').onclick=()=>{if(currentSymbol)save(currentSymbol.svg,safeName()+'.svg','image/svg+xml');};
$('unitName').oninput=update;$('bottom').oninput=update;
$('leaderLevel').onchange=()=>{if($('leaderLevel').value!=='other'){$('mod1').value=$('leaderLevel').value==='staffel4'?'00':$('leaderLevel').value;update();}};
$('preset').addEventListener('change',()=>{if($('preset').value){$('bottom').value='';update();}});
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

// Collection and personal libraries are kept separately from built-in presets.
const collectionKey='milsymgen-collection-v1';
let collectionState;
try { collectionState=JSON.parse(localStorage.getItem(collectionKey)) || {cart:[],libraries:[]}; }
catch { collectionState={cart:[],libraries:[]}; }
if(!Array.isArray(collectionState.cart)||!Array.isArray(collectionState.libraries)) collectionState={cart:[],libraries:[]};
const fields=['preset','set','entity','itGroup','identity','status','hq','echelon','mod1','mod2','leaderLevel','name','left','right','bottom','unitName','shape','count','length','width','height','tolerance'];
const persistCollection=()=>localStorage.setItem(collectionKey,JSON.stringify(collectionState));
function captureSymbol(){
 if(!currentSymbol) throw Error('Bitte zuerst ein gültiges Symbol auswählen.');
 return {id:crypto.randomUUID(),createdAt:new Date().toISOString(),values:Object.fromEntries(fields.map(id=>[id,$(id).value])),sidc:code(),svg:currentSymbol.svg,artwork:currentSymbol.artwork,settings:settings(),original:selectedOriginal()?.datei||null};
}
function restoreSymbol(item){
 const v=item.values,legacyIT=String(item.sidc||'').startsWith('IT:')&&itSignatures.some(x=>'IT:'+x.id===item.sidc);$('preset').value=legacyIT?'':v.preset||'';$('set').value=legacyIT?'it':v.set;setModifiers();$('itGroup').value=legacyIT?'':v.itGroup||'';$('search').value='';list(legacyIT?item.sidc.slice(3):v.entity);
 for(const id of fields) if(id!=='set'&&id!=='entity'&&id!=='preset'&&id!=='itGroup') $(id).value=v[id]??'';
 $('widthLabel').hidden=$('shape').value==='round';$('lengthLabel').firstChild.textContent=$('shape').value==='round'?'Durchmesser (mm)':'Länge (mm)';update();showSelectedEntity();setWorkspaceView('generator');window.scrollTo({top:0,behavior:'smooth'});
}
const collectionPanel=document.createElement('section');collectionPanel.className='panel';
document.querySelector('main').append(collectionPanel);
const libraryOpen = new WeakMap();
const librarySelections = new WeakMap();
const librarySearches = new WeakMap();
const selectionFor = lib => { if (!librarySelections.has(lib)) librarySelections.set(lib,new Set()); return librarySelections.get(lib); };
function drawCollection(){
 collectionPanel.innerHTML=`<div class="collection-heading"><div><span class="collection-eyebrow">SAMMELN & SICHERN</span><h2>4 · Sammelkorb und Bibliotheken</h2><p class="hint">Symbole mit ihren Einstellungen lokal sammeln und als Paket exportieren.</p></div><button id="collectAdd">＋ Aktuelles Symbol sammeln</button></div><div class="collection-grid"><section class="collection-box"><h3>Sammelkorb <span class="collection-count">${collectionState.cart.length}</span></h3><p class="hint">Wähle die Symbole für Bibliothek oder Export aus.</p><div id="cartRows"></div><div class="actions"><button id="cartSave">Auswahl in Bibliothek speichern</button></div><fieldset class="export-options"><legend>ZIP-Paket · Formate</legend><label><input id="zipSvg" type="checkbox" checked> SVG</label><label><input id="zipPng" type="checkbox" checked> PNG</label><label><input id="zipStl" type="checkbox" checked> STL</label><small>JSON und CSV sind immer enthalten.</small></fieldset><button id="cartZip">Auswahl als ZIP exportieren</button><p id="collectionStatus" role="status" aria-live="polite"></p></section><section class="collection-box"><h3>Eigene Bibliotheken</h3><div class="actions"><button id="libraryNew">＋ Neue Bibliothek</button><button id="libraryImport">Importieren</button></div><div id="libraryRows"></div></section></div>`;
 const row=(item,index,lib)=>`<div class="collection-item"><div class="item-main">${lib===null?`<input type="checkbox" data-select="${index}" ${item.selected===false?'':'checked'} aria-label="${esc(item.values.name||'Symbol')} auswählen">`:`<input type="checkbox" data-libselect="${index}" data-lib="${lib}" ${selectionFor(collectionState.libraries[lib]).has(index)?'checked':''} aria-label="${esc(item.values.name||'Symbol')} auswählen">`}<img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(item.svg)}" alt=""><div><strong>${esc(item.values.name||'Symbol')}</strong><small>${esc(item.sidc)}</small></div></div><div class="item-actions"><button data-edit="${index}" data-lib="${lib??''}">Bearbeiten</button>${lib!==null?`<button data-tocart="${index}" data-lib="${lib}">Zum Sammelkorb</button><button data-oneexport="${index}" data-lib="${lib}">Exportieren</button>`:`<button data-move="${index}" data-dir="-1" aria-label="Nach oben">↑</button><button data-move="${index}" data-dir="1" aria-label="Nach unten">↓</button>`}<button data-duplicate="${index}" data-lib="${lib??''}">Duplizieren</button><button data-rename="${index}" data-lib="${lib??''}">Umbenennen</button><button data-remove="${index}" data-lib="${lib??''}">Entfernen</button></div></div>`;
 $('cartRows').innerHTML=collectionState.cart.map((x,i)=>row(x,i,null)).join('')||'<p>Sammelkorb ist leer.</p>';
 $('libraryRows').innerHTML=collectionState.libraries.map((l,i)=>`<article class="library-card"><details data-library-details="${i}" ${libraryOpen.get(l)?'open':''}><summary><strong>${esc(l.name)}</strong><span>${l.items.length} Symbole</span></summary><div class="library-content"><div class="library-tools"><button data-librename="${i}">Umbenennen</button><button data-libduplicate="${i}">Bibliothek duplizieren</button><button data-libzipall="${i}">Ganze Bibliothek als ZIP</button><button data-libexport="${i}">Bibliothek als JSON sichern</button><button data-libdelete="${i}" class="danger-action">Bibliothek löschen</button></div><label class="library-search">Symbole suchen<input type="search" data-libsearch="${i}" value="${esc(librarySearches.get(l)||'')}" placeholder="Name oder SIDC"></label><div class="library-selection"><strong>Auswahl: <span data-selection-count="${i}">${selectionFor(l).size}</span></strong><button data-liball="${i}">Alle Symbole auswählen</button><button data-libnone="${i}">Auswahl aufheben</button><button data-libzipselection="${i}">Auswahl als ZIP</button><button data-libcart="${i}">Auswahl zum Sammelkorb</button><button data-libitemsduplicate="${i}">Auswahl duplizieren</button><button data-libitemsdelete="${i}" class="danger-action">Auswahl löschen</button></div><p class="hint library-export-hint">ZIP enthält SVG, PNG, STL, JSON und CSV.</p><p data-libstatus="${i}" role="status" aria-live="polite" class="library-export-status"></p><div class="library-copy"><label>Zielbibliothek<select data-libdestination="${i}"><option value="">Bibliothek auswählen …</option>${collectionState.libraries.map((other,j)=>j===i?'':`<option value="${j}">${esc(other.name)}</option>`).join('')}</select></label><button data-libcopy="${i}">Auswahl kopieren</button><button data-libmove="${i}">Auswahl verschieben</button></div><div class="library-items">${l.items.map((x,j)=>row(x,j,i)).join('')||'<p>Diese Bibliothek ist leer.</p>'}</div></div></details></article>`).join('')||'<p>Noch keine eigenen Bibliotheken.</p>';
 const chooseLabel=document.createElement('label');chooseLabel.htmlFor='cartLibrary';chooseLabel.textContent='Zielbibliothek';const choose=document.createElement('select');choose.id='cartLibrary';choose.innerHTML='<option value="">Bibliothek auswählen …</option>'+collectionState.libraries.map((l,i)=>`<option value="${i}">${esc(l.name)}</option>`).join('');$('cartSave').parentElement.before(chooseLabel,choose);
 $('collectAdd').onclick=()=>{try{const x=captureSymbol();if(collectionState.cart.some(y=>JSON.stringify(y.values)===JSON.stringify(x.values))&&!confirm('Dieses Symbol ist bereits im Sammelkorb. Trotzdem hinzufügen?'))return;collectionState.cart.push(x);persistCollection();drawCollection();}catch(e){alert(e.message);}};
 $('libraryNew').onclick=()=>{const name=prompt('Name der Bibliothek:');if(name?.trim()){collectionState.libraries.push({name:name.trim(),items:[]});persistCollection();drawCollection();}};
 $('libraryImport').onclick=()=>{const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{try{const l=JSON.parse(await input.files[0].text());if(l.format!=='milsymgen-library-v1'||!Array.isArray(l.items)||l.items.some(x=>!x.values||typeof x.sidc!=='string'))throw Error('Ungültige Bibliothek');collectionState.libraries.push({name:String(l.name||'Import'),items:l.items});persistCollection();drawCollection();}catch(e){alert('Import fehlgeschlagen: '+e.message);}};input.click();};
 $('cartSave').onclick=()=>{if(!collectionState.libraries.length)return alert('Bitte zuerst eine Bibliothek erstellen.');const choice=$('cartLibrary').value;if(choice==='')return alert('Bitte eine Zielbibliothek auswählen.');const lib=collectionState.libraries[Number(choice)],selected=collectionState.cart.filter(x=>x.selected!==false);if(!selected.length)return alert('Bitte mindestens ein Symbol auswählen.');if(!lib)return alert('Die Bibliothek ist nicht mehr verfügbar.');lib.items.push(...structuredClone(selected));persistCollection();drawCollection();$('collectionStatus').textContent=selected.length+' Symbol(e) in „'+lib.name+'“ gespeichert.';};
 collectionPanel.querySelectorAll('[data-select]:not([disabled])').forEach(b=>b.onchange=()=>{collectionState.cart[+b.dataset.select].selected=b.checked;persistCollection();});
 collectionPanel.querySelectorAll('[data-tocart]').forEach(b=>b.onclick=()=>{const item=structuredClone(collectionState.libraries[+b.dataset.lib].items[+b.dataset.tocart]);item.id=crypto.randomUUID();item.selected=true;collectionState.cart.push(item);persistCollection();drawCollection();});
 collectionPanel.querySelectorAll('[data-oneexport]').forEach(b=>b.onclick=()=>{const i=+b.dataset.lib,lib=collectionState.libraries[i];runLibraryZip(b,lib,[lib.items[+b.dataset.oneexport]],i);});
 collectionPanel.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{const i=+b.dataset.move,j=i+(+b.dataset.dir),a=collectionState.cart;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];persistCollection();drawCollection();});
 collectionPanel.querySelectorAll('[data-edit],[data-duplicate],[data-rename],[data-remove]').forEach(b=>b.onclick=()=>{const lib=b.dataset.lib===''?null:collectionState.libraries[+b.dataset.lib],items=lib?lib.items:collectionState.cart,key=['edit','duplicate','rename','remove'].find(k=>b.dataset[k]!==undefined),i=+b.dataset[key],item=items[i];if(key==='edit'){restoreSymbol(item);document.querySelector('#editActions')?.remove();const actions=document.createElement('div');actions.id='editActions';actions.className='actions';const copy=document.createElement('button');copy.textContent='Als neue Variante speichern';actions.append(copy);const commit=replace=>{try{const x=captureSymbol();if(replace){if(!confirm('Diesen eigenen Eintrag wirklich ersetzen?'))return;items[i]=x;}else items.push(x);persistCollection();actions.remove();drawCollection();}catch(e){alert(e.message);}};copy.onclick=()=>commit(false);if(lib){const replace=document.createElement('button');replace.textContent='Diesen Eintrag ersetzen';replace.onclick=()=>commit(true);actions.append(replace);}const cancel=document.createElement('button');cancel.textContent='Bearbeitung abbrechen';cancel.onclick=()=>actions.remove();actions.append(cancel);$('symbol').after(actions);}if(key==='duplicate')items.push({...structuredClone(item),id:crypto.randomUUID()});if(key==='rename'){const n=prompt('Neuer Name:',item.values.name);if(n?.trim())item.values.name=n.trim();}if(key==='remove'&&confirm('Eintrag entfernen?')){items.splice(i,1);if(lib)selectionFor(lib).clear();}persistCollection();drawCollection();});
 collectionPanel.querySelectorAll('[data-library-details]').forEach(d=>{const lib=collectionState.libraries[+d.dataset.libraryDetails];d.ontoggle=()=>libraryOpen.set(lib,d.open);});
 collectionPanel.querySelectorAll('[data-libsearch]').forEach(input=>{const lib=collectionState.libraries[+input.dataset.libsearch];const filter=()=>{librarySearches.set(lib,input.value);const q=input.value.trim().toLocaleLowerCase();input.closest('.library-content').querySelectorAll('.collection-item').forEach(row=>{row.hidden=!row.querySelector('strong').textContent.toLocaleLowerCase().includes(q)&&!row.querySelector('small').textContent.toLocaleLowerCase().includes(q);});};input.oninput=filter;filter();});
 collectionPanel.querySelectorAll('[data-libselect]').forEach(box=>box.onchange=()=>{const i=+box.dataset.lib,chosen=selectionFor(collectionState.libraries[i]);box.checked?chosen.add(+box.dataset.libselect):chosen.delete(+box.dataset.libselect);collectionPanel.querySelector(`[data-selection-count="${i}"]`).textContent=chosen.size;});
 collectionPanel.querySelectorAll('[data-liball],[data-libnone]').forEach(button=>button.onclick=()=>{const i=+(button.dataset.liball??button.dataset.libnone),lib=collectionState.libraries[i],chosen=selectionFor(lib);chosen.clear();if(button.dataset.liball!==undefined)lib.items.forEach((_,j)=>chosen.add(j));drawCollection();});
 collectionPanel.querySelectorAll('[data-libcart],[data-libitemsduplicate],[data-libitemsdelete],[data-libcopy],[data-libmove]').forEach(button=>button.onclick=()=>{const kind=['libcart','libitemsduplicate','libitemsdelete','libcopy','libmove'].find(k=>button.dataset[k]!==undefined),i=+button.dataset[kind],lib=collectionState.libraries[i],chosen=selectionFor(lib),indices=[...chosen].filter(j=>j>=0&&j<lib.items.length).sort((a,b)=>a-b);if(!indices.length)return alert('Bitte zuerst Symbole auswählen.');let target;if(['libcopy','libmove'].includes(kind)){const dest=collectionPanel.querySelector(`[data-libdestination="${i}"]`).value;if(dest==='')return alert('Bitte eine Zielbibliothek auswählen.');target=collectionState.libraries[+dest];if(!target||target===lib)return alert('Bitte eine andere Zielbibliothek auswählen.');}if(['libitemsdelete','libmove'].includes(kind)&&!confirm(kind==='libmove'?`${indices.length} Symbol(e) in „${target.name}“ verschieben?`:`${indices.length} Symbol(e) aus „${lib.name}“ löschen?`))return;const copies=indices.map(j=>({...structuredClone(lib.items[j]),id:crypto.randomUUID()}));if(kind==='libcart')collectionState.cart.push(...copies.map(x=>({...x,selected:true})));if(kind==='libitemsduplicate')lib.items.push(...copies);if(target)target.items.push(...copies);if(['libitemsdelete','libmove'].includes(kind))for(const j of indices.reverse())lib.items.splice(j,1);chosen.clear();persistCollection();drawCollection();});
 collectionPanel.querySelectorAll('[data-libzipall],[data-libzipselection]').forEach(button=>button.onclick=()=>{const all=button.dataset.libzipall!==undefined,i=+(all?button.dataset.libzipall:button.dataset.libzipselection),lib=collectionState.libraries[i],items=all?lib.items:[...selectionFor(lib)].sort((a,b)=>a-b).map(j=>lib.items[j]).filter(Boolean);runLibraryZip(button,lib,items,i);});
 collectionPanel.querySelectorAll('[data-libduplicate]').forEach(button=>button.onclick=()=>{const lib=collectionState.libraries[+button.dataset.libduplicate],copy=structuredClone(lib);copy.name=lib.name+' (Kopie)';copy.items.forEach(item=>{item.id=crypto.randomUUID();});collectionState.libraries.push(copy);persistCollection();drawCollection();});
 collectionPanel.querySelectorAll('[data-libdelete]').forEach(button=>button.onclick=()=>{const i=+button.dataset.libdelete,lib=collectionState.libraries[i];if(!confirm(`Bibliothek „${lib.name}“ mit ${lib.items.length} Symbol(en) löschen?`))return;collectionState.libraries.splice(i,1);persistCollection();drawCollection();});
 collectionPanel.querySelectorAll('[data-librename]').forEach(b=>b.onclick=()=>{const l=collectionState.libraries[+b.dataset.librename],n=prompt('Neuer Name:',l.name);if(n?.trim()){l.name=n.trim();persistCollection();drawCollection();}});
 collectionPanel.querySelectorAll('[data-libexport]').forEach(b=>b.onclick=()=>{const l=collectionState.libraries[+b.dataset.libexport];save(JSON.stringify({format:'milsymgen-library-v1',...l},null,2),'symbolbibliothek.json','application/json');});
 $('cartZip').onclick=()=>exportCollection();
 const badge=$('navCartCount');if(badge)badge.textContent=String(collectionState.cart.length);
}
async function runLibraryZip(button,lib,items,index){
 const status=collectionPanel.querySelector(`[data-libstatus="${index}"]`);
 if(!items.length){status.textContent='Bitte zuerst mindestens ein Symbol auswählen bzw. eine nicht leere Bibliothek öffnen.';return;}
 button.disabled=true;
 try{await exportCollection(items,{formats:['Svg','Png','Stl'],status,name:lib.name});}
 catch(error){status.textContent='ZIP-Export fehlgeschlagen: '+error.message;}
 finally{button.disabled=false;}
}
async function exportCollection(chosen,options={}){
 const items=chosen||collectionState.cart.filter(x=>x.selected!==false), formats=options.formats||['Svg','Png','Stl'].filter(x=>$('zip'+x).checked),status=options.status||$('collectionStatus');
 if(!items.length||!formats.length){status.textContent='Bitte Symbole und mindestens ein Format auswählen.';return;}
 const files={},errors=[];
 for(let i=0;i<items.length;i++){
  const x=items[i],base=String(i+1).padStart(3,'0')+'_'+(x.values.name||'Symbol').replace(/[^a-z0-9_-]+/gi,'_').slice(0,60);
  status.textContent=`Exportiere ${i+1} von ${items.length} …`;await new Promise(r=>setTimeout(r,0));
  for(const f of formats)try{
   if(f==='Svg')files['svg/'+base+'.svg']=strToU8(x.svg);
   if(f==='Png'){const img=new Image(),url=URL.createObjectURL(new Blob([x.svg],{type:'image/svg+xml'}));try{await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(Error('SVG konnte nicht geladen werden'));img.src=url;});const c=document.createElement('canvas');c.width=img.naturalWidth||512;c.height=img.naturalHeight||512;c.getContext('2d').drawImage(img,0,0);const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));if(!blob)throw Error('PNG konnte nicht erstellt werden');files['png/'+base+'.png']=new Uint8Array(await blob.arrayBuffer());}finally{URL.revokeObjectURL(url);}}
   if(f==='Stl'){await geometryReady;const preset=templates.find(p=>p.datei===x.original),bytes=preset?await originalBytes(preset):null,part=bytes?originalModel(bytes,x.settings):buildModel(x.artwork,x.settings);try{const stl=part.originalBytes||exportSTL(part);files['stl/'+base+'.stl']=new Uint8Array(stl.buffer||stl,stl.byteOffset||0,stl.byteLength);}finally{part.geometry.dispose();part.material.dispose();}}
  }catch(e){errors.push(`${x.values.name} (${f}): ${e.message}`);}
 }
 files['bibliothek.json']=strToU8(JSON.stringify({format:'milsymgen-library-v1',name:options.name||'Export',items},null,2));
 const csv=v=>'"'+String(v??'').replace(/"/g,'""')+'"';files['verzeichnis.csv']=strToU8('\ufeffName,SIDC\r\n'+items.map(x=>[x.values.name,x.sidc].map(csv).join(',')).join('\r\n'));
 if(errors.length)files['fehler.txt']=strToU8(errors.join('\n'));const zipName=(options.name||'symbolpaket').trim().replace(/[^a-z0-9äöüß_-]+/gi,'_').slice(0,60)||'symbolpaket';save(zipSync(files),zipName+'.zip','application/zip');status.textContent=errors.length?'ZIP mit Fehlern erstellt. Details stehen in fehler.txt: '+errors.join('; '):'ZIP-Export abgeschlossen: '+items.length+' Symbol(e).';
}
drawCollection();

// Workspace navigation keeps the existing generator and its 3D controls intact.
const workspaceNav=document.createElement('nav');
workspaceNav.className='workspace-nav';workspaceNav.setAttribute('aria-label','Arbeitsbereiche');
workspaceNav.innerHTML='<div class="workspace-caption">ARBEITSBEREICH</div><button type="button" data-workspace="generator">Symbol erstellen</button><button type="button" data-workspace="cart">Sammelkorb <span id="navCartCount"></span></button><button type="button" data-workspace="libraries">Meine Bibliotheken</button><p class="workspace-note">Alle Symbole und Einstellungen bleiben lokal auf diesem Gerät.</p>';
document.querySelector('main').before(workspaceNav);
function setWorkspaceView(view){document.body.dataset.workspace=view;workspaceNav.querySelectorAll('[data-workspace]').forEach(b=>{const active=b.dataset.workspace===view;b.classList.toggle('is-current',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});const badge=document.getElementById('navCartCount');if(badge)badge.textContent=String(collectionState.cart.length);}
workspaceNav.addEventListener('click',e=>{const button=e.target.closest('[data-workspace]');if(button)setWorkspaceView(button.dataset.workspace);});
const quickCollect=document.createElement('button');quickCollect.type='button';quickCollect.textContent='＋ Zum Sammelkorb';quickCollect.onclick=()=>{try{const x=captureSymbol();if(collectionState.cart.some(y=>JSON.stringify(y.values)===JSON.stringify(x.values))&&!confirm('Dieses Symbol ist bereits im Sammelkorb. Trotzdem hinzufügen?'))return;collectionState.cart.push(x);persistCollection();drawCollection();setWorkspaceView('generator');$('statusText').textContent='Symbol im Sammelkorb gespeichert.';}catch(e){$('statusText').textContent='Speichern fehlgeschlagen: '+e.message;}};document.querySelector('.preview .actions').append(quickCollect);
setWorkspaceView('generator');

// Reuse the existing controls and listeners in a symbol-centred layout.
const symbolEditor=document.createElement('section');
symbolEditor.className='symbol-editor';
symbolEditor.setAttribute('aria-label','Symbol und Kennungen bearbeiten');
symbolEditor.innerHTML='<div class="editor-heading"><div><span class="editor-kicker">TAKTISCHES ZEICHEN</span><h2>Symbol bearbeiten</h2><p>Merkmale direkt am Zeichen einstellen</p></div></div><div class="editor-source"></div><div class="editor-search"></div><p class="hint" id="editorSelection" aria-live="polite"></p><div class="editor-options"></div><div class="editor-map"><div class="editor-echelon"></div><div class="editor-left"></div><div class="editor-centre"></div><div class="editor-right"></div><div class="editor-unit"></div></div><div class="editor-advanced"></div>';
const previewPanel=document.querySelector('.preview');
previewPanel.querySelector('h2').textContent='2 · Symbol & 3D-Vorschau';
previewPanel.querySelector('#symbol').before(symbolEditor);
const sourcePanel=$('preset').closest('.panel');
$('entity').removeAttribute('size');
symbolEditor.querySelector('.editor-source').append($('preset').parentElement,$('set').parentElement,itGroupLabel);
symbolEditor.querySelector('.editor-search').append($('search').parentElement,$('entity').parentElement);
symbolEditor.querySelector('.editor-source').after($('note'));
symbolEditor.querySelector('.editor-options').append($('identity').parentElement,$('status').parentElement,$('hq').parentElement);
symbolEditor.querySelector('.editor-echelon').append($('echelon').parentElement);
symbolEditor.querySelector('.editor-echelon').append(leaderLevelLabel);
symbolEditor.querySelector('.editor-left').append($('left').parentElement);
symbolEditor.querySelector('.editor-centre').append($('symbol'));
symbolEditor.querySelector('.editor-right').append($('right').parentElement);
symbolEditor.querySelector('.editor-unit').append(unitNameLabel);
symbolEditor.querySelector('.editor-unit').append(bottomLabel);
symbolEditor.querySelector('.editor-advanced').append(mods,$('name').parentElement,$('code').parentElement);
sourcePanel.hidden=true;
function showSelectedEntity(){const selected=$('entity').selectedOptions[0];$('editorSelection').textContent=selected?'Ausgewählt: '+selected.textContent:'Kein passendes Basissymbol gefunden.';$('entity').title=selected?.textContent||'Kein passendes Basissymbol gefunden';}
for(const id of ['preset','set','search','entity'])$(id).addEventListener(id==='search'?'input':'change',showSelectedEntity);
showSelectedEntity();
const viewerHeading=document.createElement('h3');viewerHeading.className='viewer-heading';viewerHeading.textContent='3D-Vorschau';$('viewer').before(viewerHeading);
