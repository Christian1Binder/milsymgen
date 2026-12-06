import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { boundingBox, glyphs, resolution, underlineThickness } from 'three/examples/fonts/droid/droid_sans_bold.typeface.json';

export const headquartersFont = new FontLoader().parse({ boundingBox, glyphs, resolution, underlineThickness });
export const headquartersFontFamily = 'Droid Sans, Arial, sans-serif';

export function symbolSvg(symbol, headquartersName = '') {
 const name = headquartersName.normalize('NFC').trim().replace(/\s+/gu, ' ');
 if (!name) return symbol.asSVG();

 const characters = Array.from(name);
 if (characters.some(char => !glyphs[char])) {
  throw Error('Der Hauptquartiername enthält ein Zeichen, das die Druckschrift nicht unterstützt.');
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
