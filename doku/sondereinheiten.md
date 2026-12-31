# Sondereinheiten in der Kampagne

Landkreuzer, Schreiter und Urbaum gibt es in der Kampagne nur einmal. Fällt die eigene Sondereinheit, ist sie für den Rest der Kampagne weg, samt Erfahrung.

## Regel

- Jede Kampagnenmission setzt `z.einmalig` (`stelleAuf` in `regeln/kampagne.js`). Fällt eine Sondereinheit, steht sie in `z.verloren`, und ihr Typ ist auch in der laufenden Mission gesperrt.
- In den Kampagnenstand (`stand.verloren`) kommt der Verlust erst mit dem Sieg. Wer die Mission neu beginnt, startet vom Stand davor und hat die Einheit wieder. Eine neue Kampagne beginnt ohne Verluste.
- Veteranen dieses Typs in der Reserve verschwinden mit. Steht der Typ in einer späteren Mission schon auf der Karte, wird er dort weggelassen.
- Zündet der Sprengkopf im eigenen Lager, gibt es keinen zweiten Versuch. Dann ist auch eine Sondereinheit weg, die am Ende noch auf der Karte stand.
- Einheiten von Verbündeten zählen nicht. Ein halbfertiger Bau, der mit dem Gebäude verloren geht, zählt auch nicht: Dann ist nur das Material weg.
- Außerhalb der Kampagne ändert sich nichts.

Ältere Spielstände ohne diese Felder laden weiter. Eine Mission, die schon lief, zählt den Verlust erst ab dem nächsten Beginn.

## Was der Spieler sieht

- Baumenü und Einheitenblatt sagen vorher, dass es die Einheit nur einmal gibt.
- Beim Verlust steht es in der Meldung und im Kampfbericht, nach der Mission noch einmal als „Für immer verloren“.

- Fällt die Sondereinheit eines Verbündeten, meldet der Kampfbericht nur den Moralschock. Das Ereignis `moralschock` trägt dann `freund: true`, und `fuerImmerGefallen` (`regeln/kampagne.js`) lässt den Zusatz „für diese Kampagne verloren“ weg.

## Verfügbarkeit

Bauen lässt sich in der Kampagne nur der Landkreuzer, und nur im freiwilligen Nebenkampf „Das Rohrwerk“ (`p3`, Akt 3). Eine der beiden Fabriken der Maschinen, die bei (14,7), ist dort ein Rüstungswerk. Sonst ist an der Karte nichts geändert. Alle anderen Missionen sind unverändert, Schreiter und Urbaum gibt es weiter nur auf der Probekarte „Kronwerk“.

Warum dieser Nebenkampf: Er spielt in einem Werk, in dem schwere Rohre gebohrt werden. Er hat 36 Runden, also Zeit für Eroberung (3 Runden halten), Bau (2 Runden) und Sparen (950 Material). Danach folgen noch sieben Landmissionen. Die Pflanzen sind an dieser Stelle schon aufgetreten.

### So wandert der Landkreuzer mit

- Er kommt mit dem Sieg in die Reserve, auch ohne Erfahrung (`nachMission` mit `D.einheiten`). Ein halbfertiger Bau kommt nicht mit.
- In späteren Missionen steht er nicht auf der Karte. `stelleAuf` stellt ihn selbst auf: auf das nächste freie Feld, das vom eigenen HQ aus befahrbar ist (`platzFuer`), mit 100 LP, Rang, Namen und Forschung. Nie zwei auf einmal.
- Vor der Mission steht in der Besprechung ein Schalter „Sondereinheit mitnehmen“, Vorgabe „kommt mit“ (`app/sonderwahl.js`). Bleibt sie zu Hause, wartet sie mit Rang und Erfahrung in der Reserve und kann nicht verloren gehen. Die Wahl steht nicht im Spielstand: Jede Besprechung fragt neu, auch nach einem Neustart. Kann sie in dieser Mission nicht antreten, steht dort nur, dass sie in Reserve bleibt.
- Auf Seekarten, auf Karten ohne eigenes HQ und wenn kein Feld frei ist, bleibt er in Reserve und kommt in der nächsten passenden Mission wieder.
- Ein Neustart beginnt vom Stand vor der Mission, der Landkreuzer ist dann wieder da. Erst ein Sieg ohne ihn macht den Verlust endgültig.
- Wer den Nebenkampf auslässt, spielt jede Mission genau wie vorher (Test in `tests/sonder.test.js`).
- Ein Spielstand, der mitten in `p3` gespeichert wurde, behält seine gewöhnliche Fabrik. Erst ein Neustart der Mission bringt das Rüstungswerk. Wer `p3` schon gewonnen hat, kann den Landkreuzer in dieser Kampagne nicht mehr bekommen.

### Messung

Computer gegen Computer, der Spieler immer auf Mittel, 60 Partien je Zeile, gleiche Startwerte.

Der Nebenkampf „Das Rohrwerk“:

| Gegner | vorher | mit Rüstungswerk | A baut gezielt den Landkreuzer | davon fertig geworden | im Kader |
|---|---|---|---|---|---|
| leicht | 60 Siege | 59 | 60 | 30 | 30 |
| mittel | 45 | 44 | 37 | 15 | 15 |
| schwer | 9 | 2 | 5 | 1 | 0 |

- „Gezielt“ heißt: A holt zuerst das Werk, spart und lässt das gegnerische HQ bis dahin in Ruhe. Der Umweg kostet auf Leicht im Schnitt 8 Runden, auf Mittel 5 Runden und einige Siege.
- Der Rückgang auf Schwer von 9 auf 2 kommt vom Computer auf Spielerseite, dem das Werk mehr wert ist als eine Fabrik. Plant A so, als stünde dort eine Fabrik, sind es wieder 9 von 60.
- Die Maschinen planen in derselben Lage auf Mittel immer gleich, ob dort eine Fabrik oder das Werk steht (305 Pläne verglichen). Auf Schwer wichen 12 von 196 Plänen ab, weil sie dort die Züge des Spielers vorausberechnen.
- Auf Schwer hat der Computer den Landkreuzer in 60 Partien nur einmal fertigbekommen und auch diese Partie verloren. Ob es ein Mensch dort schafft, ist nicht erprobt.

Spätere Missionen, ohne und mit einem Landkreuzer ohne Erfahrung:

| Mission | Gegner | Siege ohne | Siege mit |
|---|---|---|---|
| m8 | mittel | 52 | 50 |
| m8 | schwer | 26 | 29 |
| c2 | mittel | 42 | 41 |
| c2 | schwer | 0 | 3 |
| m9 | mittel | 43 | 30 |
| d1 | mittel | 52 | 54 |
| m10 | mittel | 28 | 44 |

- Zum Selbstläufer wird keine. In `d1` siegt A mit ihm früher (Runde 15 statt 21), im Finale `m10` hilft er deutlich.
- In `m9` schadet er dem Computer: Dort müssen sechs Maschinen in die Flutzone kommen, und er schießt sie vorher ab. Die Zeit lief 14-mal ab statt 2-mal. Die Besprechung weist darauf hin (`sonderHinweis` in `app/missionen.js`), und man kann ihn zu Hause lassen.
- Nicht gemessen: `p4` und `p5`, die Stufe Leicht in späteren Missionen, Schwer in `m9`, `d1` und `m10`, ein Landkreuzer mit hohem Rang.
