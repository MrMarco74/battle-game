# battle-game

Rundenstrategie auf Hexfeldern für den Browser. Menschen gegen Maschinen,
gegen den Computer (drei Stärken) oder zu zweit an einem Gerät. Beide planen verdeckt, danach läuft alles gleichzeitig ab.

Stand: Probefassung mit drei Karten, 14 Einheiten, Fabriken, Minen und Transport.
Noch nicht drin: Pflanzenwesen, Marine, Forschung, Kampagne, Online-Partien,
Installation als App.

## Spielen unter Windows

Das fertige Paket `Battle-<Datum>.zip` hängt an den Releases. Entpacken, `ANLEITUNG.html`
öffnen, `Battle starten.bat` doppelklicken. Gebraucht wird nur Python ab 3.7.

## Aufbau


- `regeln/` Regelkern, reine Funktionen ohne Browser, Uhr oder Zufall
- `regeln/bot.js` Computergegner, sieht nur die offene Stellung und rechnet mit dem Regelkern
- `daten/` Einheiten, Gelände, Karten
- `ansicht/` 3D-Darstellung mit three.js r170 aus `lib/`
- `app/` Bedienung, Übergabe, Speichern
- `modelle/`, `toene/`, `bilder/` Kopien aus `battle-assets`, geholt mit `werkzeuge/modelle_holen.sh`

Kein Bauschritt, keine Pakete: Der Ordner wird so ausgeliefert, wie er ist.

    node --test tests/        Regeltests
    node werkzeuge/turnier.mjs 40 mittel mittel    Bot gegen Bot, für die Balance
    werkzeuge/vorschau.sh     Stand auf den Vorschau-Server legen
    werkzeuge/paket.sh        Windows-Paket nach dist/ bauen

`?leicht` und `?voll` an der Adresse erzwingen die Fassung der Modelle.

three.js steht unter der MIT-Lizenz, siehe `windows/LIZENZEN.txt`.
