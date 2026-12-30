# Der Meeres-Akt, Etappe 1

Vier neue Einheiten je Seite, spielbar auf der Probekarte „Inselmeer“. Pflanzen bekommen keine. In der Kampagne und auf
den anderen Karten gibt es sie nicht: Schiffe brauchen einen Hafen, Flugzeuge eine Karte mit tiefem Meer. Wer an Werten dreht, prüft `tests/meer.test.js`, `tests/see.test.js` und das Turnier unten.

## Werte

| Menschen | Maschinen | Boden | Luft | See | Panzerung | Bewegung | Sicht | Reichweite | Kosten |
|---|---|---|---|---|---|---|---|---|---|
| Kanonenboot | Schwimmdrohne | 40 | 20 | 45 | 10 | 6 | 4 | 1–2 | 350 |
| U-Boot | Tauchdrohne | 0 | 0 | 75 | 5 | 4 | 3 | 1–2 | 550 |
| Abfangjäger | Abfangdrohne | 15 | 65 | 10 | 5 | 8 | 5 | 1–2 | 520 |
| Bomber | Bombendrohne | 80 | 0 | 70 | 10 | 6 | 4 | 1–2 | 650 |

Beide Seiten haben gleiche Werte, nur Name und Aussehen unterscheiden sich.

- **Kanonenboot:** Billig und schnell. Beschießt Ufer, wo kein Panzer hinkommt, verliert aber gegen Zerstörer.
- **U-Boot:** Zwei Treffer versenken einen Träger. Gegen Land und Flieger wehrlos, langsam und dünnwandig.
- **Abfangjäger:** Schlägt jeden Flieger, richtet sonst fast nichts aus. Er lohnt nur, wenn der Gegner fliegt.
- **Bomber:** Trifft Schiffe und Bodentruppen hart, kann sich gegen Flieger nicht wehren und ist die teuerste der vier.
- Ein Flugzeug gab es im Bestand nicht. Hubschrauber und Kampfdrohne bleiben, wie sie sind. Der Schlüssel `jaeger` gehört schon dem
  Jagdläufer am Boden, darum heißt der neue `abfangjaeger`.
- Flugzeuge baut die Fabrik, und nur auf Karten mit tiefem Meer (`meer`). Träger nehmen sie auf, die Treibstoffregel gilt wie für alle Flieger.

## Tauchfahrt

- Der Gegner sieht ein getauchtes Boot nur direkt neben einer eigenen Einheit, neben seinem Hafen oder bis zu drei Felder um einen Zerstörer
  oder Jagdkreuzer (`ortet: 3`). Das gilt mit und ohne Nebel.
- Wer schießt, auch aus der Lauer, ist entdeckt, bis der Gegner einmal angreifen konnte. Wegfahren hilft nicht.
- Zerstörer und Jagdkreuzer treffen voll, alle anderen halb (`TIEFE` in `regeln/regeln.js`).
- Wer in ein unbemerktes Boot fährt, hält davor an. Die Planung verrät vorher nichts.
- Ein verborgenes Boot zählt als Einheit: Die Seite gilt nicht als vernichtet.

Vorlage war das Mündungsfeuer im Nebel (`blitz`), dieselbe Regel gilt jetzt für Taucher.

## Computergegner

Er plant auf `R.sicht`, kennt also weder Einheiten im Nebel noch unbemerkte U-Boote. Zwei Tests vergleichen seine Pläne mit und ohne ein solches Boot.
Er hält eigene U-Boote möglichst aus der Ortung, begleitet Träger mit Zerstörern, baut Jäger nur gegen Flieger und Bomber nur gegen lohnende Ziele.

## Messung

`node werkzeuge/seeturnier.mjs <von> <bis> <stufeA> <stufeB>`, mit `NEBEL=1` im Nebel. Stufe Mittel gegen Mittel, 400 Partien ohne Nebel:
Menschen 188, Maschinen 212 Siege, im Mittel 20,7 Runden. Mit Nebel (100 Partien): 46 zu 54, im Mittel 22,1 Runden.

| Einheit | gebaut je Partie | Schaden je Stück im Verhältnis zu den Kosten | Abschüsse je Partie | Verluste je Partie |
|---|---|---|---|---|
| U-Boot / Tauchdrohne | 0,99 / 1,02 | 1,23 / 0,90 | 1,77 / 1,33 | 0,56 / 0,77 |
| Bomber / Bombendrohne | 0,60 / 0,88 | 0,85 / 0,67 | 1,26 / 1,66 | 0,23 / 0,29 |
| Kanonenboot / Schwimmdrohne | 1,23 / 1,00 | 0,87 / 0,64 | 0,61 / 0,49 | 0,66 / 0,78 |
| Abfangjäger / Abfangdrohne | 1,16 / 0,97 | 0,56 / 0,47 | 0,41 / 0,38 | 0,35 / 0,40 |
| zum Vergleich Zerstörer / Jagdkreuzer | 1,97 / 2,02 | 1,46 / 1,25 | 2,02 / 1,94 | 0,09 / 0,15 |

Dazu je Partie 2,9 Landungen auf Trägern, 2,1 Starts und 22,6 angelandete Truppen, kein Flieger ging ohne Treibstoff verloren.

Schwächen: Zerstörer gehen kaum je verloren und bleiben das beste Schiff. Der Abfangjäger bringt am wenigsten Schaden, weil er nur Flieger
bekämpft. Ein Träger je Seite geht fast in jeder Partie unter.

## Töne

Eigene Aufnahmen haben Düsenflugzeuge (`duese`), Torpedos (`torpedo`) und die Tauchfahrt von U-Boot und Tauchdrohne (`tauchen`). Der Tauchton
kommt auch, wenn ein entdecktes Boot wieder abtaucht. Kanonenboot und Schwimmdrohne klingen wie Boote.
