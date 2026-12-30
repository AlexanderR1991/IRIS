# Vom Globus zur Straßenkarte

**Bedienung** · Wähle auf der Erde eine Stelle und zoome mit dem Mausrad oder zwei Fingern hinein. Ein Doppelklick vergrößert den Ausschnitt am Mauszeiger. Umschalt + Doppelklick verkleinert ihn. Mit den Pfeiltasten lässt sich die Karte verschieben, mit Plus und Minus die Stufe wechseln. Nacht und Atlas bringen dich am gewählten Ort zum Globus zurück. Pos1 zeigt wieder die ganze Erde.

Beim Übergang ersetzt die Straßenkarte das lokale Globusbild. Die Karte enthält die in OpenStreetMap erfassten Straßen, Gebäude und Ortsnamen. Aktualität und Detailgrad variieren je nach Region. Ein Punkt kann eine ganze Stadt repräsentieren. Auch auf Straßenebene bleibt die Genauigkeit seiner ursprünglichen Ortsangabe unverändert.

## Herkunft und Abruf

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [Datenlizenz ODbL](https://opendatacommons.org/licenses/odbl/) · [Kachelrichtlinie](https://operations.osmfoundation.org/policies/tiles/) · [Kartenfehler melden](https://www.openstreetmap.org/fixthemap)

Der Browser fordert beim Wechsel in die Straßenansicht Bilder für den gewählten Ausschnitt direkt bei `https://tile.openstreetmap.org/{z}/{x}/{y}.png` an. Der Dienst erhält dabei unter anderem die IP-Adresse, die Herkunftswebsite und die angefragten Kachelkoordinaten. Sie lassen den betrachteten Bereich erkennen. Der Globus selbst verwendet lokale Kartenbilder.

Die Anwendung nutzt den normalen Browsercache und respektiert die Antwortheader. Neue Kacheln werden für den aktuellen Ausschnitt nach einer kurzen Eingabepause geladen. IRIS lädt keine Vorräte oder Offlinepakete. Bei einem Ladefehler lassen sich fehlende Kacheln erneut anfordern. Die Globusansichten bleiben unabhängig erreichbar. Für große Nutzerzahlen oder verbindliche Verfügbarkeit ist ein eigener oder entsprechend ausgelegter Kartendienst erforderlich.

## Geometrie und Grenzen

- Der Globus arbeitet orthografisch. Beim Übergang berücksichtigt IRIS die Breite im Bildzentrum, um den örtlichen Maßstab möglichst zu erhalten.
- [Web Mercator und XYZ-Kacheln](https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames) folgen bis Stufe 19. Die Skala zeigt die Zoomstufe und die ungefähre Bodenlänge pro CSS-Pixel im Bildzentrum. Das ist keine Positionsgenauigkeit.
- Die Zuordnung von Meldungen und Markern verwendet dieselbe Projektion. Am 180. Längengrad schließt die Karte horizontal an. Polflächen jenseits von etwa 85,05° bleiben dem Globus vorbehalten.
- Erdrotation, Gradnetz, Tag-Nacht-Beleuchtung und Polarlichtfläche gehören zum Globus. Beim Zurückwechseln bleiben die gewählten Ebenen erhalten.

Die Tests in [street.test.mjs](../tests/street.test.mjs) prüfen Projektion, Zoomen, Berührungsgesten, Ränder und Wiederholung fehlgeschlagener Abrufe ohne Netzverkehr.

## Ortssuche

Der Katalog und die Ortsnamen des geladenen Index werden lokal gefiltert. Erst die Wahl der Adresssuche oder Enter bei fehlenden Treffern ab drei Zeichen sendet den eingegebenen Text mit Sprachcode an [Photon](https://github.com/komoot/photon) bei Komoot. Der Dienst arbeitet mit Daten von [OpenStreetMap](https://www.openstreetmap.org/copyright). Bitte keine vertraulichen Angaben eingeben. Kein automatischer Abruf beim Tippen. Der Tab merkt sich Antworten und begrenzt die Abfragefrequenz. Der öffentliche Dienst ist für gelegentliche Abfragen vorgesehen. Bei größerer Nutzung muss ein eigener Dienst bereitgestellt werden.
