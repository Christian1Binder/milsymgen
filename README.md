# Militärischer Symbolgenerator

Ein eigenständiger Generator für APP-6-orientierte Symbole mit SVG- und STL-Ausgabe. Die 56 Original-STL aus dem bereitgestellten ZIP sind eingebettet. Organisationsbezeichnungen und vereinfachte Funktionszeichen sind Momentaufnahmen, keine laufend aktualisierte Gliederung. Die vierte Kompanie FmBtl 10 ist ausdrücklich eine nicht belegte Arbeitsannahme. Quellen und Einschränkungen stehen in `public/Druckhinweise_und_Quellen.txt`.

## Start

Node.js und npm installieren, dann:

```sh
npm ci
npm run dev
```

Die angezeigte lokale Adresse mit `/src/index.html` im Browser öffnen. `npm run build` erstellt `dist/src/index.html` als selbstständige HTML-Datei und aktualisiert die ausgelieferte `index.html` im Repository-Hauptverzeichnis. Nach Änderungen an `src/` den Build ausführen und die aktualisierte `index.html` mit übertragen, damit GitHub Pages die neue Version anzeigt. Symbol- und Modelldaten werden lokal im Browser verarbeitet. Die Anwendung benötigt JavaScript, WebAssembly und WebGL. Der direkte Start der Einzeldatei hängt von den Dateizugriffsregeln des Browsers ab und wurde noch nicht interaktiv geprüft.

## Druck

Bei unveränderter Vorlagenauswahl und Standardmagnet wird die Original-STL-Datei bytegenau ausgegeben. Werden nur Magnete geändert, wird die ursprüngliche Kammer aufgefüllt und eine neue Kammer aus dem ursprünglichen Volumen ausgeschnitten; bei Bedarf wird der Grundkörper höher. Ändert man Symbol oder Kennungen, entsteht ein neu berechnetes Modell – die STL-Dateien enthalten keine separat editierbaren Symbolkomponenten. Das Symbolfeld neu berechneter Modelle misst 50 × 30 mm, ihre Grundplatte einschließlich Schutzrand 51,6 × 31,6 mm; bei Originalvorlagen gelten die Maße des ZIP. Seitliche Beschriftungsträger und Lasche vergrößern die Gesamtmaße.

Standard: 3,8 mm Körper, 0,8 mm Relief, geschlossene Magnetkammer ab Z = 0,8 mm. Für einen 10 × 2 mm Magneten mit 0,3 mm Seitentoleranz ist die Kammer 10,3 × 2,2 mm; Einlegepause nach Z = 3,0 mm und Farbwechsel bei Z = 3,8 mm. Höhenzugabe in der Kammer ist auf maximal 0,2 mm begrenzt; bei höheren Magneten wächst der Körper automatisch in 0,2-mm-Schritten, sodass mindestens 0,8 mm Deckschicht bleibt. Die Oberfläche zeigt die berechneten Höhen an. Größere oder überlappende Magnete werden abgelehnt.

STL in einem Slicer öffnen, Geometrie, Brücken, Wandstärken und Pause prüfen. Die Pausenhöhe muss zur tatsächlichen Schichthöhe passen; Magnete vor dem Schließen gegen Anheben sichern. Ein physischer Probedruck und ein Passungstest sind erforderlich.

## Grenzen

Der SVG-Katalog verwendet milsymbol 2.2.0 und stanag-app6 0.2.0. Vollständige APP-6-Konformität oder Zulässigkeit jeder Merkmalskombination ist nicht zertifiziert. Der STL-Export unterstützt Land-Einheiten, Einzelpersonen und Ausrüstung/Fahrzeuge; Linien- und Flächensymbole sowie andere Symbolbereiche sind nicht als STL implementiert. Die Schrift neu berechneter Reliefs kann von der SVG-Vorschau abweichen. Bei Konfigurationen, die unverbundene Körper erzeugen, wird die Ausgabe abgelehnt. Druck und Passung müssen vor produktivem Einsatz getestet werden.

`npm test` prüft Magnetabstände und -höhen, ein geschlossenes Beispielnetz, Einzelpersonen und Ausrüstung sowie alle 56 Originale mit Standard- und einem angepassten Magnet. Ein Browser-, Slicer- oder Probedrucktest ist dadurch nicht ersetzt.

## Drittanbieter

Die Anwendung verwendet die MIT-lizenzierten Pakete `milsymbol`, `stanag-app6`, `three` und `manifold-3d`; ihre jeweiligen Lizenztexte liegen nach `npm ci` in den Paketverzeichnissen. Das SVG-Rendering stammt von [Spatial Illusions](https://github.com/spatialillusions/milsymbol).
