# Wasserstände · PEGELONLINE

Die [Wasserstraßen- und Schifffahrtsverwaltung des Bundes](https://pegelonline.wsv.de/webservice/ueberblick) (WSV) veröffentlicht ungeprüfte Rohdaten unter [DL-DE-Zero-2.0](https://www.govdata.de/dl-de/zero-2-0). Bei aktivierter Ebene genügt pro Aktualisierung [eine Sammelabfrage](https://pegelonline.wsv.de/webservices/rest-api/v2/stations.json?timeseries=W&includeTimeseries=true&includeCurrentMeasurement=true) ohne Schlüssel. Der Dienst erlaubt den Abruf von anderen Web-Domains über CORS.

## Was bedeutet die Zahl?

Der [Pegel Dresden](https://pegelonline.wsv.de/gast/stammdaten?pegelnr=501060) misst die Elbe relativ zu seinem eigenen Pegelnullpunkt. Für die Wassertiefe über dem Flussbett bräuchte man zusätzlich die örtliche Sohlenhöhe. Gleiche Zentimeterwerte an zwei Pegeln können daher verschiedene Situationen beschreiben. IRIS gibt keine Hochwasserwarnungen ab.

## Auswahl und Aktualität

Der [Adapter](../docs/js/water.js) liest aus der [REST-API](https://pegelonline.wsv.de/webservice/dokuRestapi) nur Messreihen mit Kennung `W` und Einheit `cm`. Die Meldung muss Koordinaten, Messstellennummer, Wert und Messzeit mit Zeitzone enthalten. Bei doppelten Einträgen gilt die jüngste gültige Ablesung der Station.

- Beim Abruf akzeptiert IRIS höchstens zwei Stunden alte Messungen und toleriert fünf Minuten Uhrabweichung in die Zukunft. Der gemeinsame Datenstand bezeichnet die jüngste angezeigte Messung. Jeder Pegel hat seine eigene Messzeit.
- Bei Störungsvermerk, `commented` oder `out-dated` entfällt der Punkt. `unknown` bezeichnet einen fehlenden Vergleichswert, etwa für einen Schifffahrtsgrenzwert. Der Messwert selbst kann vorliegen.
- Eine fehlende Station erlaubt keine Aussage zum Wasserstand. Das Netz erfasst vor allem Bundeswasserstraßen. Für die Mulde in Sachsen ist das [Landeshochwasserzentrum](https://www.umwelt.sachsen.de/umwelt/infosysteme/hwims/portal/web/wasserstand-pegel-560021) zuständig. Dessen [Messwertdownload](https://www.umwelt.sachsen.de/umwelt/infosysteme/hwims/portal/web/download-von-messwerten) erfordert ein Konto.

[Tests mit gültigen, fehlenden, gestörten und veralteten Messungen](../tests/water.test.mjs)

## Verlauf der letzten 24 Stunden

Die Schaltfläche in einer Pegelkarte sendet die ausgewählte öffentliche Stationsnummer an PEGELONLINE und lädt die [Messreihe](https://pegelonline.wsv.de/webservices/rest-api/v2/stations/501060/W/measurements.json?start=P1D) einmalig. Die waagerechte Achse umfasst 24 Stunden bis zum Abruf, die senkrechte Achse die Spanne der vorhandenen Messwerte in cm. Die Spanne wird pro Station skaliert. Ein Punkt entspricht einer Messung, die Linie verbindet Nachbarn. Bei mehr als dem 1,5-Fachen des mittleren Abstands (Median) oder einer Pause über 90 Minuten bleibt eine Lücke. IRIS ergänzt keine fehlenden Beobachtungen. Die Kurve kann bereits einen neueren Wert als der vorherige Sammelabruf enthalten.

Beim Laden des Verlaufs sucht IRIS genau den Zeitstempel des geöffneten Messwerts. Die Reihe kann denselben, einen korrigierten oder noch keinen Wert dazu enthalten. Es handelt sich um eine Prüfung innerhalb derselben WSV-Datenquelle.
