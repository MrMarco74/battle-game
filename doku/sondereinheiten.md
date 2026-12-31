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

## Verfügbarkeit

Die Sondergebäude stehen bisher nur auf der Probekarte „Kronwerk“. In keiner der 42 Missionen kann man eine Sondereinheit bauen oder vorfinden, die Regel wirkt dort also noch nicht. Wer ein Sondergebäude in eine Mission setzt, muss prüfen, dass sie und alle späteren Pflichtmissionen auch ohne die Einheit lösbar sind.
