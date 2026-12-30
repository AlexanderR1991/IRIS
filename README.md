<img src="docs/assets/iris.svg" width="64" alt="IRIS">

# IRIS · The Eyes of Vera

**Was lässt sich an einem Ort auf der Erde beobachten, und wer liefert die Information?**

[Globus öffnen](https://alexanderr1991.github.io/IRIS/) · [English](https://alexanderr1991.github.io/IRIS/?lang=en) · [Gizeh anfliegen](https://alexanderr1991.github.io/IRIS/#site-giza) · [Vera](https://alexanderr1991.github.io/Vera/de/)

Ziehe die Erde, wechsle zwischen Nachtbild und Reliefatlas oder drücke `/` für die Suche. Wähle einen Punkt für die Beschreibung und die Originalquelle. Eine Zahl bündelt mehrere Orte. Über **Alle Orte** erreichst du auch die Rückseite der Erde.

## Wie gut lässt sich eine Angabe prüfen? · Version 0.4

**[Meldungen mit Vergleich öffnen](https://alexanderr1991.github.io/IRIS/?vergleich=1)** · Der Filter zeigt Titel, zu denen nach dem Abzug möglicher Übernahmen noch ein Vergleich bleibt. Schalte ihn aus, um alle Meldungen zu sehen. Unter **Was steht in welchen Titeln?** führt jede Ziffer zum zugehörigen Bericht. Der Textvergleich kann auch bei verwandten Themen anschlagen. „Offen“ bedeutet, dass ein weiterer passender Titel fehlt.

- **[Wetter](sources/WEATHER-CHECK.md)** · Wetter einschalten, Eilenburg wählen und „Mit Station vergleichen“ drücken. Die Karte nennt Messort, Entfernung, Zeitpunkt und Temperaturdifferenz. Für 38 der 40 Referenzorte gibt es eine Zuordnung. Aktuelle Messwerte können fehlen.
- **[Erdbeben](sources/QUAKE-CHECK.md)** · USGS-Punkt öffnen und „Mit EMSC vergleichen“ wählen. Bei geeigneten GDACS-Erdbebenmeldungen in Weltnews gibt es zusätzlich den Abgleich mit der USGS-Wochenliste.
- **[Pegel](sources/WATER.md)** · Der Verlauf prüft die Messung zur selben Uhrzeit. Beide Werte stammen vom selben Pegel. Bei [NASA-Ereignissen](sources/EONET.md) führen Links zu verfügbaren Originalmeldungen.

## Straßen und Vera Weltnews

**[Eilenburg öffnen](https://alexanderr1991.github.io/IRIS/?ort=eilenburg)** · Mit Mausrad, Doppelklick oder zwei Fingern geht es bis Zoomstufe 19. **Straßen** öffnet die aktuelle Mitte direkt, **Nacht** und **Atlas** führen zum Globus zurück. Die Ortssuche kennt den Katalog und Städte im Nachrichtenindex. Mit „Mit Photon nach Adresse suchen“ kannst du eine Adresse gezielt nachschlagen.

**Vera Weltnews** steht rechts. Auf kleinen Bildschirmen öffnet der gleichnamige Knopf die Liste. „Umgebung“ folgt der Karte. In der Straßenansicht bleiben Orte im Umkreis von 50 km um die Mitte sichtbar. „Welt“ durchsucht auch Meldungen ohne zugeordneten Ort. „Quellen“ zeigt die Feeds und ihren letzten Stand. Der Ortsbezug einer Meldung ist näherungsweise. Der Hinweis „Redaktionsgebiet“ beschreibt das Gebiet eines Feeds.

Klicke auf eine Meldung. Welche anderen Redaktionen schreiben darüber? Wo weichen Zahlen ab? Was bleibt nach Abzug ähnlicher Formulierungen übrig? Die **[Quellenprobe](sources/VERA.md)** vergleicht automatisch Überschriften, Veröffentlichungszeiten und bekannte Mediengruppen. Ob die Aussage stimmt, bleibt am Original zu prüfen.

[99 registrierte Feeds](sources/feeds.json) · [Ortsbezug und Aktualisierung](sources/NEWS.md) · [Straßenkarte und Datenlizenz](sources/STREETS.md)

## Aktuelle Daten

Öffne **Ebenen → Live-Daten**. Aktiviere eine Quelle einzeln oder wähle **Alle Live-Daten laden**. Das Fadenkreuz neben der Raumstation richtet die Ansicht auf die ISS. Bei Polarlicht kannst du zwischen Nord- und Südpol wechseln. Das Sonnensymbol unten zeigt die aktuelle Tag-Nacht-Grenze.

| Ebenen | Bedeutung | Erneuter Abruf bei sichtbarem Tab |
| --- | --- | --- |
| [Wetter](sources/WEATHER.md) | Open-Meteo-Modell an 40 Orten, darunter Eilenburg und Gizeh | 15 min |
| [Pegel](sources/WATER.md) | WSV-Messwerte an deutschen Bundeswasserstraßen | 10 min |
| Erdbeben | USGS ab Magnitude 2,5 in 24 Stunden | 5 min |
| [Feuer, Stürme, Vulkane, Eisberge](sources/EONET.md) | Letzte gemeldete Punkte aus offenen NASA-Einträgen. Zeitfenster je nach Kategorie 14 bis 42 Tage | 30 min |
| [ISS](sources/SPACE.md) | Berechnete Bodenposition, Höhe und Geschwindigkeit | 15 s |
| [Polarlicht](sources/SPACE.md) | NOAA-Prognose als modellierte Fläche über beiden Polen | 5 min |

**Beispiel für Sachsen** · Schalte Wetter und Pegel ein. Suche zuerst „Eilenburg“ und dann „Dresden“. Das Wetter ist ein Modellwert, der Elbpegel eine Messung. Über „24-Stunden-Verlauf laden“ öffnest du die Messreihe des gewählten Pegels. Die Mulde gehört hier zum sächsischen Messnetz. Den Verweis auf die amtlichen Muldewerte findest du bei Eilenburg.

## Lokaler Katalog

| Ebene | Inhalt | Zeitbezug |
| --- | --- | --- |
| Webcams | 13 Links zu öffentlichen Natur- und Himmelskameras | Aufnahmezeit und Verfügbarkeit beim Betreiber |
| Sternwarten | 12 astronomische Standorte | Ortskatalog |
| Welterbe | 15 Orte mit UNESCO-Eintrag, darunter Gizeh | Ortskatalog |

Die beiden Globuskarten liegen lokal. Weltnews liest bei geöffnetem Feed den öffentlichen Index von GitHub. Die Straßenansicht bezieht Kacheln von OpenStreetMap. Aktivierte Live-Ebenen kontaktieren die Anbieter direkt. **IRIS ist kein Warnsystem.**

## Eine neue Ebene beitragen

1. Prüfe Quelle, Nutzungsbedingungen, geografische Genauigkeit und Zeitbezug. [Quellenverzeichnis](SOURCES.md)
2. Für einen festen Ort ergänze den [Katalog](docs/js/catalog.js). Für eine neue Kategorie registriere Farbe, Symbol und Namen in [layers.js](docs/js/layers.js) und ergänze die Katalogprüfung. [Technischer Rahmen](ARCHITECTURE.md)
3. Ergänze einen Gegenfall. Nach Änderungen an JavaScript oder CSS mit `npm run revision` die Dateikennungen im HTML erneuern. Dann `npm test` ausführen. Prüfe die Änderung auf dem Globus in beiden Sprachen. Beschreibe im Pull Request, welchen Erkenntnisgewinn der neue Punkt bringt.

## Lokal starten

Die Website liegt vollständig in `docs/`. Vom Projektverzeichnis aus genügt ein statischer HTTP-Server.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

[Lokale Ansicht](http://127.0.0.1:8080/) · Tests mit Node.js 22 oder neuer und `npm test`. Den Sammler mit Python ab 3.11 und `python3 -m unittest discover -s tests -p "*_python.py"` prüfen. Keine Paketinstallation für Betrieb und Tests erforderlich.

## Wie es weitergeht

[Ausbauplan mit Abnahmetests](ROADMAP.md) · [Architektur](ARCHITECTURE.md) · [Quellen und Rechte](SOURCES.md) · [MIT-Lizenz für den Code](LICENSE)

IRIS ist ein eigenständiges Projekt von [Vera](https://github.com/AlexanderR1991/Vera). Es nutzt eigene Kartenlogik und öffentlich dokumentierte Quellen. Die Standortverknüpfung führt bei Gizeh zum [GIZA-Projekt](https://github.com/AlexanderR1991/GIZA). Eine Prüfung vollständiger Artikel, Flug- und Schiffsverkehr und die Übergabe an November sind geplante Erweiterungen.
