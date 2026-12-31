# Einen Grafikstil bauen

Ein Grafikstil ändert nur das Aussehen. Regeln, Karten, Spielstände und Fernpartien bleiben gleich, zwei Geräte dürfen
verschiedene Stile zeigen. Ohne Stil darf sich an Battle kein Bildpunkt ändern.

## In fünf Schritten

1. `ansicht/stile/vorlage.js` nach `ansicht/stile/<kennung>.js` kopieren (Kennung nur a–z und 0–9), darin `'vorlage'` in
   `macheGeruest(…)` durch die Kennung ersetzen. Die Vorlage benutzt jeden Einhängepunkt einmal.
2. In `ansicht/stile/verzeichnis.js` eintragen: Kennung, Name, Kurztext, `fertig: false`, `laden`. Die Reihenfolge dort ist
   die Reihenfolge im Menü.
3. Ansehen: `python3 -m http.server` im Ordner, dann `/?stil=<kennung>`. Das geht auch, solange der Stil unfertig ist.
4. Prüfen: `python3 werkzeuge/stilbilder.py <kennung> <zielordner>`, dann `bogen.jpg` ansehen.
5. `node werkzeuge/liste.mjs` (neue Dateien ohne Netz) und `node --test 'tests/*.test.*'`. Erst wenn alles unter
   „Fertig heisst“ stimmt, `fertig: true` setzen. Dann steht der Stil im Menü.

## Wie es zusammenhängt

| Datei | Aufgabe |
|---|---|
| `app/grafikstil.js` | welche Wahl gilt: Adresse vor Speicher vor Voreinstellung (`VORGABE`, zurzeit Voxel), Sparstufe |
| `app/app.js` | `zieheAn()` lädt den Stil vor der ersten Karte, `stilwahl()` ist die Auswahl, `wechsle()` sichert und lädt neu |
| `ansicht/stile/verzeichnis.js` | Liste der Stile, lädt Datei und Kleid erst bei Auswahl |
| `ansicht/stile/<kennung>.js` | der Stil: `export const kleid` und `export function macheStil(werte)` |
| `ansicht/stile/gemeinsam/` | `geruest` (Zeichnen, Stoffe, Licht), `grund` (Lichtrechnung, Farben, Rauschen, `STRICHE` für gezeichnete Linien), `filter` (dazu `EBENE`: Bildpunkt zurück auf die Karte), `ufer` (Abstand zum Ufer, Rand der Flut), `formen` (Bewuchs), `schrift` (Schilder), `stempel` (Punktmuster), `wirkung` (Rauch, Treffer, `splitter` für fliegende Brocken), `tafel` (feste Farbtafel als Nachschlagetabelle), `muster` (kleine Pixelbilder auf dem Boden, Streumuster) |
| `ansicht/karte.js`, `gegenueber.js`, `vitrine.js` | fragen den Stil an den Einhängepunkten, sonst gilt das gewohnte Aussehen |

Eine Stildatei ändert beim Laden die Lichtrechnung von three.js für die ganze Seite (`tauscheShader`). Deshalb lädt ein Wechsel
die Seite neu, und deshalb darf **nur** `verzeichnis.js` Stildateien laden, nie ein fester `import`. Ein Test wacht darüber.
Schlägt das Laden fehl, spielt Battle mit Standard weiter.

Das Gerüst zeichnet die Szene in zwei Bilder zugleich: Farbe und „Kante“ (`gKante`: Normale in xy, Kennzahl des Objekts in b,
Sperre in a). Der Bildfilter macht daraus den Look. Er kostet keine zusätzlichen Zeichenaufrufe je Objekt. Verabredung für Stoffe:
`roughness .2` ist Boden (keine Umrisse), `metalness 1` ist eine Einheit, deren `color` die Farbe der Seite trägt. Eigene
`ShaderMaterial` über `roh()` anlegen, sie müssen `gKante` schreiben. `terminal.js` ist älter und bringt sein
Zeichnen selbst mit, nicht als Vorbild nehmen.

## Linien und Körnung, die nicht flimmern

Muster, die am Bildschirm hängen, schwimmen beim Schieben der Karte über den Boden. Fertiges Beispiel ist `tusche.js`:

