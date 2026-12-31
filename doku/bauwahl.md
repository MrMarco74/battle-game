# Bauwahl des Computergegners in der Kampagne

Sieht der Computergegner eine Masse Panzer, baut er zuerst eigene Panzer und dann je drei Panzer einen Flieger (`panzermasse` in `regeln/bot.js`). In freien Partien gilt das auf jeder Stufe. In Missionen gilt es nur auf Schwer (`missionsbau`), und sechs Karten sind davon ausgenommen. Er zählt nur, was er wahrnimmt oder zuletzt gesehen hat.

- **Leicht und Mittel** spielen in allen 42 Missionen wie vorher. Geprüft mit 168 Partien, je Mission und Stufe zwei: Alle Pläne sind Zug für Zug gleich.
- **Seekarten** sind auf jeder Stufe ausgenommen. Die Regel greift vor der Wahl von Booten und Schiffen. Auf einer Insel stünden die zusätzlichen Panzer nutzlos herum. Freie Seekarten sind aus demselben Grund ausgenommen.
- In Missionen ohne Fabrik der Maschinen ändert sich nichts.

## Sechs Missionen mit alter Bauwahl

b2, m8, o1, o2, p3 und p4 tragen in `daten/missionen/` das Kennzeichen `"bauwahl": "alt"`. Dort baut der Computergegner auch auf Schwer wie früher, weil die Menschen mit der neuen Bauwahl in der Messung unter 10 % gewannen. m10 behält die neue Bauwahl (4 auf 3 von 24). c2, p1 und p5 lagen schon vorher unter 10 % und bleiben ohne Kennzeichen.

Das Kennzeichen steht im Spielstand (`z.bauwahl`). Eine auf Schwer begonnene Mission aus einer älteren Fassung bekommt es beim Fortsetzen aus ihrer Karte (`trageNach` in `regeln/kampagne.js`). In freien Partien, auf Leicht und auf Mittel hat es keine Wirkung.

## Messung auf Schwer

Der Computer spielt beide Seiten: die Menschen auf Mittel, die Maschinen auf Schwer, gleiche Startwerte vorher und nachher. Veteranen und Forschung aus der Kampagne fehlen dabei. Die Zahlen sind Siege der Menschen. Bei 12 oder 24 Partien schwanken sie stark. Sie zeigen, wo es enger wird, aber nicht, wie oft ein Mensch gewinnt.

| Mission | alte Bauwahl | neue Bauwahl | gilt jetzt |
|---|---|---|---|
| a3 | 9 von 24 | 5 von 24 | neu, 21 % |
| b1 | 6 von 12 | 4 von 12 | neu, 33 % |
| b2 | 5 von 24 | 2 von 24 | alt, 21 % |
| b3 | 6 von 24 | 6 von 24 | neu, 25 % |
| c1 | 5 von 12 | 3 von 12 | neu, 25 % |
| c2 | 2 von 24 | 1 von 24 | neu, 4 % |
| c3 | 6 von 12 | 7 von 12 | neu, 58 % |
| d1 | 7 von 24 | 7 von 24 | neu, 29 % |
| m10 | 4 von 24 | 3 von 24 | neu, 12 % |
| m2 | 5 von 12 | 4 von 12 | neu, 33 % |
| m3 | 6 von 12 | 4 von 12 | neu, 33 % |
| m4 | 11 von 12 | 4 von 12 | neu, 33 % |
| m5 | 4 von 12 | 3 von 12 | neu, 25 % |
| m7 | 12 von 12 | 12 von 12 | neu, 100 % |
| m8 | 8 von 24 | 1 von 24 | alt, 33 % |
| m9 | 7 von 12 | 7 von 12 | neu, 58 % |
| n3 | 6 von 12 | 6 von 12 | neu, 50 % |
| n4 | 16 von 24 | 12 von 24 | neu, 50 % |
| o1 | 8 von 24 | 2 von 24 | alt, 33 % |
| o2 | 5 von 24 | 1 von 24 | alt, 21 % |
| o4 | 11 von 12 | 11 von 12 | neu, 92 % |
| p1 | 0 von 24 | 0 von 24 | neu, 0 % |
| p2 | 7 von 24 | 10 von 24 | neu, 42 % |
| p3 | 4 von 24 | 1 von 24 | alt, 17 % |
| p4 | 6 von 24 | 2 von 24 | alt, 25 % |
| p5 | 2 von 24 | 1 von 24 | neu, 4 % |

Zusammen: alte Bauwahl 168 von 492 (34 %), neue Bauwahl überall 119 von 492 (24 %), mit den sechs Ausnahmen 146 von 492 (30 %). Die sechs Karten sind mit dem Kennzeichen nachgemessen: Alle 144 Partien enden wie mit der alten Bauwahl, mit gleichem Sieger, Grund und gleicher Rundenzahl. Die übrigen 16 Missionen verlaufen auch auf Schwer gleich (je 6 Partien verglichen).
