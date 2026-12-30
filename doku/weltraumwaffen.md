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
Eigene leuchtende Körper zeichnen Strahl und Sporen, weil jeder Grafikstil die Farbe seiner Wolken selbst bestimmt.

