# Ein Globus für alle Ebenen

Die Website lädt zuerst lokale Karten und Orte. Ein Ausfall eines externen Dienstes darf diese Ansicht nicht unterbrechen. Es gibt keinen serverseitigen Prozess, der Besucher oder Bewegungen protokolliert. Der Quelltext in `docs/` ist gleichzeitig die veröffentlichte Anwendung.

## Vom Index zur Quellenprobe

Der [Sammler](tools/news.py) verarbeitet ausschließlich das [geprüfte Register](sources/feeds.json). Ein schreibgeschützter Job liest RSS, RDF und Atom hostweise. Der getrennte Publikationsjob ersetzt nur den automatisch erzeugten Stand im Zweig `weltnews`. Er prüft Datei, Mindestabdeckung, vorhandene Zweigstruktur und den erwarteten vorigen Commit. `main` und GitHub Pages bleiben davon getrennt. Für einen Fork muss das Ziel im Workflow und in `news.js` angepasst werden.

[news.js](docs/js/news.js) validiert Alter, Links und Koordinaten. [weltnews.js](docs/js/weltnews.js) folgt der Kartenansicht, sobald die Bewegung endet. Sie prüft die Hauptquelle gemeinsam mit dem Index und zusätzlichen Direktfeeds. Der [Vergleich](docs/js/review.js) arbeitet lokal auf Titeln. Ausfälle einzelner Dienste lassen den restlichen Vergleich zu. Die [Projektion](docs/js/geo.js) verwendet denselben Bildpunkt für das Kartenfenster und die Stecknadeln. [street.js](docs/js/street.js) berechnet Auflösung und Kacheln der Nahansicht.

## Einzelangaben und Gegenproben

Der [Titelvergleich](docs/js/review.js) legt pro unveränderlichem Index eine Wortliste mit Verweisen auf die Artikel an. Die Filterung bleibt lokal. Beim Öffnen setzt die Prüfung auf dem zugehörigen Stand auf. Sobald Direktfeeds eintreffen, berechnet der Browser die Auswahl auf einem neuen Stand erneut. Die angezeigten Ziffern folgen der jeweils sichtbaren Auswahl.

[compare.js](docs/js/compare.js) lädt nach einem Klick entweder einen [Stationswert](docs/js/weather-check.js) oder einen [Erdbebenkatalog](docs/js/quake-check.js). Beim Wechsel der Detailansicht werden laufende Anfragen abgebrochen. Die Hauptquelle bleibt auch bei Ausfall der Vergleichsquelle sichtbar.

## Was in Version 0.4 zusammenarbeitet

| Aufgabe | Modul | Verantwortung |
| --- | --- | --- |
| Ortsverzeichnis | [catalog.js](docs/js/catalog.js) | Stabile IDs, Standort, zweisprachiger Text, Betreiberlink |
| Datenabruf | [http.js](docs/js/http.js), [live.js](docs/js/live.js) | Abbruch, Fristen, Aktualisierung pro Anbieter |
| Quellen | [Wetter](docs/js/weather.js), [Pegel](docs/js/water.js), [NASA](docs/js/eonet.js), [Weltraum](docs/js/space.js) | Getrennte Datenprüfungen und Zeitbezüge |
| Erdbebendaten | [feeds.js](docs/js/feeds.js) | Abruf, Prüfung der Zeit, Koordinatenfolge, Einheiten, Dubletten |
| Ebenen und Suche | [layers.js](docs/js/layers.js) | Namen, Farben, Symbole, lokale Suche |
| Geometrie | [geo.js](docs/js/geo.js) | Projektion, Hemisphäre, Gruppierung im Bildschirmraum |
| Darstellung | [earth.js](docs/js/earth.js) | Kartenpixel, Gradnetz und Beleuchtung aus derselben Blickrichtung |
| Navigation | [navigation.js](docs/js/navigation.js) | Zeiger, Touch, Tastatur, Zoom, Drehung |
| Anwendung | [app.js](docs/js/app.js) | Gemeinsame Auswahl, Filter, Quellansicht, Aktualisierung |

### Datenvertrag für einen Ortsmarker

```js
{
  id: 'site-giza', layer: 'sites', lat: 29.976, lon: 31.13,
  title: 'Giza', source: 'UNESCO World Heritage Centre',
  url: 'https://whc.unesco.org/en/list/86/',
  note: { de: '…', en: '…' }
}
```

