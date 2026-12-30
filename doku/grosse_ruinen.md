# Große Ruinen in der Stadt

Reine Darstellung. Aus den Ruinenfeldern `R` einer Karte leitet `ansicht/ruinen.js` ab, wo ein Wahrzeichen steht. Kartendaten, Deckung und Bewegung bleiben, wie sie sind, jedes R-Feld bleibt ein R-Feld.

- **Stadtteile** (`stadtteile`): Zusammenhängende Ruinen bilden einen Ort. Rund um den dichtesten Punkt liegt das Zentrum, an Fabriken und Minen die Industrie, der Rest ist Wohngebiet. Orte unter acht Feldern sind ein Dorf.
- **Bauplan** (`ruinenPlan`): je sechs Ruinenfelder ein großes Gebäude, mindestens 2,9 Feldradien auseinander. Zentrum: Hochhaus, Rathausturm, Parkhaus. Industrie: Fabrik, Wasserturm, Kran. Wohnen: Plattenbau, Kirche, Hochhaus. Dorf: Kirche oder Wasserturm. Zusammenhängende Ruinen unter drei Feldern bekommen keines.
- **Bauplatz:** am liebsten die Ecke zwischen drei R-Feldern, sonst die Kante zwischen zweien oder die Rückseite eines einzelnen. So bleiben die Feldmitten frei, in denen die Einheiten stehen, und nichts ragt über fremde Felder oder Straßen.
- **Gleich bei beiden Spielern:** Der Zufall kommt nur aus Größe und Gelände der Karte.
- **Bauteile** (`bauteile`): Quader, Rohr, Pult und Spitze mit Ort, Maß, Drehung, Kippung und Farbe. Alle Modelle entstehen aus Code.
- **Sicht** (`verdeckt`): Steht ein Gebäude zwischen Kamera und einer Einheit, einem Gebäude, einer Mine, einer Sperre oder einem markierten Feld, wird es oberhalb von `SCHNITT` durchscheinend. Das gilt in jeder Drehung. Angetippt wird immer das Gelände, nie ein Gebäude.

`ansicht/stadtbau.js` baut daraus ein einziges Netz und regelt das Ausblenden. Die leichte Grafik lässt Teile mit `klein` weg und nimmt Rohre mit acht statt vierzehn Seiten.

## Übernahme in die Grafikstile

`ruinenPlan`, `bauteile`, `ersetzt` und `verdeckt` gelten für jeden Stil. Ein Stil ersetzt nur das Material in `stadtbau.js` oder deutet `farbe` um. Das Netz bringt je Ecke `haus` (Nummer im Plan) und `fuss` (Bodenhöhe) mit, die Uniform `fort` enthält je Gebäude 0 bis 1 für das Ausblenden. Felder aus `ersetzt(plan)` bekommen kein kleines Haus, sonst stecken beide ineinander.

## Übernahme in die Godot-Fassung

`ruinen.js` und `strassen.js` kommen ohne three.js aus. Am einfachsten rechnet ein Node-Skript Plan und Bauteile je Karte einmal aus und legt sie als JSON ab, dann stimmen beide Fassungen überein. In Godot je Form ein `MultiMesh`: BoxMesh, CylinderMesh (Durchmesser b), PrismMesh mit `left_to_right` 0 für das Pult, vierseitiger Kegel für die Spitze. Achtung: `y` ist die Unterkante, Godot-Formen haben ihren Ursprung in der Mitte. Drehreihenfolge YXZ, das ist auch Godots Vorgabe. Zum Ausblenden `verdeckt` nach GDScript übertragen und im Shader über `FRAGCOORD` Punkte verwerfen.
