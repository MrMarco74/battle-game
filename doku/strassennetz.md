# Straßennetz

Die Karten kennen nur Straßenfelder („P“). Wie daraus Straßen werden, entscheidet allein die Darstellung; Regeln, Kosten und Karten bleiben gleich.

- `ansicht/strassen.js` rechnet den Verlauf, ohne three.js und ohne Farben:
  - `strassenNetz(zustand)` liefert je Straßenfeld die Verbindungen (`nach`) und die Form (Ende, Gerade, Kurve, Abzweig, Kreuzung). Dichte Flächen werden ausgedünnt, der Zusammenhang bleibt. Gebäude und Ziele direkt neben der Straße kommen als Knoten der Art `zufahrt` dazu, lose Enden am Kartenrand laufen hinaus.
  - `strassenZuege(netz)` liefert durchgehende Linien mit weichen Kurven und ihrer halben Breite.
  - `abstandsBild(netz, zuege, …)` liefert je Bildpunkt den Abstand zur Straßenmitte und den Mittelstrich.
  - Maße: Feldbreite √3, Reihenabstand 1,5, Feld (0,0) im Ursprung. Die Ansicht zieht die Kartenmitte ab.
- `ansicht/asphalt.js` macht daraus alten Asphalt im Bodenshader des normalen Stils. Weil die Straße Teil des Bodens ist, folgt sie jeder Höhe und flimmert nicht.
- `ansicht/karte.js` hält Gras, Steine, Büsche und Schutt von der Fahrbahn fern (`strasse(x, z)`) und behandelt den Rest eines Straßenfeldes als Ebene, zwischen Häusern (`stadt`) als Stadtboden.

## Übernahme in die Grafikstile

1. Den Boden nicht mehr nach dem Anteil „P“ einfärben, sondern Straßenfelder wie Ebene oder Stadtboden behandeln.
2. Stile mit eigenem Bodenshader nehmen `asphalt.uniforms` und lesen aus `t_strasse`: r Abstand, g Mittelstrich, b Ausfransen, a Risse. Fahrbahn ist, wo r kleiner als `BREITE` ist. Harte Kante für Comic, Tusche und Pixel, Schraffur für Bleistift.
3. Stile aus Klötzen oder Zeichen fragen je Klotz `asphalt.abstand(x, z) < BREITE`, Terminal wählt das Zeichen nach den Richtungen in `nach`.

## Übernahme in die Godot-Fassung

`strassen.js` nach GDScript übertragen; es braucht nur die Nachbarfunktion. Die Reihenfolge der Nachbarn muss gleich bleiben, sie entscheidet bei Gleichstand. Das Abstandsbild wird eine `ImageTexture` im Bodenshader. Zum Vergleich die Netze aller Karten als JSON aus Node ausgeben und in Godot gegenprüfen.
