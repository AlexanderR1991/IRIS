<img src="docs/assets/iris.svg" width="64" alt="IRIS">

# IRIS · The Eyes of Vera

**Was lässt sich an einem Ort auf der Erde beobachten, und wer liefert die Information?**

[Globus öffnen](https://alexanderr1991.github.io/IRIS/) · [English](https://alexanderr1991.github.io/IRIS/?lang=en) · [Gizeh anfliegen](https://alexanderr1991.github.io/IRIS/#site-giza) · [Vera](https://alexanderr1991.github.io/Vera/de/)

Ziehe die Erde, wechsle zwischen Nachtbild und Reliefatlas oder drücke `/` für die Suche. Wähle einen Punkt für die Beschreibung und die Originalquelle. Eine Zahl bündelt mehrere Orte. Über **Alle Orte** erreichst du auch die Rückseite der Erde.

## Was heute funktioniert

| Ebene | Inhalt in 0.1 | Zeitbezug |
| --- | --- | --- |
| Webcams | 13 Links zu öffentlichen Natur- und Himmelskameras | Aufnahmezeit und Verfügbarkeit beim Betreiber |
| Sternwarten | 12 astronomische Standorte | Ortskatalog |
| Welterbe | 15 Orte mit UNESCO-Eintrag, darunter Gizeh | Ortskatalog |
| Erdbeben | USGS-Epizentren mit Magnitude ab 2,5 und Tiefe | Auf Wunsch die letzten 24 Stunden zum Datenstand |

Der Globus funktioniert ohne Anmeldung, Schlüssel, Tracking oder Kartenserver. Die beiden Grundkarten sind statisch. Die Erdbebenabfrage erfolgt direkt vom Browser zum USGS, sobald du die Ebene aktivierst. Die anderen Links öffnen externe Seiten erst auf Klick. **IRIS ist kein Warnsystem.**

## Eine neue Ebene beitragen

1. Prüfe Quelle, Nutzungsbedingungen, geografische Genauigkeit und Zeitbezug. [Quellenverzeichnis](SOURCES.md)
2. Für einen festen Ort ergänze den [Katalog](docs/js/catalog.js). Für eine neue Kategorie registriere Farbe, Symbol und Namen in [layers.js](docs/js/layers.js) und ergänze die Katalogprüfung. [Technischer Rahmen](ARCHITECTURE.md)
3. Ergänze einen Gegenfall und führe die Tests aus. Prüfe die Änderung auf dem Globus in beiden Sprachen. Beschreibe im Pull Request, welchen Erkenntnisgewinn der neue Punkt bringt.

## Lokal starten

Die Website liegt vollständig in `docs/`. Vom Projektverzeichnis aus genügt ein statischer HTTP-Server.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

[Lokale Ansicht](http://127.0.0.1:8080/) · Tests mit Node.js 22 oder neuer und `npm test`. Keine Paketinstallation für Betrieb und Tests erforderlich.

## Wie es weitergeht

[Ausbauplan mit Abnahmetests](ROADMAP.md) · [Architektur](ARCHITECTURE.md) · [Quellen und Rechte](SOURCES.md) · [MIT-Lizenz für den Code](LICENSE)

IRIS ist ein eigenständiges Projekt von [Vera](https://github.com/AlexanderR1991/Vera). Es nutzt eigene Kartenlogik und öffentlich dokumentierte Quellen. Die Standortverknüpfung führt bei Gizeh zum [GIZA-Projekt](https://github.com/AlexanderR1991/GIZA). Automatische Analysen durch Vera, Flug- und Schiffsverkehr und die Übergabe an November sind geplante Erweiterungen.
