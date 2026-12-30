# Vera Weltnews · Quellen und Ortsbezug

[Quellenregister und Ortsnamen](feeds.json) · [Sammler](../tools/news.py) · [Prüflauf](../.github/workflows/weltnews.yml) · [Quellenvergleich](../docs/js/review.js)

## Welche Meldungen erscheinen?

IRIS liest eine redaktionell erweiterbare Auswahl öffentlicher Feeds. In Sachsen gehören dazu die Stadtverwaltungen von Eilenburg, Delitzsch, Leipzig und Dresden sowie etwa die LVZ, die Leipziger Zeitung und mehrere MDR-Regionalausgaben. Überregionale und internationale Medien ergänzen die Ortsmeldungen. Die Abdeckung variiert je nach Ort, Sprache und Datenzugang. Eine leere Ansicht bedeutet lediglich, dass der Index dort gerade keine passenden Meldungen enthält.

Der [Datenzweig](https://github.com/AlexanderR1991/IRIS/tree/weltnews) enthält den letzten erfolgreichen Abruf. Der Workflow ist zweimal pro Stunde eingeplant. Verzögerungen und Ausfälle sind möglich. Der Zeitstempel im Index bezeichnet den Beginn der Abfrage, das Datum der einzelnen Meldung die Zeitangabe des jeweiligen Feeds. Pro Feed erscheinen bis zu 24 Links der letzten sieben Tage, bei kommunalen Meldungen bis zu 30 Tage. Der Abruf beschränkt sich auf die vom Anbieter gelieferten Einträge.

Der Index enthält Titel, Links, Veröffentlichungszeit, Quelle und Ortsbezug. Er speichert keine Volltexte, Beschreibungen, Bilder oder Videos. Einige verlinkte Originale können ein Abonnement erfordern. Rechte an fremden Inhalten verbleiben bei den jeweiligen Anbietern. Die MIT-Lizenz dieses Projekts gilt für den Code. Beachte bei weiterer Verwendung die Konditionen der einzelnen Feeds.

## Was bedeutet ein Ort?

| Kennung | Zuordnung |
| --- | --- |
| `place` | Im Titel steht ein bekannter Ortsname oder eine hinterlegte Variante, etwa „Leipziger“. Der Bezugspunkt ist die Stadtmitte. |
| `region` | Der Titel nennt eine Region oder der Feed hat ein regionales Verbreitungsgebiet. Auch eine Stadtredaktion ohne eindeutigen Ortsnamen im Titel gehört hierher. |
| `country` | Das Land steht im Titel oder ist das Bezugsland des Feeds. |
| `world` | Weltweiter Feed ohne eindeutige Zuordnung. Beide Koordinaten bleiben leer. |

Der Sammler sucht zunächst nach Städten, dann nach Regionen und schließlich nach Ländern. Bei mehreren Treffern derselben Stufe verwendet er den allgemeineren Feed-Bezug. „Zug zwischen Leipzig und Dresden“ erhält in einem Sachsen-Feed nur den Bezug Sachsen. Die gerundeten Koordinaten dienen der Orientierung. Ein Vereinsname, eine Person oder ein Straßenname kann ebenfalls einen Ortsnamen enthalten. Der Ort im Titel belegt weder eine Adresse noch einen Ereignisort. Ortsnamen außerhalb des Registers werden übersehen.

## Wie prüft Vera?

Beim Öffnen einer Meldung ergänzt IRIS den Index um erreichbare [Direktfeeds](../docs/js/news.js). Die Zugriffe verwenden feste Feed-Adressen. Die Suchbegriffe und der aktuelle Kartenausschnitt bleiben bei der Auswertung im Browser. Der Sammler ruft keine Artikel-Links ab. Der Quervergleich arbeitet auf Titeln und Zeitangaben. Gleichlautende Meldungen, gemeinsame Agenturtexte und gemeinsame Eigentümer können den Eindruck mehrerer Bestätigungen erwecken. Die Kennung `group` fasst bekannte redaktionelle oder wirtschaftliche Verbindungen vorsorglich zusammen. Das Register kann Lücken enthalten. Unterschiedliche Kennungen belegen keine Unabhängigkeit.

Vergleiche bei Abweichungen Zeitstände, dieselben Messgrößen, Originalberichte und Primärquellen. Die Hinweise im Vergleich geben Anhaltspunkte für diese Prüfung. Das Ausbleiben weiterer Treffer widerlegt eine Meldung nicht. Übereinstimmende Titel beweisen sie ebenfalls nicht.

## Erweitern und testen

1. Prüfe das öffentliche RSS-, RDF- oder Atom-Angebot, seine Nutzungsbedingungen und die Herkunft der Meldungen. Trage in [feeds.json](feeds.json) eine stabile Kennung, Anzeigenamen, Quellengruppe, Sprache, Bezugsgebiet und die direkte HTTPS-Adresse ein. Verwende für weltweite Feeds `Welt`. Falls Artikel und Feed verschiedene Hosts verwenden, trage die zulässige Anbieterdomain in `domain` oder mehrere in `domains` ein.
2. Ergänze eindeutige Ortsnamen in `places` als Liste aus Stufe, Breite, Länge und optionalen Namensvarianten. Meide mehrdeutige Einzelwörter. Prüfe einen Treffer und einen Gegenfall.
3. Starte die Offline-Tests und anschließend bei Bedarf den echten Abruf aus dem Projektverzeichnis mit Python 3.11 oder neuer.

```sh
python3 tests/news_python.py
python3 tools/news.py --output /tmp/iris-news.json
```

Der Sammler begrenzt Antwortgrößen und akzeptiert nur HTTPS-Abrufe ohne Wechsel zu einem anderen Host. Er verwirft Einträge ohne belastbare Datumsangabe, fremde Linkziele, identische URLs und identische Titel derselben Gruppe. Bei Feeds bedeutet `ok` mindestens ein passender Eintrag vor der übergreifenden Dublettenprüfung, `empty` keine passenden Einträge und `error` einen Abruf- oder Lesefehler. Die Zahl `count` zählt die verbliebenen Links. Wenn weniger als ein Drittel der Feeds gültige Links liefert, schlägt der Lauf fehl. Die letzte Ausgabe bleibt erhalten. Der Browser verwirft Indizes, die älter als 24 Stunden sind.

## Kartenfilter und Vergleich

Der Filter nimmt auf dem Globus Punkte der sichtbaren Halbkugel im Bildausschnitt. In der Straßenansicht ergänzt er Punkte im 50-km-Umkreis der Mitte und blendet nationale Sammelpunkte aus. Ein expliziter Ortsbezug steht vor dem weiteren regionalen Umfeld. In einem Zeitblock von 30 Minuten wechseln sich Mediengruppen ab. Ein Quellengebiet trägt `basis: coverage`, ein eindeutiger Namensbezug `basis: mention`. Die UI zeigt Zeiten in der lokalen Zeitzone des Browsers.

Der geöffnete Feed fragt den [veröffentlichten Index](https://raw.githubusercontent.com/AlexanderR1991/IRIS/weltnews/news.json) bei sichtbarem Tab etwa alle zehn Minuten ab. Die [Direktfeeds](../docs/js/news.js) der Quellenprobe werden erst beim Lesen im Browser geladen und drei Minuten lang wiederverwendet. Sie werden ohne Suchtext oder Kartenposition angefragt. Verbindungsdaten wie die IP-Adresse sind für den jeweiligen Anbieter sichtbar. Die Aufrufe prüfen Erreichbarkeit und Datumsangaben. Ob ein ähnlicher Titel vorhanden ist, prüft [Vera](VERA.md) getrennt.
