import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { boundingBox, glyphs, resolution, underlineThickness } from 'three/examples/fonts/droid/droid_sans_bold.typeface.json';

export const headquartersFont = new FontLoader().parse({ boundingBox, glyphs, resolution, underlineThickness });
export const headquartersFontFamily = 'Droid Sans, Arial, sans-serif';

// Render free text in a blank individual icon while retaining sector modifiers.
export function individualTextSvg(blankSymbol, value = '') {
 const name=value.normalize('NFC').trim().replace(/\s+/gu,' ');
 if(!name)return blankSymbol.asSVG();
 const characters=Array.from(name);
 if(characters.some(char=>!glyphs[char]))throw Error('Der Text im Personensymbol enthält ein Zeichen, das die Druckschrift nicht unterstützt.');
 const advance=characters.reduce((sum,char)=>sum+glyphs[char].ha,0)/resolution;
 const size=Math.min(24,blankSymbol.metadata.baseGeometry.bbox.width()*.72/advance);
 const document=new DOMParser().parseFromString(blankSymbol.asSVG(),'image/svg+xml');
 const root=document.documentElement,label=document.createElementNS(root.namespaceURI,'text');
 for(const [key,val] of Object.entries({x:100,y:112,'text-anchor':'middle','font-size':size,'font-family':headquartersFontFamily,'font-weight':'bold',fill:'black','data-individual-text':'true'}))label.setAttribute(key,String(val));
 label.textContent=name;root.appendChild(label);
 return new XMLSerializer().serializeToString(root);
}

export function symbolSvg(symbol, unitName = '') {
 const name = unitName.normalize('NFC').trim().replace(/\s+/gu, ' ');
 if (!name) return symbol.asSVG();

 const characters = Array.from(name);
 if (characters.some(char => !glyphs[char])) {
  throw Error('Der CS-Name enthält ein Zeichen, das die Druckschrift nicht unterstützt.');
 }
 const advance = characters.reduce((width, char) => width + glyphs[char].ha, 0) / resolution;

 // Fit the centered C2 field to the frame, including diamond and clover frames.
 // The normal external text-field size is unused and must not widen the SVG.
 symbol.setOptions({ icon: false, infoSize: 1, specialHeadquarters: name });
 const label = symbol.drawInstructions.find(instruction => instruction.type === 'text' && instruction.text === name);
 const maxWidth = symbol.metadata.baseGeometry.bbox.width() * .72;
 label.fontsize = Math.min(label.fontsize, maxWidth / advance);
 label.y = 100 + label.fontsize * .35;
 label.fontfamily = headquartersFontFamily;
 return symbol.asSVG();
}
