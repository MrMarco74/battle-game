# Der Meeres-Akt

Vier neue Einheiten je Seite, spielbar auf der Karte „Inselmeer“ und in Akt 4 der Kampagne (Etappe 2, unten). Pflanzen bekommen keine.
Auf den anderen Karten gibt es sie nicht: Schiffe brauchen einen Hafen, Flugzeuge eine Karte mit tiefem Meer. Wer an Werten dreht, prüft `tests/meer.test.js`, `tests/see.test.js` und das Turnier unten.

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

## Messung auf Inselmeer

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

## Akt 4 „Das Meer“

Die Kampagne hat jetzt fünf Akte, 26 Pflichtmissionen und 16 Nebenkämpfe. Der frühere Akt 4 ist Akt 5 und liegt auf der großen Insel im Norden der Weltkarte.
Zwei neue Einheiten auf einmal gibt es nur, wo sie zusammengehören.

| Kennung | Mission | Aufgabe | Neu |
|---|---|---|---|
| `s1` | Die Küste | HQ der Hafenstadt nehmen, 34 Runden | Hafen, Kanonenboot, Schwimmdrohne |
| `s2` | Die Überfahrt | drei Bodeneinheiten ans andere Ufer, 28 Runden | Landungsboot, Zerstörer |
| `t1` | Die Bohrinsel (neben, ab `s2`) | Plattform 14 Runden halten; Lohn 250 Material | Frachtpontons |
| `s3` | Der Träger | verlassenes Schiff bemannen und aufs Meer bringen, 32 Runden | Träger |
| `t2` | Der Leuchtturm (neben, ab `s3`) | zwei Bodeneinheiten zum Turm, 26 Runden; Lohn Maschinenaugen | Radar (Kontrollzentrum) |
| `s4` | Die Inselkette | HQ auf der letzten von fünf Inseln, 48 Runden | Flugplätze (Fabriken), Abfangjäger, Bomber |
| `s5` | Unter Wasser | Träger 15 Runden schützen | Tauchdrohnen, Zerstörer als Ortung |
| `t3` | Das Wrack (neben, ab `s5`) | ein Trupp zum Wrack, 24 Runden; Lohn ein Forschungsprojekt | eigene U-Boote |
| `s6` | Die Landung | HQ der Strandfestung, 50 Runden | alles zusammen |

### Regeln dazu

- **Verlassenes Schiff:** `verlassen` (mit `freund`) an einer Einheit. Es fährt nicht, sieht nichts und ist kein Ziel. Steht am Ende einer Phase ein eigener
  Einnehmer direkt daneben, gehört es dem Spieler (Ereignis `bemannt`). Der Gegner erfährt nicht, wer an Bord ging, wenn er den Trupp nicht sieht.
- **Schiff als Ziel:** `ziel.wer: 'traeger'` verlangt genau diese Einheit am Wegpunkt. Mit `retten` ist die Mission verloren, sobald sie sinkt (Grund `schiff`).
- `werkzeuge/karte.mjs` meldet ein verlassenes Schiff, neben das kein Einnehmer kommt.
- Tests: `tests/seeziele.test.js`, `tests/akt4.test.js`.

### Alte Kampagnenstände

Alle Kennungen sind geblieben, ein Stand wird nicht umgeschrieben.

- Vor dem alten Akt 4 (Der Damm erledigt): Es geht mit der Küste weiter.
- Mitten im alten Akt 4 (Der Marsch erledigt oder als Einsatz gespeichert): Die Steuermaschine bleibt die nächste Mission, das Meer steht freiwillig offen.
- Nach dem Finale: Die Kampagne bleibt gewonnen, das Meer steht freiwillig offen.

### Messung

Computer gegen Computer mit `node werkzeuge/turnier.mjs <Partien> <Stufe Spieler> <Stufe Gegner> <Mission>`. Siege Spieler : Maschinen, je 12 Partien,
bei `s4`, `s6` und `t3` gegen Mittel und Schwer je 24 (Karten vom 31.12.). Die Spalten mit Leicht stammen bei diesen dreien von der Fassung davor.

| Mission | Mittel – Leicht | Mittel – Mittel | Mittel – Schwer | Leicht – Mittel |
|---|---|---|---|---|
| Die Küste | 12:0 | 11:1 | 6:6 | 0:12 |
| Die Überfahrt | 12:0 | 12:0 | 11:1 | 6:6 |
| Die Bohrinsel | 12:0 | 12:0 | 11:1 | 1:11 |
| Der Träger | 12:0 | 12:0 | 6:6 | 12:0 |
| Der Leuchtturm | 12:0 | 10:2 | 3:9 | 3:9 |
| Die Inselkette | 12:0 | 21:3 | 23:1 | 0:12 |
| Unter Wasser | 12:0 | 10:2 | 5:7 | 9:3 |
| Das Wrack | 12:0 | 20:4 | 15:9 | 8:4 |
| Die Landung | 12:0 | 24:0 | 16:8 | 0:12 |

Zum Vergleich ältere Missionen, Mittel – Mittel (8 Partien) und Mittel – Schwer (10 Partien): Das Signal 7:1 und 6:4, Das Sprengdepot 7:1 und 3:7,
Der Damm 6:2 und 6:4, Der Marsch nach Norden 5:3 und 3:7, Die Steuermaschine 6:2 und 2:8. Die Zahlen sagen, wie der Computer spielt, nicht wie schwer es
für Menschen ist.

### Nachbesserung am 31.12.

Je 24 Partien mit denselben Startwerten. Runden: Median aller Partien. Zeit: Niederlagen am Rundenlimit.

| Mission | Gegner | vorher | Runden | Zeit | nachher | Runden | Zeit |
|---|---|---|---|---|---|---|---|
| Das Wrack | Mittel | 21:3 | 5 | 2 | 20:4 | 10 | 4 |
| Das Wrack | Schwer | 14:10 | 9 | 1 | 15:9 | 12 | 9 |
| Die Inselkette | Mittel | 15:9 | 33 | 7 | 21:3 | 24 | 1 |
| Die Inselkette | Schwer | 9:15 | 40 | 15 | 23:1 | 25 | 0 |
| Die Landung | Mittel | 23:1 | 28 | 1 | 24:0 | 28 | 0 |
| Die Landung | Schwer | 10:14 | 40 | 14 | 16:8 | 44 | 8 |

- **Das Wrack:** Neben dem Ziel sitzt eine Wache, der Spieler hat dafür zwei Trupps mehr und einen Zerstörer. Steht die Wache auf dem Zielfeld selbst, kommt der Computer fast nie hin.
- **Die Inselkette:** 48 statt 40 Runden, und am feindlichen HQ steht ein Kampfroboter weniger. Das Limit allein half wenig: In 5 von 24 Partien lief der Computer
  auch in 64 Runden vor dem HQ fest, obwohl er überlegen war. Gegen Schwer ist die Mission für ihn jetzt sehr leicht.
- **Die Landung:** nur 50 statt 40 Runden. Gegen Schwer endet noch jede dritte Partie am Limit.

### Offen

- Filme gibt es für Akt 4 noch keine, und nichts verweist auf fehlende. Gebraucht würden: Auftakt am Meer mit erster Überfahrt, Bergen des Trägers,
  Angriff der Tauchdrohnen, Landung auf der großen Insel.

Musik: Akt 4 hat ein eigenes Stück, `musik/mission5.mp3` (KI-erzeugt mit Lyria von Google, Angabe auch in der Datei). Akt 5 behält `mission4`.
