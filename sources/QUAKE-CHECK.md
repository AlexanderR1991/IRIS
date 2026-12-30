# Erdbeben · Zwei Kataloge, ein Ereignis?

Der Vergleich beginnt bei einem Punkt aus dem [Tageskatalog des USGS](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson). Auf Wunsch lädt IRIS eine zweite Liste vom [EMSC-CSEM SeismicPortal](https://www.seismicportal.eu/). Der zweite Katalog kann dieselben Messstationen oder dieselbe Auswertung verwenden. Das Kürzel `auth` nennt den beim EMSC eingetragenen Urheber der Lösung. Auch verschiedene Kürzel garantieren keine unabhängigen Messungen.

## Wie IRIS sucht

1. IRIS liest die [jüngsten 500 Einträge ab Magnitude 1,5](https://www.seismicportal.eu/fdsnws/event/1/query?format=json&minmagnitude=1.5&limit=500). Der niedrigere Grenzwert lässt Spielraum für Unterschiede zum USGS. Der [Vergleich](../docs/js/quake-check.js) verwendet die Ereigniszeit in UTC, die Epizentren, die Tiefe in Kilometern und die Magnitude. Er berücksichtigt Einträge mit Ereignistyp `ke` und zählt jede EMSC-ID einmal.
2. IRIS sucht innerhalb von 45 Sekunden vor und nach der USGS-Ereigniszeit und höchstens 60 km vom Epizentrum entfernt. Die Entfernung folgt der Erdoberfläche auf einer Kugel mit 6.371 km Radius. Höchstens drei Kandidaten erscheinen, sortiert nach Zeitdifferenz und dann nach Entfernung.
3. Ein **enger Treffer** braucht genau einen Kandidaten in diesem Fenster. Die Abweichungen dürfen höchstens 15 Sekunden, 30 km an der Oberfläche, 40 km in der Tiefe und 0,6 Magnitudeneinheiten betragen. Bei mehreren Kandidaten oder größerer Abweichung bleibt die **Zuordnung offen**. Die Grenzwerte sind Arbeitshilfen von IRIS. Sie sind keine seismologischen Fehlergrenzen. Die Magnitudenskalen können sich unterscheiden.

**Kein Treffer** bedeutet, dass in dieser begrenzten Liste kein passender Eintrag vorlag. Der Katalog kann Meldungen später aufnehmen, revidieren oder bei vielen Ereignissen weniger als einen Tag abdecken. Ein Abruffehler wird getrennt behandelt. IRIS dient der Erkundung. Für Warnungen sind die zuständigen Behörden maßgeblich.

## Abruf und Rechte

Für alle Punkte verwendet IRIS dieselbe Anfrage ohne Koordinaten, Suchtext, Anmeldedaten oder Referrer. Beim Abruf erhält der Anbieter technisch bedingt die IP-Adresse. Der Browser verwendet die Liste für drei Minuten im Arbeitsspeicher. Ein nicht leerer Stand ohne gültiges Erdbeben aus den letzten sechs Stunden gilt als unbrauchbar.

Quelle der Vergleichsdaten ist [EMSC-CSEM SeismicPortal · FDSN Earthquake Parameters](https://www.seismicportal.eu/fdsn-wsevent.html), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Nutzungsbedingungen](https://www.seismicportal.eu/terms.html). IRIS trifft die Auswahl, berechnet die Abstände und ordnet die Treffer ein.

Tests mit `node --test tests/quake-check.test.mjs`.

## Von einer Nachricht zum Messwert

Bei einer Erdbebenmeldung des [Global Disaster Alert and Coordination System, GDACS](https://www.gdacs.org/) liest der Sammler Ereigniszeit, Koordinaten, Magnitude und Tiefe getrennt vom Veröffentlichungsdatum. Nur mit vollständigen plausiblen Angaben erscheint „Mit USGS vergleichen“. Die [USGS-Wochenliste ab Magnitude 4,5](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson) verwendet dieselben räumlichen und zeitlichen Vergleichsgrenzen. Eine gemeinsame Datenbasis ist möglich. Der Abgleich sagt nichts über Auswirkungen oder Schäden aus.