Breite und Länge sind Grad mit Nord und Ost positiv. Import aus GeoJSON dreht die Reihenfolge von `[lon, lat]` in benannte Felder. Ein fester Ort hat keine künstliche Messzeit. Die Suche zeigt auch ausgeblendete Ortskategorien und aktiviert sie bei Auswahl. Die Suche berücksichtigt dynamische Daten nur bei aktiven Ebenen. Nur feste Standorte erhalten dauerhafte Direktlinks über die ID im URL-Fragment.

### Gemeinsamer Ablauf für dynamische Daten

Ein Eintrag in `providers` enthält `load({signal})`, Zeitabstand, maximale Gültigkeit und optional ein Höchstalter je Datenpunkt. Jeder Adapter liefert `{updated, points}` mit Herkunft und Zeit pro Punkt. NOAA liefert zusätzlich ein Feld und einen Prognosezeitpunkt. Für NASA zählt das Abrufalter zusammen mit der Zeit je Einzelmeldung.

Eine einzige Instanz von `LiveSource` pro Anbieter verhindert parallele Abrufe derselben Quelle. Sobald die letzte zugehörige Ebene ausgeschaltet ist, stoppt der Abruf. Ein frischer Stand darf bis zur nächsten regulären Aktualisierung im Speicher bleiben. Bei einem Fehler verschwinden die betroffenen Marker. Ein aktiver, leerer Datensatz bleibt von diesem Zustand unterscheidbar. Fällige Abrufe pausieren bei verborgenem Tab. Jeder weitere Adapter braucht Tests für Zeit, fehlende Werte und Einheiten sowie eine Beschreibung in `sources/`.

### Beispiel USGS

`fetchQuakes({signal})` gibt `{updated, points}` zurück. Die Anwendung ergänzt Ebene und Quelle. Für den USGS sind `updated` und `time` Millisekunden seit 1970 UTC, `depth` ist die Tiefe in Kilometern und `mag` die gemeldete Magnitude. IRIS generiert den Link aus einer geprüften Kennung und gibt fremde Texte als Text aus.

- Aktivieren löst den Abruf aus. Ausschalten bricht ihn ab und entfernt die Daten. Eine verspätete Antwort darf eine neuere Auswahl nicht überschreiben.
- Bei sichtbarem Tab erfolgen Folgeabrufe ungefähr alle fünf Minuten. Nach zehn Sekunden läuft die Anfrage aus. Eine Stunde alte Daten werden nach Überschreiten des Grenzwertes verworfen. Für Uhrabweichungen sind maximal fünf Minuten in die Zukunft erlaubt.
- Der Test mit einem Magnitudenwert von 2,45 verhindert, dass eine gerundete Überschrift den Grenzwert 2,5 aushebelt. Ein Gegenfall mit 0 Ereignissen verhindert die Verwechslung eines leeren Ergebnisses mit einem Ladefehler.

## Nächste technische Schritte

1. **Neue Datenanbieter.** Pro Anbieter Abrufkontingent und Nutzungsrechte prüfen. Daten mit Schlüsseln müssen über einen getrennt betriebenen Dienst laufen.
2. **Linien und Flächen.** GeoJSON-Geometrien mit stabiler ID, Bezug zur Originalquelle und Gültigkeitsintervall speichern. Übertritte der Datumsgrenze und Horizontschnitt testen. Eine Lücke in einem Flugweg darf keine beobachtete Verbindung vortäuschen.
3. **Viele Punkte.** Die einfache Gruppierung in Bildschirmkoordinaten ist für die kleine Auswahl ausgelegt. Vor großen Beständen regionale Kacheln und räumlichen Index einsetzen. Eine zeitlich begrenzte Abfrage sollte nur den sichtbaren Ausschnitt laden. Bei 10.000 Testpunkten Anzahl, Reaktionszeit und Speicherverbrauch messen.
4. **Prüfung mit Vera.** Beobachtung, Ableitung und Widerspruch jeweils mit eigenem Ursprung erfassen. Zwei Wiederveröffentlichungen zählen als eine Quelle. Eine KI-Deutung erhält eine eigene Ebene. Vor einer Weitergabe an November muss die Herkunft nachvollziehbar sein.

[Anwendungsfälle und Abnahmekriterien](ROADMAP.md)