- Im Bildfilter rechnet die Uniform `zurueck` (Umkehrung von Projektion mal Ansicht) einen Bildpunkt auf die Kartenebene zurück.
  Körnung und Zittern dort ablesen, nur im Zweikampf und in der Einzelansicht am Bildschirm.
- Bodenmuster aus `vP` rechnen, feine Linien in der Ferne ausblenden.
- `rauschen: RAUSCH_GLATT` im Gerüst nehmen. Das alte `RAUSCH` kann in grossen Flächen gerade Kanten zeigen, es bleibt nur, damit
  die älteren Stile gleich aussehen.
- `bodenStoff(code, { uniforms, kopf })` nimmt eigene Texturen an. `tusche.js` legt in `merke(G)` den Abstand zum Ufer in eine Textur,
  daraus kommen Uferwellen und nasser Sand ohne zusätzliche Zeichenaufrufe.

Rasterpunkte im Schatten zeigt `comic.js`: Der Shaderblock schreibt .13 (Halbton) oder .25 (Schatten) in `gDirekt`, das landet in
`gKante.a`. Der Bildfilter setzt dort Punkte, die an der Karte hängen und beim Zoomen in Stufen überblenden.

Tiefenunschärfe trifft leicht Felder und Schilder. `papier.js` rechnet darum auch hier auf die Kartenebene zurück und macht nur unscharf,
was neben der Karte liegt.

## Festes Pixelraster

Beispiele `feinpixel.js` (fein) und `pixel.js` (grob). Drei Dinge halten das Raster beim Schieben ruhig:

- `raster` im Gerüst zeichnet grob und vergrössert hart, die Kamera rastet dabei auf ganze Rasterpunkte ein. Als Funktion
  `(leinwand, dichte) => kante` richtet es sich nach Bildschirmgrösse und Punktdichte, damit ein Punkt auf dem Handy nicht zu klein wird.
- `g.anker` zählt die Schritte der Kamera in Rasterpunkten. Streumuster auf dem Bildschirm (Dithering) damit verschieben, dann wandern sie mit.
- Bodenmuster an der Welt festmachen: `gemeinsam/muster.js` macht aus kleinen Zeichnungen in Buchstaben (Halme, Steine, Risse, siehe
  `pixel/muster.js`) eine Textur. Dazu gehört `must()`, das sie nach
  Entfernung in Zweierstufen setzt. Feine Linien in Rasterpunkten messen (`dFdx`/`dFdy`), nicht in Weltmassen.

Farben erst in Stufen wählen, dann im Filter auf die Tafel legen (`tabelle()` und `TAFEL` aus `gemeinsam/tafel.js`, Farben je
Stil in `pixel/farben.js`). Rauch und Feuer je Rasterpunkt im Shader rechnen,
vergrösserte Bilder geben ungleiche Punkte.

Bei groben Punkten reicht das nicht: Die Kanten von Figuren und Bäumen fallen bei jedem Schritt auf andere Punkte und kochen.
`einrasten: true` im Gerüst **und** in `tauscheShader` rückt jede Einheit, jeden Baum und jede Mauer nur für das Zeichnen auf einen ganzen
Rasterpunkt. Sie wandern dann als festes Pixelbild mit. Im Zweikampf ist es aus.

Fallen:

- Der Zweikampf klont die Stoffe, dabei geht `onBeforeCompile` verloren. Was dort steht, braucht einen einfachen Stoff aus `std()` oder ein eigenes `clone`.
- Beim Vergleich versetzter Bilder springen eingerastete Figuren um einen ganzen Punkt. Die blosse Restabweichung fällt dadurch hoch aus,
  obwohl das Bild ruhig ist. Darum auch vergleichen, ob die Form gleich bleibt, also jeden Ausschnitt mit seiner besten Verschiebung.

## Striche im Bildfilter

Beispiel `bleistift/filter.js`. Schraffur, Korn und Zittern der Linien entstehen im Bildfilter, hängen aber an der Welt, sonst schwimmen sie beim Schieben:

- Weltort aus der Tiefe (`zurueck`), Normale aus `gKante`. Eine Strichlage (`lage()`) ist eine Schar schräger Ebenen, die alles schneidet.
  Die Linien laufen dadurch von selbst um jede Form.
