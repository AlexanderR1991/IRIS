# IRIS · Vom Globus zum gemeinsamen Lagebild

Eine Frage soll den Ausbau leiten. **Was hat sich an diesem Ort verändert, und woran erkennen wir das?** Alle Ebenen teilen sich denselben Globus, dieselbe Ortsauswahl und später dieselbe Zeitachse. Die folgenden Versionen sind Vorschläge. Die verlinkten Dienste sind mögliche Quellen.

## Stand 0.4 · Belege und offene Fragen

Die [Titelprüfung](sources/VERA.md) berücksichtigt jetzt Agenturangaben, Verbindungen über mehrere Mediengruppen, einzelne Zahlen und Ortsnennungen. Messungen und Katalogmeldungen lassen sich über die [Gegenproben](SOURCES.md) vergleichen. Als nächster Schritt bieten sich belegbare Einzelzitate aus frei nutzbaren Primärdokumenten mit Version und Absatz an. Eine Behauptung soll sich bis zu ihrem Ursprung zurückverfolgen lassen.

## Stand 0.3 · Straße und Weltnews

Die Straßenansicht und der [regionale Nachrichtenindex](sources/NEWS.md) sind eingebaut. Die [Quellenprobe](sources/VERA.md) arbeitet auf Überschriften.

## Stand 0.2 · Wetter und Wasserstände

Das [erste gemeinsame System](ARCHITECTURE.md) lädt Wetter, Pegel, Erdbeben, offene Naturmeldungen, ISS-Position und Polarlichtmodell. Modellzeit, Messzeit und Datenherkunft sind pro Auswahl sichtbar. Die Pegelansicht lädt die letzten 24 Stunden auf Wunsch.

### Nächster Versuch · Messreihen vergleichen

Als ersten Versuch zeigen wir den [stündlichen Niederschlag](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/precipitation/recent/) im Raum Dresden und den [Elbpegel 501060](https://pegelonline.wsv.de/gast/stammdaten?pegelnr=501060) für denselben Tag. Der [DWD](https://opendata.dwd.de/climate_environment/CDC/Nutzungsbedingungen_German.pdf) verlangt für die CDC-Daten eine Quellenangabe gemäß CC BY 4.0. [PEGELONLINE](https://pegelonline.wsv.de/webservice/ueberblick) liefert ungeprüfte Rohdaten unter DL-DE-Zero-2.0. Jede Quelle erhält einen eigenen Adapter mit Einheit, Messzeit, Abrufzeit und maximalem Datenalter.

**Abnahme.** In einem Test mit 24 Stunden bleibt eine fehlende Messung als Lücke sichtbar. Bei Ausfall des Pegeldienstes bleiben Wetter und Globus nutzbar. IRIS leitet aus dem Pegel allein keine Hochwasserwarnung ab.

## Ausblick · Landschaftskameras direkt öffnen

Wir beginnen mit einer Vulkanansicht am [Kīlauea](https://www.usgs.gov/observatories/hvo/v3cam-kilauea-volcano-hawaii-south-halemaumau-crater). Die Kamera ist schwenkbar. Standort und Blickrichtung werden deshalb getrennt erfasst. Vor jeder Einbettung prüfen wir Bildrechte, Abrufgrenzen und Erlaubnis zur Weitergabe. Das Bild lädt erst auf Wunsch. Wir archivieren keine Personenaufnahmen.

**Abnahme.** Eine gesperrte oder ausgefallene Vorschau lässt den Originallink erreichbar. Fehlt die Aufnahmezeit, steht dort „Zeit unbekannt“. Betreiber können eine Entfernung über das Repo anfragen.

## Ausblick · Brände im Zeitverlauf untersuchen

[NASA EONET](https://eonet.gsfc.nasa.gov/docs/v3) liefert Ereignisse, [FIRMS](https://firms.modaps.eosdis.nasa.gov/api/) liefert thermische Auffälligkeiten. Ein heißes Pixel kann mehrere Ursachen haben. IRIS unterscheidet Messpunkt, gemeldetes Ereignis und belegte Brandfläche. Ein separater Dienst übernimmt Abrufe mit API-Schlüssel und speichert nur zulässige Zeitstände. Die Website auf GitHub Pages bleibt ohne Schlüssel lauffähig.

**Abnahme.** Der Zeitregler rekonstruiert drei gespeicherte Stände. Später eingegangene Korrekturen bleiben im früheren Wissensstand unsichtbar. Ein einzelner Messpunkt erzeugt keine Brandfläche.

## 0.5 · Verkehrswege und Bewegung darstellen

Wir testen Linien und Flächen mit Hafen- und Verkehrswegen aus [OpenStreetMap](https://www.openstreetmap.org/copyright/de). Für die Datenbank berücksichtigen wir Namensnennung und Weitergaberegeln der ODbL. [Kystverket](https://www.kystverket.no/en/sea-transport-and-ports/ais/access-to-ais-data/) bietet regionale AIS-Daten für norwegische Gewässer unter NLOD. Für den laufenden Einsatz der [OpenSky-REST-API](https://opensky-network.org/about/terms-of-use) brauchen wir vorab eine schriftliche Vereinbarung. Bis dahin testen wir Flugspuren mit gekennzeichneten synthetischen Daten.

**Abnahme.** Ein Testweg über die Datumsgrenze bleibt kurz. Bei Empfangslücken bricht die Spur ab. Die Übersicht fasst dichte Gebiete zusammen und nennt die räumliche Abdeckung. Eine Personensuche ist ausgeschlossen.

## 0.6 · Quellen mit Vera abgleichen

Für humanitäre Meldungen prüfen wir [ReliefWeb](https://apidoc.reliefweb.int/). Die API setzt einen genehmigten Anwendungsnamen voraus. Wir verlinken die Ursprungsmeldung und prüfen die Nutzungsrechte pro Herausgeber. Vera gruppiert Meldungen nach Ort und Zeitraum und legt Abhängigkeiten sowie Widersprüche offen.

**Abnahme.** Drei Kopien derselben Meldung zählen als ein Ursprung. Eine unabhängige Gegenmeldung bleibt daneben sichtbar. Eine Angabe auf Landesebene erhält keinen erfundenen Punkt in der Hauptstadt.

## 0.7 · Zivile Hilfe mit November erproben

Für eine Hochwasserübung an der Mulde markieren wir ein Gebiet und vergleichen simulierte Messreihen mit datierten Übungsmeldungen. Die aktuellen [amtlichen Warnungen Sachsens](https://www.umwelt.sachsen.de/umwelt/infosysteme/hwims/portal/web/hochwasserwarnungen) bleiben separat erreichbar. Nutzer wählen selbst, welche öffentlichen Daten sie als GeoJSON an November übergeben.

**Abnahme.** Eine Übung löst keine echte Benachrichtigung aus. Der Export enthält Gebiet, Zeit, Quelle, Datenlücken und Übungskennzeichnung. Ein erneuter Import stellt denselben Ausschnitt wieder her.
