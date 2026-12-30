# Wetter · Wie warm war es an der Messstation?

Ein Klick am [Wetterpunkt](WEATHER.md) ruft eine Stationsmeldung zum Vergleich mit der Lufttemperatur des Modells ab. 38 der 40 Referenzorte haben eine Zuordnung. Für Antananarivo und Wellington fehlt derzeit eine geeignete Quelle in den verwendeten Diensten. Auch an den übrigen Orten kann eine aktuelle Meldung fehlen.

## Vergleich

- Messstation und gewählter Ortsmarker liegen höchstens 30 km auseinander. Der Marker bezeichnet den angefragten Ort. Die genaue Lage der Modellzelle kann davon abweichen.
- Beide Temperaturen dürfen höchstens 45 Minuten alt sein und zeitlich höchstens 45 Minuten auseinanderliegen. IRIS toleriert fünf Minuten Uhrabweichung in die Zukunft.
- Unter mehreren geeigneten Messungen zählt zuerst der kleinste Zeitabstand zum Modell, dann die kürzeste Entfernung zum Marker. Die Temperatur selbst spielt bei dieser Auswahl keine Rolle.
- Verglichen wird nur die Lufttemperatur. Eine Abweichung kann z. B. durch Höhenlage, Bebauung, Messzeit oder Rundung entstehen. Ein ähnlicher Wert lässt offen, welche Stationsmessungen bereits in das Modell eingeflossen sind.
- Fehlt ein passender Wert, bleibt der Vergleich offen. Für amtliche Auskünfte und den Flugbetrieb sind die zuständigen Dienste maßgeblich.

## Belege

**Eilenburg** · IRIS fragt über [Bright Sky](https://brightsky.dev/docs/) die SYNOP-Messungen des [Deutschen Wetterdienstes](https://www.dwd.de/copyright) in Grad Celsius ab. Die Anfrage bündelt die Stationen Eilenburg (01166), Klitzschen bei Torgau (02641), Leipzig-Holzhausen (02928) und Leipzig/Halle (02932). Die Quellkennung verknüpft jeden Einzelwert mit seiner tatsächlichen Station. So bleibt z. B. ein Wert aus Klitzschen als solcher erkennbar, wenn Eilenburg nur Niederschlag meldet. Der Dienst hält die Rohdaten nur für kurze Zeit vor. IRIS wählt Werte aus, ergänzt den verkürzten Ortsnamen und berechnet die Entfernung. [DWD-Nutzungshinweise](https://www.dwd.de/copyright) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

**37 weitere Orte** · Das [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/info/datasets.php) der Iowa State University sammelt Stationsmeldungen aus aller Welt. IRIS verknüpft jeden dieser Orte fest mit einer nahe gelegenen Station. Beim Abruf der [aktuellen Meldung](https://mesonet.agron.iastate.edu/json/current.py?help=) müssen Netzwerk, Stationskennung und UTC-Zeit zum METAR passen. IRIS liest die auf ganze Grad Celsius gerundete Temperatur aus dem [Meldungstext](https://aviationweather.gov/help/data/). Weicht das zugehörige Fahrenheit-Feld umgerechnet um mehr als 1 °C ab, entfällt der Wert. Beide Angaben gehören zu derselben Meldung. Der Quellenlink zeigt jeweils den letzten Stand und kann sich ändern.

[Stationszuordnung und Prüfcode](../docs/js/weather-check.js) · Koordinaten gerundet nach [NOAA Aviation Weather Center](https://aviationweather.gov/data/api/) und [IEM-Stationsverzeichnis](https://mesonet.agron.iastate.edu/geojson/network.py?help=). Für die gewählte Stadt sendet der Browser genau eine Anfrage mit festen Stationskennungen und bei Bright Sky dem Zeitfenster. Suchtext und Gerätestandort bleiben außen vor.

Tests mit `node --test tests/weather-check.test.mjs`.