- Der Abstand springt mit der Entfernung in Zweierstufen. Dazwischen wird jede zweite Linie dünner, bis sie fort ist: nichts wandert, nichts springt.
- Rauschen kommt aus einer kachelbaren Textur in zwei geblendeten Stufen (`rauschbild()`, `rau()`), das ist billiger als gerechnetes Rauschen.
  Sie steckt in `tafeln: [bild, bild]` und heisst im Filter `farben`.
- `zusatz: { name: { value } }` im Gerüst gibt dem Filter eigene Uniforms. Der Bleistift dreht damit in der Einzelansicht die Striche mit dem Modell.
- Umrisse weich einblenden (breites `smoothstep`), harte Schwellen flirren an Mauern und Bäumen.
- Bilder von Rauch und Feuer brauchen harte Ränder. Halbdurchsichtige Punkte mischen auch `gKante` und werden als Bodenstriche gelesen.
- Kleine Einheiten (Handy, weit weg) bekommen innen weniger Striche, sonst geht die Farbe der Seite unter.
- Der Wimpel in der Einzelansicht hat dunkles Tuch. Wo dunkle Flächen schraffiert werden, das Bild umfärben (`wimpel()` in `bleistift.js`).

## Was macheStil liefert

`werte`: `R` (Renderer), `W`, `H` (Felder), `S3` (Feldbreite), `zelle(c, r)` (Geländeart), `gruen`, `leicht` (Handy), `spar`.
Das Feld misst 1,5 in der Tiefe und `S3` in der Breite. Geländearten: `E` Ebene, `W` Wald, `G` Gebirge, `S` Sand, `V` Seuche,
`~` Wasser, `H` Feld eines Gebäudes, `R` Ruine, `T` Trümmer. `P` (Strasse) kommt auf der Karte nicht als Fläche vor: Dort liefert `zelle` das Land
darunter (`R` in der Stadt, sonst `E`), die Fahrbahn steht in `strasse` (siehe Strassen). Der Zweikampf (`duellBoden`) bekommt weiter `P`.
Neuere Geländearten übersetzt `ansicht/stilland.js` in diese Buchstaben: Tiefsee `M` ist für den Stil `~`, Strand `A` ist `S`, `N` ist `H`, Krater `K` ist `S`.
`zonen` (nur auf Karten mit Meer oder nach einer Zündung) sagt, wo es tief und wo die Erde verbrannt ist. Das Gerüst legt beides selbst über alle Stoffe
aus `eigen()` mit dem Schlüssel `'wasser'` oder `'boden…'` (ausser `duell`). Diese Schlüssel also beibehalten. Zeichnet ein Stoff Land und Wasser zugleich, sagt
`nass` in `eigen()`, was davon Wasser ist (Beispiel `voxel.js`).

**Pflicht** (`g.stil` aus dem Gerüst liefert die mit * schon)

| Haken | Wofür |
|---|---|
| `male`*, `licht(n, …)`*, `weg()`* | zeichnen, Tag (0) bis Nacht (1), aufräumen. Eigene Texturen und Formen in `weg()` freigeben |
| `lade`*, `faerbe`*, `eigene(n)`* | Modelle laden und in Farbe der Seite setzen |
| `boden()`, `wasser()`, `tisch([schnitt, rahmen, marken, platte])` | Spielfläche und Rand |
| `gras(L)`, `steine(L)`, `grasStoff()`*, `steinStoff()`*, `mauer()` | Kleinkram auf dem Boden, Ruinenmauern. `L` darf gekürzt und umgefärbt werden |
| `schild(g, seite, farbe, lp, zeichen, matt, rang, winkel)` | Schild über der Einheit, 256 x 80 |
| `schleier()`, `geist()` | Nebel, letzte bekannte Position |
| `rauch`, `blitz`, `wirkung(o, t, gr, hell)`, `laut(S, ort, waffe, dauer, gr)` | Bilder und Verlauf von Treffern |
| `duellBoden(feld, netz)`, `himmel(sc, dir)` | Zweikampf, gilt auch für die Einzelansicht. `netz` ist der Boden im Zweikampf, er darf hier eine andere Form bekommen. In der Einzelansicht fehlt `netz` |
| `raster`*, `betont(m)`* | Feldlinien `[Farbe, Deckkraft]`, hervorgehobene Marken |

