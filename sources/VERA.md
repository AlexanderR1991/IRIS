# Vera Weltnews · Was bleibt ohne die erste Quelle?

In [Vera Weltnews 01](https://github.com/AlexanderR1991/Vera/blob/main/src/components/WorldNewsPeace.astro) stehen eine Meldung, eine Rede und ein Regierungsdokument nebeneinander. Was davon belegt eine Einigung? Veras [Quellenprobe](https://github.com/AlexanderR1991/Vera/blob/main/docs/quellenprobe.md) fragt zusätzlich, welcher Beleg übrig bleibt, wenn man einen gemeinsamen Ursprung wegnimmt.

IRIS stellt diese Fragen an die **Überschriften** im [Feedbestand](NEWS.md). Das Verfahren läuft im Browser und kennt weder die Artikeltexte noch die Recherchewege der Redaktionen. Es macht mögliche Parallelen, Wiederholungen und Unterschiede sichtbar. Eine Bestätigung der Meldung braucht die Originalbelege.

## Was passiert beim Öffnen einer Meldung?

1. Vera prüft Titel anderer Feeds im gesamten geladenen Bestand, auch außerhalb der Kartenansicht. Die Veröffentlichungszeiten dürfen höchstens 48 Stunden auseinanderliegen. Die Zahl der geprüften Feeds enthält nur solche mit Titeln in diesem Fenster. Ein identischer Artikellink zählt als derselbe Text.
2. [Der Vergleich](../docs/js/review.js) bereinigt Schreibweisen, lässt häufige Füllwörter aus und gleicht einige deutsche und englische Begriffe ab. Zwei Titel brauchen mindestens zwei gemeinsame Begriffe. Ein gemeinsamer Ortsname allein reicht nie. Verschiedene Städte oder explizit genannte verschiedene Orte derselben Gebietsstufe schließen einen Treffer aus. Der Sørensen-Dice-Koeffizient der Begriffsmengen muss bei zwei Treffern mindestens 0,55 betragen, mit explizitem Ortsbezug 0,38. Ab drei gemeinsamen Begriffen genügen 0,28. Diese heuristischen Schwellen sortieren Lesetipps.
3. Pro Feed erscheint höchstens ein Treffer, insgesamt bis zu fünf. Mögliche Unterschiede erhalten Vorrang. Bei der Auswahl zählen außerdem abweichender Wortlaut, institutionelle Herkunft und Ähnlichkeit zum Thema. Für die Auslassprobe verbindet Vera die Kandidaten, die dieselbe Mediengruppe, dieselbe ausdrücklich genannte Agentur oder einen sehr ähnlichen Wortlaut teilen. Auch eine Verbindung über einen dritten Titel zählt. Pro Zusammenhang bleibt höchstens ein Vergleich übrig. Die Gruppe des Ausgangstitels entfällt vollständig. Als sehr ähnlich gelten identische Wortfolgen oder mindestens drei gemeinsame benachbarte Wortpaare mit einem Dice-Wert ab 0,72.
4. Eine einseitige Verneinung oder verschiedene ganze Zahlen zu derselben Kategorie führen zu einer Rückfrage. Erkannt werden ausgewählte Begriffe für Verletzte, Tote und Prozentangaben. Ob beide Titel dasselbe Ereignis und denselben Stand meinen, muss am Original geprüft werden.

Beispiel mit erfundenen Zahlen · Zwei Portale übernehmen dieselbe Nachricht über drei Verletzte. Eine Redaktion nennt später fünf. Die zweite Zahl könnte auf einem neueren Stand beruhen. Wer hat wann selbst nachgezählt? Zwei Portale können eine einzige Beobachtung wiedergeben.

## Was steht in welchen Titeln?

Der [Filter „Mit Vergleich“](https://alexanderr1991.github.io/IRIS/?vergleich=1) verwendet den geladenen Index. Beim Lesen können Direktfeeds Treffer hinzufügen oder einen gemeinsamen Ursprung sichtbar machen. Die Zuordnung kann sich deshalb ändern.

| Anzeige | Was sich aus den Titeln ablesen lässt |
| --- | --- |
| Offen | Kein passender weiterer Titel gefunden |
| Mögliche Übernahme | Alle verglichenen Titel haben erkennbare Verbindungen |
| Vergleich | Nach dem Zusammenfassen bleibt mindestens ein weiterer Titel |
| Abweichung | Unterschiedliche konkrete Zahlen oder eine einseitige Verneinung geben Anlass zur Rückfrage |

Aufklappen zeigt die im Ausgangstitel erkannten Ortsbezüge, Zahlen und Begriffe. Die Ziffern springen zu den verglichenen Titeln. Bei einer anderen Zahl zeigt der orange Verweis den Wert und daneben in Klammern die Titelnummer. „Offen“ in einer Zeile bedeutet, dass diese Angabe in den verbleibenden Titeln nicht wiedergefunden wurde. Ortsbezüge aus Redaktionsgebieten zählen nie als Nennung. Für Zahlen bleiben etwa Bereiche, Schätzungen und Mindestangaben ausgenommen. Begriffe mit denselben Verweisen stehen zusammen. Der Abgleich erfasst nur einen Teil der Sprache. Auch wenn sich alle Wörter wiederholen, können sie in völlig anderen Zusammenhängen stehen.

## Grenzen

Die Auslassprobe bezieht sich auf einen Kandidaten je weiterem Feed. Bis zu fünf Ergebnisse sind sichtbar. Sie ersetzt keine [Rekonstruktion der tatsächlichen Quellenabhängigkeiten](https://github.com/AlexanderR1991/Vera/blob/main/docs/quellenfall.md). Verschiedene Medien können dieselbe Agentur zitieren. Ähnliche Schlagzeilen können unabhängig entstanden sein. Übersetzungen, andere Schreibweisen und Ereignisse mit ähnlichen Namen können fehlende oder falsche Treffer verursachen. Vollständigkeit und Unabhängigkeit bleiben offen. Es gibt keinen Wahrheitswert und keinen externen KI-Aufruf.

Prüfen mit `node --test tests/review.test.mjs tests/comparison.test.mjs`.
