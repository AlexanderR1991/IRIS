<img src="docs/assets/iris.svg" width="64" alt="IRIS">

# IRIS · The Eyes of Vera

**Was lässt sich an einem Ort auf der Erde beobachten, und wer liefert die Information?**

[Globus öffnen](https://alexanderr1991.github.io/IRIS/) · [English](https://alexanderr1991.github.io/IRIS/?lang=en) · [Gizeh anfliegen](https://alexanderr1991.github.io/IRIS/#site-giza) · [Vera](https://alexanderr1991.github.io/Vera/de/)

Ziehe die Erde, wechsle zwischen Nachtbild und Reliefatlas oder drücke `/` für die Suche. Wähle einen Punkt für die Beschreibung und die Originalquelle. Eine Zahl bündelt mehrere Orte. Über **Alle Orte** erreichst du auch die Rückseite der Erde.

## Aktuelle Daten · Version 0.2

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

Der Globus funktioniert ohne Anmeldung, Schlüssel, Tracking oder Kartenserver. Die beiden Grundkarten sind statisch. Aktivierte Live-Ebenen kontaktieren die Anbieter direkt. **IRIS ist kein Warnsystem.**

## Eine neue Ebene beitragen

1. Prüfe Quelle, Nutzungsbedingungen, geografische Genauigkeit und Zeitbezug. [Quellenverzeichnis](SOURCES.md)
2. Für einen festen Ort ergänze den [Katalog](docs/js/catalog.js). Für eine neue Kategorie registriere Farbe, Symbol und Namen in [layers.js](docs/js/layers.js) und ergänze die Katalogprüfung. [Technischer Rahmen](ARCHITECTURE.md)
3. Ergänze einen Gegenfall. Nach Änderungen an JavaScript oder CSS mit `npm run revision` die Dateikennungen im HTML erneuern. Dann `npm test` ausführen. Prüfe die Änderung auf dem Globus in beiden Sprachen. Beschreibe im Pull Request, welchen Erkenntnisgewinn der neue Punkt bringt.

## Lokal starten

Die Website liegt vollständig in `docs/`. Vom Projektverzeichnis aus genügt ein statischer HTTP-Server.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

[Lokale Ansicht](http://127.0.0.1:8080/) · Tests mit Node.js 22 oder neuer und `npm test`. Keine Paketinstallation für Betrieb und Tests erforderlich.

## Wie es weitergeht

[Ausbauplan mit Abnahmetests](ROADMAP.md) · [Architektur](ARCHITECTURE.md) · [Quellen und Rechte](SOURCES.md) · [MIT-Lizenz für den Code](LICENSE)

IRIS ist ein eigenständiges Projekt von [Vera](https://github.com/AlexanderR1991/Vera). Es nutzt eigene Kartenlogik und öffentlich dokumentierte Quellen. Die Standortverknüpfung führt bei Gizeh zum [GIZA-Projekt](https://github.com/AlexanderR1991/GIZA). Automatische Analysen durch Vera, Flug- und Schiffsverkehr und die Übergabe an November sind geplante Erweiterungen.
