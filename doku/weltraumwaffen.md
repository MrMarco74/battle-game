# Weltraumwaffen

Jede Partei hat ihre eigene Waffe. Sie wird im Kontrollzentrum gerufen, geht einmal je Partie und schlägt eine Runde nach dem Befehl ein. Beide Seiten sehen
die Ankündigung mit allen betroffenen Feldern. Der Schlag trifft alles am Boden, auch Eigene und auch in Bunkern, nie Flieger. Minen und Sperren dort sind danach weg.

| Partei | Waffe | `waffe` | Schaden | Danach |
|---|---|---|---|---|
| Menschen | Wolframstäbe | `staebe` | 100 auf fünf Feldern in einer Linie, daneben nichts | Straßen und Bunker auf der Linie sind Trümmer |
| Maschinen | Orbitallaser | `laser` | 100 / 100 / 50 (Ziel, ein Feld, zwei Felder) | Boden bis ein Feld verbrannt, Wald dort ist Ebene |
| Pflanzen | Saatkomet | `komet` | 60 / 30 | Land dort verseucht, ein Ableger im Ziel |

## Daten

- Karte: `"orbital": {"A": 1, "B": 1}` nennt den Vorrat, `"zentrum": [{"x": 7, "y": 13}]` die Kontrollzentren. Beides wirkt nur mit Stellungen (`ausbau`).
- Befehl: `{ art: 'satellit', einsatz: 'orbital', x, y, richtung }`. `richtung` (0 waagerecht, 1 und 2 schräg) gibt es nur bei den Stäben. Fehlt sie, gilt 0.
- Signal und Ereignis `einschlag` tragen `waffe` und bei den Stäben `richtung`. `R.schlagfelder(z, q)` liefert die Felder mit ihrem Schaden, `R.imSchlag(z, x, y)` den Schaden auf einem Feld.
- `z.narben` merkt sich getroffene Felder nur für die Darstellung (Krater, Brand).
- Ein Signal ohne `waffe` stammt aus einem älteren Spielstand. Es schlägt mit der alten Wirkung 100 / 100 / 50 ein, ohne das Gelände zu ändern, und zeigt den alten Clip.
- Fernpartien: Regelfassung 5. Ältere Fassungen spielen nicht mit neueren zusammen.

## Grenzfälle

- Am Kartenrand ist die Linie kürzer. Gegenrichtungen ergeben dieselbe Linie.
- Der Komet verseucht keine Gewässer, Strände, Berge, Krater und Felder mit Gebäuden.
- Ist das Ziel besetzt oder ungeeignet, wächst der Ableger auf dem ersten freien Feld daneben. Ist auch dort nichts frei, wächst keiner.

## Computergegner

Er rechnet nur mit Gegnern, die er sieht oder zuletzt gesehen hat, und zieht eigene Verluste ab. Er ruft die Stäbe ab 350 Material erwartetem Schaden, den Laser ab 600,
den Kometen ab 200 (`SCHLAGWAHL` in `regeln/bot.js`). Angekündigte Felder räumt er. Weil er so zuverlässig ausweicht, gehen im Computertest viele Schläge ins Leere.
Gewonnen ist dann die geräumte Stellung.

## Oberfläche

Namen, Texte und Richtungswahl stehen in `app/schlagwahl.js`, die Einschläge auf der Karte in `ansicht/weltraum.js`, die Filme in `WAFFENFILM` (`app/clips.js`).
Der Laserfilm zeigt das Innere des Kerns, den Raum mit dem roten Auge. Dorthin kommt die Kampagne erst mit dem Sieg in „Die Steuermaschine“ (`m10`): Vorher steht der Kern
nur als Gebäude im Text. Bis dahin läuft bei einem Laserschlag der neutrale Film `orbitalschlag`, lang wie kurz, und nur dieser steht danach im Menü „Videos“ (`kenntKern` und `waffenfilm` in `app/clips.js`).
Als Merkmal dient der Film „Stille“ nach `m10` in den Merklisten. Er bleibt, wenn man die Kampagne löscht und neu beginnt. Wer den Laserfilm schon gesehen hat, behält ihn.
Eigene leuchtende Körper zeichnen Strahl und Sporen, weil jeder Grafikstil die Farbe seiner Wolken selbst bestimmt.
Der Stil „Retro 2D“ hat eigene Einschläge in `ansicht/stile/retro/schlag.js`. `nachEinschlag` berechnet dort, was danach auf der Karte liegt; ein Test vergleicht das mit den Regeln.
Wer die Folgen in `regeln/` ändert, zieht diese Funktion nach. Vergleichsbilder: Szenen `staebe`, `laser`, `komet` und `narben` in `werkzeuge/stilbilder.py`.

## Messung

Computer gegen Computer, Spieler auf Mittel, je 60 Partien mit gleichen Startwerten. Vorher galt für alle der Schlag 100 / 100 / 50.

| Der Marsch nach Norden (`d1`) | vorher | Runden (Median) | mit Wolframstäben | Runden (Median) |
|---|---|---|---|---|
| gegen Leicht | 59:1 | 11 | 60:0 | 11 |
| gegen Mittel | 46:14 | 22 | 49:11 | 23 |
| gegen Schwer | 19:41 | 36 | 20:40 | 36 |

Die Mission blieb so schwer wie zuvor, deshalb ist ihre Karte unverändert.

Kronwerk, Mittel gegen Mittel, je Paarung 40 Partien (jede Seite 20 mal zuerst):

| Paarung | ohne Weltraumwaffen | mit |
|---|---|---|
| Menschen : Maschinen | 23:17 | 26:14 |
| Menschen : Pflanzen | 25:15 | 27:13 |
| Maschinen : Pflanzen | 18:22 | 20:20 |

| Waffe | gerufen in | Runde (Mittel) | Schaden je Schlag in Material | ohne Treffer |
|---|---|---|---|---|
| Wolframstäbe | 80 von 80 | 6,0 | 256 | 46 von 79 |
| Orbitallaser | 72 von 80 | 8,0 | 425 | 19 von 72 |
| Saatkomet | 43 von 80 | 13,6 | 41 | 34 von 43 |

Der Saatkomet ist im Computertest der schwächste Schlag. Sein Wert liegt im verseuchten Boden und im Ableger, die hier nicht mitzählen.