**Darf fehlen**, dann gilt das Gewohnte:

| Haken | Wofür |
|---|---|
| `zeichnung(c, was, s, farbe, ziel)` | `'frage'` (letzte Position), `'bau'` (Buchstabe am Gebäude), `'text'` (Schadenszahl) |
| `tafel(el, u)` | Anzeige über jeder Hälfte des Zweikampfs |
| `stoff(was, normal, wert)` | Flächen `feld`, `feldrand`, `einheitenring`, `stiel`, `spurring`, `minenring`, `flutzone`, `flut`, `ziel`, `rand`, `fund`, `baurand`, `strahlrand`, `strahlung`, `kampfring` (`wert` ist die Farbe), `wrack` (Typ der Einheit), `geschoss` (Waffe), `damm`, `mine`, `stahl`, `truemmer`. `normal` darf umgefärbt zurückgegeben werden, nichts zurückgeben heisst: bleibt |
| `form(was, s)` | eigene Form für `'mine'`, `'sperre'` und `'hafen'` |
| `satellit(sc, ort, { einsatz, farbe, dauer })` | läuft neben der gewohnten Anzeige des Einsatzes |
| `orbital(sc, ort)` | ersetzt den Lichtstrahl: `{ auf(t), ab(t), weg() }`, t von 0 bis 1 |
| `sockel`, `vitrine({ sc, dreh, boden, grund, sonne, hemi, cam })` | Farbe des Sockels und letzter Schliff der Einzelansicht |
| `dichte`, `ruettle`, `merke`, `hoehe`, `facetten` | gröberes Gelände, Beispiel `indie/gelaende.js`: `feld` trägt Feldmitte und Geländeart je Facette in den Stoff |
| `punktdichte(d)` | Bildpunkte je CSS-Punkt, `d` ist die des Geräts. Für Stile mit Pixelraster, damit das Vergrössern glatt aufgeht |
| `ruine` | grosse Ruinen im Stoff des Stils, siehe unten. Ohne ihn sähen sie aus wie in der Voreinstellung |
| `raste(form, liste)` | Bewuchs und Mauern vor dem Aufstellen umrechnen, liefert `[form, liste]`. `voxel.js` stellt sie damit auf das Würfelraster |

Bauwerke laufen über `lade` und `faerbe`. Die Modelle heissen `bunker` (Hauptquartier), `stellung` (Bunker), `ruine` (Labor), `fabrik`,
`mine`, `zentrum`, `ruestungswerk`, `kernschmiede`, `mutterbaum`, `festung`, dazu der `sprengkopf`. Wer hier ein neues Bauwerk ergänzt, trägt es auch in `HAUS` in
`geruest.js` ein, sonst färbt es sich wie eine Einheit. Kleine Wahl, grosse Wirkung: Farben der Parteien klar trennen, Rot nur für den Gegner.

## Strassen

Das Netz (Kurven, Kreuzungen, Enden, Zufahrten, Mittelstrich) rechnet `ansicht/strassen.js` einmal je Karte, siehe `doku/strassennetz.md`. Der
Stil zeichnet nur, wie die Fahrbahn aussieht. `aufWeg(code)` aus dem Gerüst gibt auf Karten mit Strassen den GLSL-Teil zurück, sonst nichts.
Darin ist `g = weg(p)`, `p` der Ort auf der Karte:

| | |
|---|---|
| `g.x` | Abstand zum Fahrbahnrand, darauf negativ, in der Mitte −0,33 |
| `g.y` | Mittelstrich. Bequemer: `mittelstrich('g', breite)` mit weichem Rand (braucht `fw`), `imStrich('g', breite)` als Bedingung für Pixelstile |
| `g.z`, `g.w` | Flicken um 0,5 herum und Risse 0 bis 1 |

    const boden = () => bodenStoff(HEX + `vec3 e=…; ${aufWeg(`if(g.x<0.)e=${lin('#8f8c8a')};if(${imStrich('g')})e=${lin('#f0e6c0')};`)} diffuseColor.rgb=e;`);

