# battle-game

Rundenstrategie auf Hexfeldern für den Browser. Menschen gegen Maschinen,
gegen den Computer (drei Stärken) oder zu zweit an einem Gerät. Beide planen verdeckt, danach läuft alles gleichzeitig ab.

Stand: Probefassung mit drei Karten, 21 Einheiten, Fabriken, Minen, Transport und der Kampagne
Akt 1 bis 3 (neun Missionen, Erfahrung, Forschung, Pflanzenwesen erst als Gegner, dann als Verbündete).
Noch nicht drin: Marine, spielbare Pflanzenwesen, Akt 4, Online-Partien.

## Spielen unter Windows

Das fertige Paket `Battle-<Datum>.zip` hängt an den Releases. Entpacken, `ANLEITUNG.html`
öffnen, `Battle starten.bat` doppelklicken. Gebraucht wird nur Python ab 3.7.

## Aufbau


- `regeln/` Regelkern, reine Funktionen ohne Browser, Uhr oder Zufall
- `regeln/bot.js` Computergegner, sieht nur die offene Stellung und rechnet mit dem Regelkern
- `daten/` Einheiten, Gelände, Karten
- `ansicht/` 3D-Darstellung mit three.js r170 aus `lib/`
- `app/` Bedienung, Übergabe, Spielstände, Aktualisieren
- `sw.js`, `sw-liste.js`, `manifest.json` Installation als App und Spielen ohne Netz
- `modelle/`, `toene/`, `bilder/` Kopien aus `battle-assets`, geholt mit `werkzeuge/modelle_holen.sh`

Kein Bauschritt, keine Pakete: Der Ordner wird so ausgeliefert, wie er ist.

    node --test tests/        Regeltests
    node werkzeuge/turnier.mjs 40 mittel mittel    Bot gegen Bot, für die Balance
    node werkzeuge/liste.mjs  Dateiliste der App erneuern, nach jeder Änderung nötig
    blender -b --factory-startup -P werkzeuge/fernmodelle.py -- modelle    Fernmodelle neu erzeugen, wenn sich ein _leicht-Modell ändert
    werkzeuge/vorschau.sh     Stand auf den Vorschau-Server legen
    werkzeuge/paket.sh        Windows-Paket nach dist/ bauen

Als App läuft Battle nur unter HTTPS (zum Testen auf localhost mit `?pwa`). Das Windows-Paket
nutzt sie bewusst nicht, damit eine neue ZIP sofort die neue Fassung zeigt.

`?leicht` und `?voll` an der Adresse erzwingen die Fassung der Modelle.

three.js steht unter der MIT-Lizenz, die Schrift VT323 unter der SIL Open Font License, siehe `windows/LIZENZEN.txt`.
