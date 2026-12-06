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

Das Feld „CS-Name der Einheit“ steht bei Land-Einheiten und zivilen Organisationen unabhängig von „Stab / Hauptquartier“ zur Verfügung. Der optionale Name mit bis zu 16 Zeichen ersetzt das Innenzeichen und erscheint in der SVG-Datei und als Relief im STL.
Neu erzeugte rechteckige Einheitensymbole übernehmen die 50 × 30 mm Grundplatte und die unten bündigen Kennungsträger der Originalvorlagen. Alle Größenzeichen, einschließlich der drei Zugpunkte, sitzen auf einer gemeinsamen oberen Lasche. Bei einem Hauptquartier ergänzt ein schmaler Mast links die Druckform. Die Lasche erscheint bei gewählter Größenordnung, die seitlichen Träger bei eingetragener Kennung.

Bei unveränderter Vorlagenauswahl und Standardmagnet wird die Original-STL-Datei bytegenau ausgegeben. Werden nur Magnete geändert, wird die ursprüngliche Kammer aufgefüllt und eine neue Kammer aus dem ursprünglichen Volumen ausgeschnitten. Bei Bedarf wird der Grundkörper höher. Änderungen an Symbol oder Kennungen erzeugen ein neues Modell. Dessen Träger folgt der Symbolkontur mit einem schmalen Rand. Zeichenmerkmale, Kennungen und Magnetkammern erhalten jeweils die erforderliche Trägerfläche. Bei Originalvorlagen gelten die Maße des ZIP.

Standard: 3,8 mm Körper, 0,8 mm Relief, geschlossene Magnetkammer ab Z = 0,8 mm. Für einen 10 × 2 mm Magneten mit 0,3 mm Seitentoleranz ist die Kammer 10,3 × 2,2 mm; Einlegepause nach Z = 3,0 mm und Farbwechsel bei Z = 3,8 mm. Höhenzugabe in der Kammer ist auf maximal 0,2 mm begrenzt; bei höheren Magneten wächst der Körper automatisch in 0,2-mm-Schritten, sodass mindestens 0,8 mm Deckschicht bleibt. Die Oberfläche zeigt die berechneten Höhen an. Größere oder überlappende Magnete werden abgelehnt.

STL in einem Slicer öffnen, Geometrie, Brücken, Wandstärken und Pause prüfen. Die Pausenhöhe muss zur tatsächlichen Schichthöhe passen; Magnete vor dem Schließen gegen Anheben sichern. Ein physischer Probedruck und ein Passungstest sind erforderlich.

## Grenzen

Der Katalog verwendet milsymbol 2.2.0 und stanag-app6 0.2.0. SVG und STL stehen für die darstellbaren Punktsymbole in allen Symbolbereichen zur Verfügung. Die Auswahl blendet Linien, Flächen und Einträge aus, für die der Renderer keine Geometrie liefert. Unverfügbare Modifikatoren werden deaktiviert. Vollständige APP-6-Konformität ist nicht zertifiziert. Die Schrift neu berechneter Reliefs kann von der SVG-Vorschau abweichen. Maßangaben und Passung im Slicer und am Probedruck prüfen.

`npm test` prüft die JFS-Kontur, Magnetmaße, STL-Kanten und alle 56 Originale mit Standard- und angepasster Kammer. `npm test -- --catalog` ergänzt alle darstellbaren Basissymbole mit jeder angebotenen Zugehörigkeit und jedem angebotenen Status sowie zusätzliche Modifikatorkombinationen.

## Drittanbieter

Die Anwendung verwendet die MIT-lizenzierten Pakete `milsymbol`, `stanag-app6`, `three` und `manifold-3d`; ihre jeweiligen Lizenztexte liegen nach `npm ci` in den Paketverzeichnissen. Das SVG-Rendering stammt von [Spatial Illusions](https://github.com/spatialillusions/milsymbol).
Für das Namensrelief verwendet sie Droid Sans Bold (Apache 2.0). Der Lizenzhinweis ist in den aus der Anwendung herunterladbaren Druckhinweisen enthalten.
