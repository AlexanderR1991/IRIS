# Quellen und Grenzen · Sources and limits

## Straßen und Nachrichten

Die [Straßenansicht](sources/STREETS.md) lädt Kartenbilder von [OpenStreetMap](https://www.openstreetmap.org/copyright). Die Adresssuche über [Photon](https://github.com/komoot/photon) ist eine separate Aktion. Die Suche im Katalog bleibt lokal.

Ein geöffneter [Nachrichtenfeed](sources/NEWS.md) liest einen öffentlichen Index von GitHub. Die Auswahl der Meldungen für das Kartenfenster erfolgt im Browser. Beim Öffnen einer einzelnen Meldung fragt der Browser weitere feste Feed-Adressen von MDR, DW, SRF und tagesschau.de ab. Es werden weder Artikeltexte noch Suchanfragen zur Analyse an einen KI-Dienst gesendet. Die [Quellenprobe](sources/VERA.md) verwendet nur Titel und Metadaten. Die Titel und verlinkten Texte stammen von den angegebenen Herausgebern.

## Zugeschaltete Daten

[Wetter · Open-Meteo](sources/WEATHER.md) · [Pegel · WSV](sources/WATER.md) · [Naturereignisse · NASA](sources/EONET.md) · [Polarlicht, ISS und Sonnenstand](sources/SPACE.md)

Erst beim Aktivieren stellt der Browser Verbindungen zu den ausgewählten Anbietern her. „Alle Live-Daten laden“ kontaktiert sechs Dienste. Diese sehen technisch bedingt die IP-Adresse. Die neun Mess- und Ereignisebenen senden keine Suchwörter, Kontodaten oder Browserstandorte. Beim Abruf einer Pegelkurve übermittelt die Seite die öffentliche Stationsnummer an PEGELONLINE. Vier Kategorien gehen gemeinsam an NASA EONET. IRIS speichert aktive Datensätze im Arbeitsspeicher des Tabs und nutzt sie bei schnellem Wiedereinschalten erneut. Beim Schließen der Seite endet die Abfrage. Für externe Inhalte gelten die jeweiligen Bedingungen.

## Gegenproben

Ein Klick auf den Temperaturvergleich überträgt die konfigurierte Stationskennung an IEM oder feste Stationskennungen und ein Zeitfenster an Bright Sky. [Stationsauswahl und Rechte](sources/WEATHER-CHECK.md). Erdbeben werden auf Wunsch anhand einer globalen Liste von EMSC-CSEM oder USGS verglichen. [Kataloge und Schwellen](sources/QUAKE-CHECK.md). Die Auswahl des Erdbebens bleibt lokal. Öffentliche Ereignisangaben aus Weltnews stammen bei GDACS aus dem [Global Disaster Alert and Coordination System](https://www.gdacs.org/). Die Darstellung wählt und rundet Daten und ist kein Warnsystem.

## Karten

- **Nachtansicht** · [earth-night.jpg](https://github.com/vasturiano/three-globe/blob/master/example/img/earth-night.jpg) aus den Beispielen von Vasco Asturiano, three-globe, [Lizenztext des Projekts](docs/assets/LICENSE-three-globe.txt). Unveränderte Datei mit Git-Blob `6889180889423b6bcd2c9dfed5e138bcdb5e5e8b`. Im Browser werden Kontrast und Farbwirkung verstärkt. Der Kartenstand ist in dieser Datei nicht verlässlich ausgewiesen. Die Lichter sagen nichts über die aktuelle Stromversorgung oder die Tageszeit aus.
- **Atlas** · Made with [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) (Public Domain). [Land 1:50m](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_land.geojson), [Seen 1:50m](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_lakes.geojson), [Landgrenzen 1:110m](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_boundary_lines_land.geojson). Generalisierte Linien, keine Aussage über politische Ansprüche.
- **Schummerung** · [earth-topology.png](https://github.com/vasturiano/three-globe/blob/master/example/img/earth-topology.png) aus demselben three-globe-Projekt. Git-Blob `666be0091174dd72c56b7b778a69ce69bcd5de27`. Die Graustufen dienen der Darstellung und sind keine vermessenen Höhenwerte in Metern.
- **Darstellung** · Ringlicht, Sterne und Atmosphäre sind grafische Elemente. Das Gradnetz hat 15° Abstand. Der Globus nutzt eine Kugelnäherung und eignet sich nicht zur Navigation.

Nur zum Neuerzeugen der optionalen Atlasgrafik wird `@napi-rs/canvas@0.1.100` benötigt. Die drei GeoJSON-Dateien mit gleicher Basis und Endung `.json` sowie die Schummerung als `terrain.png` in ein Eingabeverzeichnis legen. Git-Blobs in der Reihenfolge Land, Seen, Grenzen sind `c412c52b5286ba727dcb7047ecd6080bcbeb8298`, `5ddced58279ea13ae5023929f135bb7ecfd12d95` und `7242ec1f6c8b9bbe46cd4982877d7af8afa2c1e0`. Dann `node tools/atlas.cjs EINGABEVERZEICHNIS` ausführen.

## Orte und Messungen

Die [40 Einträge](docs/js/catalog.js) verweisen direkt auf Betreiber und Institutionen. Der Stand vom 30.12.2026 ist eine redaktionelle Auswahl. Koordinaten verorten das benannte Objekt oder Motiv näherungsweise. Ein Punkt vertritt weder die Grenze einer Welterbestätte noch den genauen Montageort einer Kamera. IRIS hostet keine Kamerabilder. Externe Inhalte bleiben bei den jeweiligen Rechteinhabern.

Die optionale Ebene verwendet den [USGS-Feed](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson) im [GeoJSON-Format](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php). Angezeigt werden Erdbeben mit Rohwert ab Magnitude 2,5. Andere Ereignistypen, gelöschte oder fehlerhafte Einträge und Duplikate können die Zahl der dargestellten Ereignisse gegenüber dem Feed verringern. Beobachtungen können sich nach Prüfung ändern. Messzeit und Datenstand stehen in UTC. Ein leerer gültiger Datensatz ist ein anderer Zustand als ein fehlgeschlagener Abruf.

Das Einschalten stellt eine Verbindung zum USGS her. Dabei erhält der Dienst technisch bedingt die IP-Adresse. IRIS sendet keine Suchanfragen, Ortsauswahl oder Anmeldedaten mit. Korrektur oder Entfernung eines Eintrags über [Issues](https://github.com/AlexanderR1991/IRIS/issues) mit der öffentlichen ID oder dem Quelllink anfragen. Bitte keine personenbezogenen Daten posten.

## English summary

The [MIT licence](LICENSE) covers IRIS code. See the map and third-party credits above. Night imagery and terrain are static visual references. Place markers are approximate. Camera images remain on their operators’ websites. Each optional live layer contacts its source directly. Enabling all layers contacts six providers. The data include measurements, model outputs and last reported locations with different timestamps. This is not a warning service.
