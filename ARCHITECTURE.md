# Ein Globus für alle Ebenen

Die Website lädt zuerst lokale Karten und Orte. Ein Ausfall des USGS darf diese Ansicht nicht unterbrechen. Es gibt keinen serverseitigen Prozess, der Besucher oder Bewegungen protokolliert. Der Quelltext in `docs/` ist gleichzeitig die veröffentlichte Anwendung.

## Was in Version 0.1 zusammenarbeitet

| Aufgabe | Modul | Verantwortung |
| --- | --- | --- |
| Ortsverzeichnis | [catalog.js](docs/js/catalog.js) | Stabile IDs, Standort, zweisprachiger Text, Betreiberlink |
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

Breite und Länge sind Grad mit Nord und Ost positiv. Import aus GeoJSON dreht die Reihenfolge von `[lon, lat]` in benannte Felder. Ein fester Ort hat keine künstliche Messzeit. Die Suche zeigt auch ausgeblendete Ortskategorien und aktiviert sie bei Auswahl. Die Erdbebensuche setzt voraus, dass die Ebene aktiv ist. Nur feste Standorte erhalten dauerhafte Direktlinks über die ID im URL-Fragment.

### Erste dynamische Ebene

`fetchQuakes({signal})` gibt `{updated, points}` zurück. Die Anwendung ergänzt Ebene und Quelle. Für den USGS sind `updated` und `time` Millisekunden seit 1970 UTC, `depth` ist die Tiefe in Kilometern und `mag` die gemeldete Magnitude. IRIS generiert den Link aus einer geprüften Kennung und gibt fremde Texte als Text aus.

- Aktivieren löst den Abruf aus. Ausschalten bricht ihn ab und entfernt die Daten. Eine verspätete Antwort darf eine neuere Auswahl nicht überschreiben.
- Bei sichtbarem Tab erfolgen Folgeabrufe ungefähr alle fünf Minuten. Nach zehn Sekunden läuft die Anfrage aus. Eine Stunde alte Daten werden nach Überschreiten des Grenzwertes verworfen. Für Uhrabweichungen sind maximal fünf Minuten in die Zukunft erlaubt.
- Der Test mit einem Magnitudenwert von 2,45 verhindert, dass eine gerundete Überschrift den Grenzwert 2,5 aushebelt. Ein Gegenfall mit 0 Ereignissen verhindert die Verwechslung eines leeren Ergebnisses mit einem Ladefehler.

## Nächste technische Schritte

1. **Zweite dynamische Quelle.** Dann den heute auf USGS zugeschnittenen Aktualisierungszustand aus `app.js` in einen gemeinsamen Ablauf je Quelle auslagern. Jede Quelle erklärt Abrufintervall, Ablaufzeit, Einheiten, Nutzungsbedingungen, Attribution, Datentyp und erlaubte Zielhosts. Daten mit Schlüsseln müssen über einen getrennt betriebenen Dienst laufen.
2. **Linien und Flächen.** GeoJSON-Geometrien mit stabiler ID, Bezug zur Originalquelle und Gültigkeitsintervall speichern. Übertritte der Datumsgrenze und Horizontschnitt testen. Eine Lücke in einem Flugweg darf keine beobachtete Verbindung vortäuschen.
3. **Viele Punkte.** Die einfache Gruppierung in Bildschirmkoordinaten ist für die kleine Auswahl ausgelegt. Vor großen Beständen regionale Kacheln und räumlichen Index einsetzen. Eine zeitlich begrenzte Abfrage sollte nur den sichtbaren Ausschnitt laden. Bei 10.000 Testpunkten Anzahl, Reaktionszeit und Speicherverbrauch messen.
4. **Prüfung mit Vera.** Beobachtung, Ableitung und Widerspruch jeweils mit eigenem Ursprung erfassen. Zwei Wiederveröffentlichungen zählen als eine Quelle. Eine KI-Deutung erhält eine eigene Ebene. Vor einer Weitergabe an November muss die Herkunft nachvollziehbar sein.

[Anwendungsfälle und Abnahmekriterien](ROADMAP.md)