- In der Machart des Stils: Lasur mit Pigmentrand (`tusche`), geklebte Papierstreifen (`papier`), Fläche mit Kontur (`comic`), Palette und
  Muster im Raster (`feinpixel`, `pixel`), Säulen mit Randsteinen (`voxel`), nur Linien (`terminal`).
- Nach den Geländearten und vor den Feldlinien zeichnen, damit das Feld auf der Strasse erkennbar bleibt.
- Eine Kontur über das ganze Netz trägt weiter als feine Textur: Sie muss auch aus der Ferne und auf dem Handy zu sehen sein. Der Strich braucht in
  Pixelstilen mindestens gut einen halben Rasterpunkt Breite, sonst zerfällt er.
- Boden ohne `bodenStoff`: `mitWeg(eigen(…))` hängt `weg()` an (`indie`). Boden aus Geometrie: `werte.strasse.abstand(x, z)` (0 in der Mitte, `BREITE` am
  Rand) und `.strich(x, z)`, Beispiel `voxel/gelaende.js`. Ohne Gerüst: `wegStoff()` aus `gemeinsam/strasse.js` (`terminal`).

Auch unter dem Schleier ansehen (Mission a1 beginnt im Nebel): Er deckt rund drei Viertel, die Strasse braucht deshalb genug Abstand in der Helligkeit zur Stadt.

## Grosse Ruinen

Bauplan und Netz kommen aus `ansicht/ruinen.js` und `ansicht/stadtbau.js`, siehe `doku/grosse_ruinen.md`. Im Regelfall reicht eine Zeile:

    const ruine = macheRuine(mauer, { farben: { rost: lin(…), dunkel: lin(…), kran: lin(…), stahl: lin(…) }, schnitt: lin(…) });

- `mauer()` ist der Stoff der kleinen Ruinenmauern. Er muss mit `eigen` gebaut sein und `varying vec2 vM` kennen, den Ort auf der Wand in Weltmass. Putz, Beton
  und Ziegel zeichnet er selbst, Ziegel an `vColor.r > vColor.g * 1.58`. Damit gelten Umriss, Schraffur, Schatten und Raster des Stils auch hier.
- `farben`: Rost, dunkles Inneres hinter leeren Fenstern, gelber Kranstahl, grauer Stahl. `putz` nur, wenn die Mauerfarbe im Boden der Stadt unterginge (`pixel`). Das Innere dunkler als die Wand, sonst fehlen die Fenster.
- `vertex`: weitere Werte des Mauerstoffs, `seite.xy` läuft je Fläche von 0 bis 1 (`papier`).
- **Ausblenden**: Steht ein Gebäude vor einer Einheit, sinkt es auf den Sockel und zeigt eine Schnittfläche in der Farbe `schnitt`. Halbe Durchsicht oder das
  Punktmuster der Voreinstellung ginge im Bildfilter unter und sähe nach Fehler aus. `schnitt` deutlich heller als die Wand wählen.
- Eigene Form statt eigenem Stoff: `ruine` darf auch `ausrichten(p)` und `netz(haeuser)` haben, Beispiel `voxel/ruinen.js`. Das Netz braucht die Merkmale `haus`
  und `fuss`, dann übernimmt `schneidbar()` aus `gemeinsam/ruine.js` das Ausblenden.
- Prüfen: Szene `stadt`. Vor den Häusern muss jede Einheit samt Schild und Feld zu sehen sein, auch in der Sparstufe.

## Eigene Modelle

- Aus Code: `formen: { panzer: () => geometrie }` im Gerüst. Hilfen `sammel()` und `O()` in `gemeinsam/formen.js`, Farbe je
  Ecke. Einfarbig nach Seite geht so nicht, das ist für Bewuchs und Beiwerk.
- Ganze Einheiten und Gebäude aus Code: Dieselbe Funktion darf statt einer Geometrie eine Gruppe liefern, mit den beweglichen Teilen
  unter denselben Namen wie in der Modelldatei und mit eigenen Stoffen. Beispiel `papier/figuren.js` mit dem Baukasten
  `papier/pappe.js` (`teil`, `kiste`, `prisma`, `rohr`, …). `S(1)` heisst dort Farbe der Seite. Zu beachten:
  - Die Karte klont Stoffe. Wer `onBeforeCompile` oder eigene Uniforms nutzt, braucht ein eigenes `clone` am Stoff.
  - Flache, grobe Formen werfen gern Schattenstreifen auf sich selbst: `shadowSide: THREE.BackSide`, und dünne Scheiben mit echter Dicke.
