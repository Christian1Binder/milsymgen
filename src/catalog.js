import ms from 'milsymbol';
import { app6d } from 'stanag-app6';

export const unitEchelons = [
 ['00', 'Keine'], ['11', 'Trupp / Team'], ['12', 'Gruppe'], ['13', 'Halbzug / Sektion'],
 ['14', 'Zug'], ['15', 'Kompanie / Batterie'], ['16', 'Bataillon'], ['17', 'Regiment'],
 ['18', 'Brigade'], ['21', 'Division'], ['22', 'Korps'], ['23', 'Armee'],
 ['24', 'Heeresgruppe'], ['25', 'Region'], ['26', 'Kommando']
];

export function entriesFor(set) {
 return (app6d[set]?.mainIcon || []).filter(row =>
  /^\d{6}$/.test(row.Code || '') &&
  !/reserved|hierarchical purposes only|for training/i.test(row.Remarks || '') &&
  (set !== '25' || /^Point\b/.test(row['Geometric Rendering'] || ''))
 );
}

export function modifierOptions(set, number) {
 const column = number === 1 ? 'First Modifier' : 'Second Modifier';
 const rows = app6d[set]?.['modifier' + number] || [];
 const options = rows.filter(row =>
  /^\d{2}$/.test(row.Code || '') && row.Code !== '00' &&
  !/reserved|hierarchical purposes only/i.test([row[column], row.Remarks].join(' '))
 ).map(row => [row.Code, row[column] || row.Code]);
 return [['00', 'Keine'], ...new Map(options)];
}

export function renderer(code) {
 if (!/^\d{20}$/.test(code)) return null;
 const symbol = new ms.Symbol(code, { size: 100, standard: 'APP6' });
 return symbol.isValid() ? symbol : null;
}
