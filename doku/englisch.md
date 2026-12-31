# Englische Fassung

Battle spricht Deutsch und Englisch. Voreinstellung ist die Sprache des Browsers (deutsch → Deutsch, sonst Englisch). Umschalten geht im Startbildschirm und im Menü der laufenden Partie, `?sprache=en` oder `?sprache=de` gilt vor der gespeicherten Wahl (`<VORSATZ>.sprache`).

## Aufbau

- Der deutsche Text steht im Programm und ist zugleich der Schlüssel: `tx('Menü')`, mit Werten ``tx`Runde ${n}` `` (Schlüssel `Runde {0}`). Fehlt die Übersetzung, erscheint der deutsche Text.
- `app/sprache.js` wählt die Sprache und übersetzt. `app/sprachen/en/` enthält flache Listen `"deutscher Text": "Übersetzung"`:
  - `oberflaeche.js` Menüs, Knöpfe, Hinweise, Meldungen der Regeln, Fernpartie, Grafikstile
  - `daten.js` Namen und Texte aus `daten/*.json`
  - `missionen.js` Missionen, Funde, Lagebild, Filmuntertitel
- Gleiches deutsches Wort mit zwei Bedeutungen: `txIn('bereich', 'Text')`, Schlüssel `bereich|Text`.
- `txTief(objekt, felder)` liefert eine übersetzte Kopie für die Anzeige. `txMeldung` übersetzt Meldungen der Regeln, `txName` Beinamen.

**Regeln, Spielstände und Fernpartien bleiben deutsch.** Aus den Spieldaten entsteht die Prüfsumme der Fernpartie. Regeln, `app/fern.js`, `app/missionen.js` und `daten/` kennen deshalb keine Übersetzung. Übersetzt wird erst bei der Ausgabe, nie beim Speichern. Zwei Spieler mit verschiedener Sprache können gegeneinander spielen.

## Neue Texte

1. Text auf Deutsch schreiben, in der Anzeige mit `tx` umschließen.
2. `node werkzeuge/sprachen.mjs` nennt fehlende und überflüssige Schlüssel.
3. Übersetzung eintragen, dann `node werkzeuge/liste.mjs` und die Tests.

Geprüft wird mit `tests/sprache.test.js` und im Browser mit `python3 werkzeuge/sprachprobe.py [Teil …]`. Die Probe klickt sich durch das englische Spiel, sammelt jeden Text (auch gezeichnete) und meldet deutsche Reste. Teil `gleich` spielt dieselben Klicks in beiden Sprachen und vergleicht nach jedem Klick den Zustand.

## Übernahme in die PC-Fassung

`node werkzeuge/sprachen.mjs --json [Datei]` schreibt `{ "de": [Schlüssel …], "en": { "deutscher Text": "Übersetzung" } }`. Nachgeschlagen wird mit dem deutschen Text. Platzhalter `{0}`, `{1}` dürfen im Englischen eine andere Reihenfolge haben.

## Feste Begriffe

Amerikanische Schreibweise, Überschriften und Knöpfe mit großen Anfangsbuchstaben, Hinweise als kurze Sätze. Der Wecker spricht ohne Kurzformen („do not“, nicht „don't“).

### Spiel

| Deutsch | Englisch |
|---|---|
| Menschen / Maschinen / Pflanzen | Humans / Machines / Plants |
| Partei | faction |
| Runde / Zug | round / turn |
| Bewegen / Angreifen / Kampf | Move / Attack / Combat |
| Feld, Weite, Deckung | tile, range, cover |
| Lebenspunkte (LP) | HP |
| Material (M) | Material (M) |
| Einheit, Trupp, Ass | unit, squad, ace |
| Lauern | Overwatch |
| Feuer einstellen | Hold Fire |
| Stellungen | Fortifications |
| Nebel des Krieges | Fog of War |
| Aufklärung, Störsignal | Recon, Jamming |
| Gegenüberstellung | Close-Up Combat |
| Kapsel, Fund | pod, find |
| Verseucht / verstrahlt | tainted / irradiated |
| Panzersperre, Moralschock | tank trap, morale shock |
| Überläufer, Ableger | defector, sapling |
| Auftrag, Spielstand | mission (Ziel: objective), save |
| Fernpartie, Partiecode, anstupsen | Remote Game, Game Code, nudge |

### Gebäude (Buchstabe auf der Karte)

Fabrik (F) Factory (F) · Bergwerk (M) Mine (M) · Labor (L) Lab (L) · Damm (D) Dam (D) · Bunker (B) Bunker (B) · Kontrollzentrum (K) Control Center (C) · Hafen (S) Port (P) · Rüstungswerk (R) Arms Works (A) · Kernschmiede (KS) Core Forge (CF) · Mutterbaum (U) Mother Tree (MT) · Festung (FS) Fortress (FT)

### Einheiten

- **Menschen:** Kundschaftertrupp Scout Squad, Geländewagen Buggy, Panzer Tank, Raketenwerfer Rocket Launcher, Flakpanzer Flak Tank, Kampfhubschrauber Attack Helicopter, Depotfahrzeug Supply Truck, Pioniertrupp Engineer Squad, Sturmtrupp Assault Squad, Haubitze Howitzer, Landkreuzer Landship
- **Maschinen:** Spinnendrohne Spider Drone, Jagdläufer Hunter Walker, Kampfroboter Combat Robot, Geschützläufer Gun Walker, Abwehrturm auf Beinen Walking Turret, Kampfdrohne Combat Drone, Bergungsroboter Salvage Robot, Minenleger Minelayer, Sturmgreifer Assault Grappler, Belagerungsläufer Siege Walker, Schreiter Strider
- **Pflanzen:** Rankenläufer Vine Runner, Dornenroller Thorn Roller, Dornenblüte Thorn Blossom, Sporenwerfer Spore Thrower, Peitschenranke Whip Vine, Flugsamen Drift Seed, Wurzelherz Rootheart, Urbaum Elder Tree
- **See und Luft:** Träger Carrier, Zerstörer Destroyer, Landungsboot Landing Craft, Schwarmträger Swarm Carrier, Jagdkreuzer Hunter Cruiser, Frachtponton Cargo Barge, Kanonenboot Gunboat, U-Boot Submarine, Abfangjäger Interceptor, Bomber Bomber, Schwimmdrohne Surface Drone, Tauchdrohne Dive Drone, Abfangdrohne Interceptor Drone, Bombendrohne Bomber Drone
- **Ränge:** Recruit, Seasoned, Veteran, Elite, Legend

### Geschichte

| Deutsch | Englisch |
|---|---|
| Der Wecker | The Waker („he“) |
| Kalter Takt | Cold Cadence |
| die Steuermaschine | the Control Machine |
| der Befehl | the order |
| Feldlager, Archiv | field camp, archive |
| Funkstille / Stille | Radio Silence / Silence |
| Rückfallebene | Fallback |
| Rohrwerk | Barrel Works |
| Wurzelsprache | Root Language |

Nichts vorwegnehmen: Das Englische deutet so viel an wie das Deutsche, nicht mehr.

## Bekannte Grenzen

- Die Pixelschrift kennt keinen Apostroph. Beinamen auf Schildern kommen ohne aus („Born Lucky“, „Deadman“).
- `manifest.json` ist eine feste Datei und bleibt bei Beschreibung und `lang` deutsch.
- Namen, die ein Spieler selbst vergibt oder die beim Speichern vorgeschlagen werden, bleiben in der Sprache von damals.