- Aus runden Formen: `indie/spielzeug.js` (`teil`, `box`, `rohr`, `kugel`, `platte`, …), Beispiele in `indie/figuren.js`. Jede Kante bekommt eine
  schmale Fase, über die die Normalen weich laufen. Das sieht gerundet aus und kostet wenige Dreiecke.
- Aus Würfeln: `voxel/wuerfel.js`. `wuerfel(v)` baut Modelle (Beispiele in `voxel/figuren.js`), `saeulen(…)` ganze Flächen aus Säulen. Verdeckte
  Flächen fallen weg, gleiche Nachbarn werden zu einem Rechteck, die Fugen zeichnet erst der Stoff (`fuge()` aus `FUGEN`, blendet in der Ferne aus).
  Farbe `S(…)` ist die Farbe der Seite. Der Bau eines Stoffs mit eigenem Vertexshader braucht auch hier ein eigenes `clone`.
- Sondereinheiten, Schiffe, Sondergebäude, Hafen und Sprengkopf stehen als gemeinsame Pläne in `gemeinsam/sonderplaene.js`. `voxel`, `papier` und `indie` bauen
  sie mit ihrem Baukasten und ihren Farben (`SONDER` am Ende der `figuren.js`). Kommt eine neue Einheit dazu, dort einen Plan ergänzen: Ohne ihn zeigen
  diese drei Stile das gewohnte Modell, fast schwarz und fremd im Bild.
- Der Bleistift zeichnet Einheiten, Bauten und Sprengkopf aus den Modelldateien. Nur der Hafen kommt aus `sonderplaene.js` (Haken `form`), weil er keine
  Modelldatei hat und sonst als dunkler Klotz dasteht. Namen, die auf `baum` enden, gelten im Gerüst als Bewuchs; der Urbaum ist dort ausgenommen.
- Aus Dateien: `modelle/stile/<kennung>/<name>.glb`, dazu **immer** `<name>_leicht.glb`, und die Namen in `dateien: ['panzer', …]`.
  Gleicher Ursprung, gleiche Blickrichtung und Grösse wie `modelle/<name>.glb`. Fehlt eine Datei, kommt das gewohnte Modell.
  Geladen wird erst bei gewähltem Stil.
- Auf grünen Karten multipliziert die Karte die Farbe von Laub und Büschen je Pflanze mit etwa (0,85 | 1,25 | 0,75). Wer zarte Farben will, teilt
  vorher durch diese Werte (`zart()` in `indie.js`).
- Ohne Netz liegen nur die `_leicht`-Fassungen bereit, und zwar bei **allen** Spielern. Klein halten, Richtwert 100 KB je Modell.
- Nur eigene Modelle und eigener Code, nichts aus fremden Spielen.

## Kleid der Oberfläche

    export const kleid = { variablen: { '--dunkel': '#efe9dd', … }, css: '…' };

Variablen gelten für alle Menüs und Anzeigen: `--dunkel` (Grund), `--hell` (Schrift), `--matt`, `--akzent`, `--A`, `--B`, `--text`, `--leise`,
`--auf-akzent`, `--leiste`, `--knopf`, `--feld`, `--eingabe`, `--linie`, `--schleier`, `--balken`, `--vitrine`, `--schrift`, `--radius`, `--radius-gross`.
Die Ersatzwerte stehen in `app/stil.css`. Bei hellem Grund auch `--auf-akzent`, `--schleier` und den Schatten von `.gegner` setzen.
`css` ist für alles Weitere, `html[data-stil=<kennung>]` steht als Anker bereit. Schriften aus dem Netz sind nicht erlaubt.
Im Kleid keinen Grund für `.gegner` setzen: Der Kasten bedeckt die ganze Hälfte des Zweikampfs.

## Sparstufe

