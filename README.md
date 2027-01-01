<p align="center"><img src="doku/schriftzug.jpg" alt="Battle: Iron Bloom" width="640"></p>

# Battle: Iron Bloom

Rundenstrategie auf Sechseckfeldern, kostenlos, ohne Werbung und ohne Käufe. Menschen gegen Maschinen,
und dazwischen die Pflanzen. Du spielst gegen den Computer (drei Stärken) oder zu zweit, an einem Gerät oder per Fernpartie.
In jeder Rundenhälfte bewegt die eine Seite, die andere greift an. Beide planen verdeckt, dann läuft alles zusammen ab.

**[Jetzt im Browser spielen](https://battle-ironbloom.de/spielen/)**, am Rechner oder am Handy, auf Deutsch oder Englisch.

![Gefecht zwischen Felsen und Wüste](doku/kampf.jpg)

Bilder, Trailer, [Anleitung](https://battle-ironbloom.de/anleitung.html) und [Entstehung](https://battle-ironbloom.de/entstehung.html): [battle-ironbloom.de](https://battle-ironbloom.de)

## Warum es das gibt

<img src="doku/slop-game.png" alt="Slop Game: Ein Schwein mit Headset und Controller in einer Kiste voll Schlamm" width="300" align="right">

Tja... alle reden über Slop-Games. Also Spiele, die jemand mit KI in Rekordzeit zusammenrührt
und dann ins Netz kippt. Ich wollte selber ausprobieren, wie schnell man so ein Ding herstellen kann.

Die Antwort: Sehr schnell. Erschreckend schnell.

Battle ist mein altes Spiel aus den 90ern. Auf dem Amiga habe ich fast 2 Jahre gebraucht, und
zwar nur für die Basics. Ein Stück der [Hintergrundgeschichte](https://familie-frischkorn.de/posts/2011-01-01-battle-ein-altes-spieleprojekt-von-1999.html)
steht in meinem Blog. Mit KI war die ganze Kampagne in weniger als einem Tag drin:

- **Auf der Uhr:** knapp 20 Stunden vom ersten Satz bis zur fertigen Kampagne
- **Davon gearbeitet:** rund 13 Stunden, der Rest war Pause
- **Tokens:** rund 135 Millionen. Davon hat die KI rund 127 Millionen nur wieder und wieder gelesen, geschrieben hat sie gut 1,1 Millionen

Man kann mit KI heute also sehr schnell Spiele erzeugen. Ob die was taugen? Das muss jeder für sich selber entscheiden.

Die ganze Geschichte mit mehr Bildern steht im Blogpost
[Battle: Wie schnell baut man eigentlich ein Slop-Game?](https://familie-frischkorn.de/posts/2026-12-27-battle-slop-game-in-einem-tag.html)

<br clear="right">

## Was drin ist

- **Kampagne:** 42 Missionen in 5 Akten auf einer Weltkarte, davon 26 Pflichtmissionen und 16 Nebenkämpfe, mit Erfahrung, Forschung und Filmen. Ein ganzer Akt spielt auf dem Meer.
- **Einzelkarten:** Zwei Täler, Der Abhang, Verseuchte Senke, Inselmeer und Kronwerk
- **44 Einheiten:** 18 Menschen, 18 Maschinen, 8 Pflanzen. Die Pflanzen kannst du auf der Karte Kronwerk selbst führen.
- **Schiffe und Flugzeuge:** in Akt 4 der Kampagne und auf Inselmeer, siehe [Der Meeres-Akt](doku/meer.md)
- **Große Waffen:** drei [Weltraumwaffen](doku/weltraumwaffen.md) und drei [Sondereinheiten](doku/sondereinheiten.md)
- **Taktik:** Nebel des Krieges, Tag und Nacht, Stellungen, Satelliten, Fabriken, Bergwerke und Transport
- **Zehn Grafikstile:** von Voxel bis Bleistift. Retro 2D kommt ohne 3D aus und läuft auch auf schwachen Geräten.
- **Ohne Netz:** Der Browser legt rund 50 MB ab, danach geht es auch offline.

Noch nicht drin: Live-Partien über einen Server.

| | |
|---|---|
| ![Weltkarte der Kampagne](doku/weltkarte.jpg) | ![Gefecht in der zerstörten Stadt](doku/stadt.jpg) |
| ![Seegefecht im geteilten Bild](doku/seeduell.jpg) | ![Wolframstäbe schlagen ein](doku/staebe.jpg) |

Auf drei Einzelkarten beginnen die Seiten abwechselnd eine Runde: [Wer die Runde beginnt](doku/rundenbeginn.md).

## Fernpartie: zu zweit wie früher per Post

Zwei Leute spielen auf zwei Rechnern, auch zeitversetzt und ohne Spielserver. Beide wählen denselben Ordner,
den Syncthing, Nextcloud oder etwas Ähnliches abgleicht. Battle legt dort nur kleine Zugdateien ab, verschlüsselt mit einem
Partiecode, den man dem Mitspieler einmal schickt. Sobald beide Pläne da sind, rechnet jedes Gerät die Phase selbst aus
und vergleicht eine Prüfsumme der Stellung.

- Geht nur in Chrome oder Edge am Rechner, über HTTPS oder `localhost`. Firefox, Safari und Handys können keine Ordner freigeben.
- Lässt sich der andere Zeit, kann man ihn anstupsen. Auf Wunsch meldet sich dabei sein Handy über die App ntfy:
  Dann läuft der Spruch, und nur der, unverschlüsselt über den öffentlichen Dienst ntfy.sh.
- Beide brauchen dieselbe Fassung von Battle.

## Herunterladen und Android

- **Windows und Linux:** Die aktuellen Pakete gibt es auf [battle-ironbloom.de](https://battle-ironbloom.de), je knapp 900 MB. Windows bringt ein Setup-Programm mit, Linux ein Installationsskript. Die Windows-Fassung ist noch nicht auf einem Windows-Rechner getestet, also auf eigenes Risiko.
- **Android:** Eine App für den Play Store ist in Arbeit. Dafür suche ich [Tester](https://battle-ironbloom.de/android.html).
- Die ZIP-Dateien an den GitHub-Releases sind ältere Probefassungen.

## Aufbau

In diesem Repo liegt die Browserfassung.

- `regeln/` Regelkern, reine Funktionen ohne Browser, Uhr oder Zufall
- `regeln/bot.js` Computergegner, sieht nur die offene Stellung und rechnet mit dem Regelkern
- `daten/` Einheiten, Gelände, Karten
- `ansicht/` 3D-Darstellung mit three.js r170 aus `lib/`
- `ansicht/stile/` wählbare Grafikstile, siehe [Einen Grafikstil bauen](doku/grafikstile.md)
- `app/sprachen/` englische Texte, siehe [Englische Fassung](doku/englisch.md)
- `app/` Bedienung, Übergabe, Spielstände, Aktualisieren
- `app/fern.js`, `app/fernspiel.js` Fernpartie: Dateiformat und Verschlüsselung, Oberfläche
- `sw.js`, `sw-liste.js`, `manifest.json` Installation als App und Spielen ohne Netz
- `doku/` Bilder für diese README und Texte zu einzelnen Themen, auch [Bauwahl des Computergegners](doku/bauwahl.md), [Straßennetz](doku/strassennetz.md) und [Große Ruinen](doku/grosse_ruinen.md)
- `modelle/`, `toene/`, `bilder/` Kopien aus `battle-assets`, geholt mit `werkzeuge/modelle_holen.sh`

Kein Bauschritt, keine Pakete: Der Ordner wird so ausgeliefert, wie er ist.

    node --test tests/        Regeltests
    node werkzeuge/turnier.mjs 40 mittel mittel    Bot gegen Bot, für die Balance
    node werkzeuge/karte.mjs [--bild ORDNER] [Karte]  Karten prüfen, Weglängen und Vorschaubild
    node werkzeuge/liste.mjs  Dateiliste der App erneuern, nach jeder Änderung nötig
    node werkzeuge/relief.mjs  Landschaft der Weltkarte neu malen, wenn sich Küste, Berge oder Wälder ändern (braucht ffmpeg)
    python3 werkzeuge/stilbilder.py standard ORDNER  Prüfbilder aller Szenen, auch je Grafikstil
    blender -b --factory-startup -P werkzeuge/fernmodelle.py -- modelle    Fernmodelle neu erzeugen, wenn sich ein _leicht-Modell ändert
    python3 werkzeuge/neufassungsprobe.py --messen 12  Versionsprüfung im Browser gegen einen eigenen Server
    werkzeuge/vorschau.sh     Stand auf den Vorschau-Server legen
    werkzeuge/paket.sh        Browserfassung als ZIP mit kleinem Python-Server nach dist/ bauen

Als App läuft Battle nur unter HTTPS (zum Testen auf localhost mit `?pwa`). Das ZIP aus `paket.sh`
nutzt das bewusst nicht, damit eine neue ZIP sofort die neue Fassung zeigt.

Nach dem Start fragt das Spiel einmal im Hintergrund `https://battle-ironbloom.de/version.json`
(`{"browser":"2027-01-01d","pc":"2027-01-01"}`), ob es eine neuere Fassung gibt. Verglichen wird
mit `app/version.js`. Der Eintrag `browser` darf dort erst steigen, wenn Seite und ZIP die neue Fassung
schon ausliefern. Abschalten lässt sich das unter Einstellungen.

`?leicht` und `?voll` an der Adresse erzwingen die Fassung der Modelle.

## Herkunft und Lizenzen

Battle ist mit KI entstanden: Der Code kommt von mehreren KI-Modellen, darunter auch lokalen, Bilder und Filme aus ComfyUI,
die Geräusche von ElevenLabs, die Musik von Lyria (Google Gemini),
das Slop-Schwein von Google Gemini. Idee und Entscheidungen
stammen von MrMarco74.

Die Geräusche liegen als eine Datei in `toene/toene.bin`, weil ElevenLabs die Weitergabe nur als Teil des Spiels erlaubt.

three.js steht unter der MIT-Lizenz, die Schrift VT323 unter der SIL Open Font License, siehe `windows/LIZENZEN.txt`.

**Der Code steht unter der [MIT-Lizenz](LICENSE).** Dazu zählen auch die Spieldaten in `daten/`.

Nicht darunter fallen Bilder, Filme, Musik, Geräusche und 3D-Modelle, also `bilder/`, `doku/`, `intro/`,
`modelle/`, `musik/`, `symbole/` und `toene/`. Ansehen und mitspielen ist gern gesehen, für alles Weitere bitte vorher fragen.

**Warum die Medien nicht unter MIT stehen:** Bilder, Filme, Musik und Geräusche sind mit KI-Diensten und KI-Modellen
entstanden, und für die gelten jeweils eigene Bedingungen. MIT würde jedem erlauben, sie beliebig weiterzugeben und zu
verkaufen. Das kann ich nicht für alle zusagen. Sie liegen hier, damit das Spiel vollständig läuft.
