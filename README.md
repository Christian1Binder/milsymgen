# Militärischer Symbolgenerator

Ein eigenständiger Generator für APP-6-orientierte Symbole mit SVG-Ausgabe und STL-Erzeugung für Land-Einheiten. Die 56 mitgelieferten Vorlagen stammen aus der bereitgestellten Zuordnung; Organisationsbezeichnungen und vereinfachte Funktionszeichen sind Momentaufnahmen, keine laufend aktualisierte Gliederung. Die vierte Kompanie FmBtl 10 ist ausdrücklich eine nicht belegte Arbeitsannahme. Quellen und Einschränkungen stehen in `public/Druckhinweise_und_Quellen.txt`.

## Start

Node.js und npm installieren, dann:

```sh
npm ci
npm run dev
```

Die angezeigte lokale Adresse mit `/src/index.html` im Browser öffnen. `npm run build` erstellt `dist/src/index.html` als selbstständige HTML-Datei und aktualisiert die ausgelieferte `index.html` im Repository-Hauptverzeichnis. Nach Änderungen an `src/` den Build ausführen und die aktualisierte `index.html` mit übertragen, damit GitHub Pages die neue Version anzeigt. Symbol- und Modelldaten werden lokal im Browser verarbeitet. Die Anwendung benötigt JavaScript, WebAssembly und WebGL. Der direkte Start der Einzeldatei hängt von den Dateizugriffsregeln des Browsers ab und wurde noch nicht interaktiv geprüft.

## Druck

Das Symbolfeld misst 50 × 30 mm. Die Grundplatte ist einschließlich Schutzrand 51,6 × 31,6 mm groß; seitliche Beschriftungsträger und die 6 mm hohe Lasche vergrößern die Gesamtmaße. Die Kennungen haben mindestens 2 mm seitlichen Rand. Standard: 3,8 mm Körper, 0,8 mm Relief, geschlossene Magnetkammer ab Z = 0,8 mm. Für einen 10 × 2 mm Magneten mit 0,3 mm Seitentoleranz ist die Kammer 10,3 × 2,2 mm; Einlegepause nach Z = 3,0 mm und Farbwechsel bei Z = 3,8 mm. Höhenzugabe in der Kammer ist auf maximal 0,2 mm begrenzt; bei höheren Magneten wächst der Körper automatisch in 0,2-mm-Schritten, sodass mindestens 0,8 mm Deckschicht bleibt. Die Oberfläche zeigt die berechneten Höhen an. Größere oder überlappende Magnete werden abgelehnt.

STL in einem Slicer öffnen, Geometrie, Brücken, Wandstärken und Pause prüfen. Die Pausenhöhe muss zur tatsächlichen Schichthöhe passen; Magnete vor dem Schließen gegen Anheben sichern. Ein physischer Probedruck und ein Passungstest sind erforderlich.

## Grenzen

Der SVG-Katalog verwendet milsymbol 2.2.0 und stanag-app6 0.2.0. Vollständige APP-6-Konformität oder Zulässigkeit jeder Merkmalskombination ist nicht zertifiziert. Die STL-Geometrie unterstützt vorerst nur Symbolbereich 10 (Land-Einheiten); Linien- und Flächensymbole sowie andere Symbolbereiche sind nicht als STL implementiert. Die Vorlagen werden anhand der gelieferten Kennungen und Symbolcodes neu erzeugt; sie sind keine bitidentischen Kopien der ursprünglichen STL-Dateien. Die Schrift im Relief kann von der SVG-Vorschau abweichen. Bei Konfigurationen, die unverbundene Körper erzeugen, wird die Ausgabe abgelehnt. Druck und Interaktion müssen vor produktivem Einsatz getestet werden.

`npm test` prüft Magnetabstände und -höhen, ein geschlossenes Beispielnetz sowie die Erzeugung aller 56 Vorlagen mit Standardmagnet. Ein Browser- oder Slicer-Test ist dadurch nicht ersetzt.

## Drittanbieter

Die Anwendung verwendet die MIT-lizenzierten Pakete `milsymbol`, `stanag-app6`, `three` und `manifold-3d`; ihre jeweiligen Lizenztexte liegen nach `npm ci` in den Paketverzeichnissen. Das SVG-Rendering stammt von [Spatial Illusions](https://github.com/spatialillusions/milsymbol).