`spar` schaltet Bildpunkte je Punkt auf 1, halbiert den Bewuchs, nimmt die leichten Modelle und lässt die Kantenglättung weg. Der
Stil darf bei `werte.spar` zusätzlich sparen (weniger Abtastungen im Filter). Im Menü heisst sie „Sparsam zeichnen“. Mit
`spar: 'leicht'` im Verzeichnis ist sie auf Handys die Vorgabe. Stile mit Pixelraster prüfen beide Stufen auch bei
hoher Punktdichte: Weil `punktdichte` in der Sparstufe kleiner ist, kann eine gerundete Rastergrösse dort feiner und teurer
werden als in der vollen Stufe.

## Schalter in der Adresse

`?stil=<kennung>` gilt vor der gespeicherten Wahl und ändert sie nicht, `?stil=standard` erzwingt das ursprüngliche Aussehen („Heute“). `?spar` und
`?spar=0` ebenso. `?stilwahl` zeigt auch unfertige Stile im Menü.

## Prüfen

    python3 werkzeuge/stilbilder.py <kennung> <ziel>                  alle Szenen, etwa 3 Minuten
    python3 werkzeuge/stilbilder.py <kennung> <ziel> --szenen nacht,kampf
    python3 werkzeuge/stilbilder.py <kennung> <ziel> --spar
    python3 werkzeuge/stilbilder.py standard <neu> --gegen <alt>      hat sich „Heute“ verändert?

Im Zielordner (ausserhalb des Repos) liegen die Bilder, `bogen.jpg` mit allen und `bericht.json` mit Zeichenaufrufen, Dreiecken und
Fehlern der Konsole. Uhr und Zufall stehen still, zwei Läufe ergeben dieselben Bilder. Die Szene `wechsel` macht kein Bild, sie prüft den
Wechsel mitten in der Partie. `CONTEXT_LOST_WEBGL` heisst meist, dass andere Programme die Grafikkarte belegen: betroffene Szenen mit `--szenen` wiederholen.
Szenen für Sondereinheiten, Meer und Sprengkopf: `kronwerk`, `sonder`, `sonder_bauten`, `inselmeer`, `flotte`, `flotte_nacht`, `sprengkopf`, `sprengkopf_nah`, `festung`, `nullpunkt`
und die Zweikämpfe `zweikampf_sonder`, `zweikampf_urbaum`, `zweikampf_schiff`, `zweikampf_traeger`.
Szenen für U-Boote, Kanonenboote und Flugzeuge: `meeresakt`, `meeresakt_nacht`, `torpedo`, `zweikampf_uboot`, `zweikampf_flieger`, `zweikampf_drohnen`.
Ein getauchtes Boot liegt tiefer, hat einen blassen Ring und das Zeichen ≈ am Schild. Stile mit eigener Schrift brauchen dafür das Zeichen in `gemeinsam/schrift.js`.
Stile mit `ohne3d: true` zeigen dieselben Szenen mit ihrer eigenen Ansicht: gleiche Mitte, Vergrößerung in der ganzzahligen Stufe, die der Feldbreite
der 3D-Ansicht am nächsten kommt, bei Bedarf ein eigener Augenblick (`bis2d`). Lädt oder zeichnet dabei doch die 3D-Ansicht, steht die Szene mit Fehler im Bericht.
Für Zeitmessungen taugt das Werkzeug nicht, die gehören auf ein echtes Gerät.

## Fertig heisst

- Alle Szenen angesehen, keine Fehler in der Konsole.
- Geländearten, Parteien, Verbündete und Gebäude sind auf einen Blick zu unterscheiden, auch nachts und auf dem Handy.
- Strassen bilden ein Netz, das man auf einen Blick verfolgen kann, grosse Ruinen sind aus dem Stoff des Stils und geben den Blick auf Einheiten frei.
- Schilder, Marken, Nebel, letzte Position, Minen, Sperren, Satellit, Orbitalschlag und Flut sind klar zu erkennen.
- Zweikampf, Einzelansicht (mit Rangfahne) und Menüs passen zum Stil, jede Schrift ist lesbar.
- Auf Handy und Steam Deck flüssig, sonst mit Sparstufe.
- Voreinstellung und andere Stile unverändert: `--gegen` meldet alles gleich.
- `fertig: true`, Dateiliste erneuert, Tests grün.

## Retro 2D: ein Stil mit eigener Karte

