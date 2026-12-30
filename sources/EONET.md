# NASA EONET · Offene Ereignismeldungen

Der [Earth Observatory Natural Event Tracker](https://eonet.gsfc.nasa.gov/) der NASA sammelt Meldungen verschiedener Anbieter. IRIS fragt die [vier Kategorien gemeinsam](https://eonet.gsfc.nasa.gov/api/v3/events?category=wildfires,volcanoes,severeStorms,seaLakeIce&status=open&days=42) ab. Die [API v3](https://eonet.gsfc.nasa.gov/docs/v3) verknüpft jede Ortsangabe mit einem Zeitpunkt. Der [Adapter](../docs/js/eonet.js) zeigt pro offener Ereignis-ID den jüngsten datierten Punkt bis zum Zeitpunkt des Abrufs. Aus Flächen leitet er keinen Mittelpunkt ab.

| Ebene | Höchstalter des Punktes | Was die Angabe bedeutet |
| --- | ---: | --- |
| Feuermeldungen | 14 Tage | Auch kontrollierte Feuer sind möglich. Eine gemeldete Fläche in Hektar beschreibt keinen Umriss. |
| Schwere Stürme | 14 Tage | Letzte gemeldete Position und, soweit vorhanden, Windgeschwindigkeit. Keine Vorhersage. |
| Eisberge | 21 Tage | Letzter erfasster Ort. Die Quelle meldet Bewegungen teilweise erst nach 50 km. |
| Vulkane | 42 Tage | Eine Meldung kann laut NASA noch sechs bis sieben Wochen nach der letzten Aktivität offen bleiben. |

Die Zeitfenster sind Auswahlgrenzen von IRIS. Der Zeitstempel bezeichnet die Ortsmeldung und kann bei unbekannter Uhrzeit auf 00:00 UTC gesetzt sein. Der neueste Punkt im Gesamtbestand ist keine Abrufzeit. Bei vorhandenen [Größenangaben](https://eonet.gsfc.nasa.gov/api/v3/magnitudes) rechnet IRIS Acres in Hektar, Quadrat-Seemeilen in Quadratkilometer und Knoten zusätzlich in km/h um. Die Werte sind gerundet.

[Auswahlkriterien der NASA](https://eonet.gsfc.nasa.gov/event-curation) · [Geltungsbereich](https://eonet.gsfc.nasa.gov/what-is-eonet#disclaimer). Die Meldungen können zeitlich und räumlich ungenau sein. Ein offener Eintrag ist keine Bestätigung gegenwärtiger Aktivität. Eine leere Ebene bedeutet lediglich, dass kein passender Punkt vorliegt.

IRIS verwendet die öffentlichen Metadaten zur Visualisierung. Jeder Marker nennt NASA EONET und verfügbare Kürzel der [Ursprungsquellen](https://eonet.gsfc.nasa.gov/api/v3/sources). Der Link führt zum NASA-Datensatz mit den dort erfassten Belegen. Externe Bilder und Berichte bleiben bei den jeweiligen Anbietern. Die MIT-Lizenz des IRIS-Codes erstreckt sich nicht auf diese Inhalte.

IRIS verlinkt in der Detailansicht die von EONET für das Ereignis genannten HTTPS-Quellen, sofern Kennung und Anbieter-Host zum hinterlegten Verzeichnis passen. Ein Quellverweis bezeichnet die Herkunft des Eintrags. Die NASA-Meldung und ihre Vorlage zählen nicht als unabhängige Beobachtungen.
