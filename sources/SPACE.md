# Weltraum und Sonnenstand

## Internationale Raumstation

[Where the ISS at?](https://wheretheiss.at/w/developer) liefert die [berechnete Position der ISS](https://api.wheretheiss.at/v1/satellites/25544). IRIS prüft Kennung 25544, Einheiten, Wertebereiche und Zeitstempel. Der Punkt zeigt die Bodenprojektion, die Karte der Station zeigt zusätzlich Bahnhöhe und Geschwindigkeit. IRIS fragt bei sichtbarem Tab etwa alle 15 Sekunden ab und verwirft Positionen älter als eine Minute. Zwischen zwei Angaben wird keine Flugbahn ergänzt. Der Dienst kann zeitweise ausfallen. Die Nutzung beschränkt sich auf die aktuelle Abfrage mit Quellenlink, ohne Archiv oder Weitervertrieb des Feeds.

## Polarlicht

Die [NOAA-Vorhersage](https://www.swpc.noaa.gov/products/aurora-30-minute-forecast) verwendet das OVATION-Modell. Das [Raster](https://services.swpc.noaa.gov/json/ovation_aurora_latest.json) enthält 360 Längen und 181 Breiten. Die Ortswerte sind Modellstärken. Grün steht für schwächere, Gelb bis Rot für stärkere Aktivität. Für den Farbverlauf interpoliert IRIS benachbarte Werte und passt die Deckkraft an. Unterhalb von zwölf Modelleinheiten wird die Deckkraft zusätzlich mit Wert geteilt durch zwölf gewichtet. So bleiben sehr schwache Signale dezent. Fehlende Zellen bleiben transparent. Weniger als 99 Prozent gültige Zellen führen zur Ablehnung der Antwort.

IRIS fragt alle fünf Minuten ab. Die Anzeige nennt den Prognosezeitpunkt in UTC. Eingangsbeobachtungen älter als zwei Stunden und Prognosen mehr als 30 Minuten nach ihrem Bezugszeitpunkt werden ausgeblendet. Der übliche Vorlauf ist laut NOAA 30 bis 90 Minuten, bei Ersatzdaten kann er entfallen. Helligkeit vor Ort, Bewölkung und Blickrichtung beeinflussen die tatsächliche Sichtbarkeit. Der Farbwert ist keine persönliche Sichtungswahrscheinlichkeit.

## Tag und Nacht

Das Sonnensymbol schaltet eine lokal berechnete Beleuchtung ein. Die [Näherung von NOAA GML](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) liefert aus der UTC-Uhrzeit Sonnendeklination und Zeitgleichung. Die Tag-Nacht-Grenze liegt dort, wo die Sonnenrichtung senkrecht zur Oberflächennormalen der Kugel steht. Der goldene Übergang ist stilisiert. Die Zeit bezieht sich auf die Uhr des Geräts und kann vom Prognosezeitpunkt der Polarlichter abweichen.

[Quellcode](../docs/js/space.js) · [Tests](../tests/space.test.mjs)