`retro` ist der einzige Stil ohne 3D. `macheStil` liefert hier `null` und trägt stattdessen zwei Bauteile: `macheStil.ansicht`
ersetzt `macheAnsicht`, `macheStil.vitrine` ersetzt `macheVitrine`. `app/app.js` fragt nur an diesen beiden Stellen danach.
`ohne3d: true` im Verzeichnis sorgt dafür, dass `karte.js`, `vitrine.js` und three.js gar nicht erst laden. Scheitert der Stil, kommen sie nach.
Beide erfüllen dieselbe Schnittstelle wie das 3D-Gegenstück (`zeige`, `nebel`, `markiere`, `spiele`, `blicke`, `punkt` …).

| Datei in `ansicht/stile/retro/` | Aufgabe |
|---|---|
| `farben.js` | die Farbtafel: Farbreihen (Gras, Erde, Stahl …), von Hand gesetzt; `werkzeuge/retro/tafel.py` liest sie von hier |
| `bild.js` | Fläche aus Farbnummern, Sechseckmaß (48 × 28 Punkte je Schritt), Bilder setzen, Zahlen und kleine Schrift |
| `boden.js` | malt die Karte aus den Geländebuchstaben, reine Rechnung ohne Browser, gleiche Karte gibt gleiches Bild |
| `ansicht.js`, `wirkung.js` | Karte, Einheiten, Bedienung, Schüsse und Explosionen |
| `duell.js` | Gegenüberstellung im Kampf: zwei Schirme, Trupp nach Lebenspunkten, Himmel und Kulisse passend zum Feld |
| `pult.js`, `vitrine.js` | Bedienpult mit Lagebild und Bild der Einheit, Einzelansicht |
| `tafel.png`, `gross.png`, `gang.png`, `duell.png`, `tafel.json` | Bildtafeln (Karte, Großbild, Schrittbilder, Seitenansicht): Farbnummern als Graustufen, dazu Ort und Fußpunkt jedes Bildes |
| `schlag.js` | die drei Weltraumwaffen: Einschläge und was danach auf der Karte bleibt |

- Gezeichnet wird nur in Farbnummern. Nebel, Nacht, Schatten, Lack und Treffer sind Tabellen von Nummer zu Nummer, nie Mischfarben.
- Vergrößert wird nur ganzzahlig, der Browser glättet nichts (`image-rendering: pixelated`).
- Tafeln neu bauen: `blender -b -t 3 -P werkzeuge/retro/rendern.py -- <ordner>` rendert die eigenen Modelle, `python3 werkzeuge/retro/tafel.py <ordner>` ordnet
  jeden Punkt einer Farbreihe zu, zieht Umrisse und packt. Eine neue Einheit braucht Bilder in sechs Richtungen, `tests/retro.test.js` prüft das.
- Ein neuer Geländebuchstabe gehört in `KLASSE` (`boden.js`) und `LAND` (`pult.js`).
- `duell.png` lädt nur, wenn „Gegenüberstellung im Kampf“ an ist. Fehlt sie, läuft das Gefecht auf der Karte. Alle Bilder blicken nach rechts, die rechte Seite wird gespiegelt.

## Schmale Leisten auf dem Handy

Bis 600 Punkte Breite im Hochformat und bis 500 Punkte Höhe im Querformat gelten schmale Leisten (Block „Leisten“ am Ende von `app/stil.css`). Sie gelten für alle Stile.

- Kurze und lange Fassung stehen beide im Dokument (`.kurz` und `.lang` beziehungsweise `.text`), das CSS wählt aus. Die Texte baut `app/leisten.js`.
- Antippen von Kopf oder Hinweis setzt die Klasse `auf`. Die ausgeklappte Tafel schwebt über der Karte, damit Leistenhöhe, Karte und Kampfszene nicht springen.
- Ein Stil darf Farben und Schriftgrößen der Leisten ändern, aber nicht ihre Höhe treiben: Bei 360x560 sollen beim normalen Zug mindestens 65 % der Höhe für die Karte frei bleiben.
- Retro 2D startet auf dem Handy mit der kleinsten ganzen Stufe, bei der ein Feld mindestens 30 Punkte breit ist (`handystufe`).

`app/ersatz.js` ergänzt fehlende Funktionen älterer Browser. Es muss vor allen Modulen und als erste Zeile jedes Workers geladen werden.
