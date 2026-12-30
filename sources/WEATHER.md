# Wetter · 40 Orte

[Open-Meteo](https://open-meteo.com/) liefert Modellwerte für 40 feste Orte von Eilenburg bis McMurdo. IRIS sendet deren Koordinaten in einer gemeinsamen Anfrage an die [Forecast API](https://open-meteo.com/en/docs). Browserstandort und Suchtext gehen nicht in die Abfrage ein.

## Was ein Punkt bedeutet

- Der Punkt steht für die angefragte Stadt oder Station. Die berechneten Wetterwerte stammen aus einer benachbarten Modellzelle. IRIS verwirft Zellen, deren Breite oder Länge mehr als 0,5° vom angefragten Ort abweicht.
- Die Zeit in UTC bezeichnet die Gültigkeit des Modellwerts. Open-Meteo liefert aktuelle Bedingungen im 15-Minuten-Raster. IRIS akzeptiert bei der Abfrage höchstens 45 Minuten alte Werte und toleriert fünf Minuten Uhrabweichung in die Zukunft.
- Angezeigt wird die Lufttemperatur in 2 m Höhe. Je nach Verfügbarkeit kommen Windgeschwindigkeit in 10 m Höhe, relative Luftfeuchte in 2 m Höhe und die Niederschlagssumme über das angegebene zurückliegende Intervall hinzu. Fehlende Werte bleiben leer. Eine Null ist ein gültiger Wert.
- Die Auswahl ist räumlich lückenhaft. Lokal gemessene Stationswerte können abweichen. Die Ebene dient der Orientierung.

## Weiterverwendung

Wetterdaten von [Open-Meteo](https://open-meteo.com/en/licence) unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). IRIS trifft die Ortsauswahl, prüft Zeit und Einheiten und formatiert die Angaben für die Karte. Quell- und Lizenzhinweise bei Weitergabe beibehalten.

Der verwendete [kostenlose API-Zugang](https://open-meteo.com/en/terms) ist für nichtkommerzielle Nutzung vorgesehen. Ein Sammelabruf für 40 Orte zählt laut Antwortheader als 40 Abrufeinheiten. Beim Ausbau die [Kontingente](https://open-meteo.com/en/pricing) beachten. Bei gewerblicher Nutzung vorab einen passenden Zugang einrichten.
