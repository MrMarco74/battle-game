#!/usr/bin/env bash
# Baut das Paket zum Weitergeben: ZIP mit Spiel, Docker-Dateien, Startdateien für Windows und Anleitung.
set -euo pipefail
cd "$(dirname "$0")/.."
v=${1:-$(date +%Y-%m-%d)}; z=dist/Battle
rm -rf "$z" "dist/Battle-$v.zip"; mkdir -p "$z/spiel"
cp -r index.html app ansicht regeln daten lib modelle toene musik bilder "$z/spiel/"
sed -i "s#<small>Probefassung</small>#<small>Probefassung $v</small>#" "$z/spiel/app/app.js"
grep -q "Probefassung $v" "$z/spiel/app/app.js"
cp docker/Dockerfile docker/nginx.conf docker/compose.yaml "$z/"
cp docker/windows/*.bat docker/windows/*.txt docker/windows/*.html "$z/"
cp docker/windows/einstellungen.env "$z/.env"
sed -i "s/VERSION/$v/" "$z/ANLEITUNG.html" "$z/FEEDBACK.txt"
sed -i 's/$/\r/' "$z"/*.bat "$z"/*.txt "$z/.env"
sed -i '1s/^/\xef\xbb\xbf/' "$z"/*.txt
if LC_ALL=C grep -nP '[^\x00-\x7F]' "$z"/*.bat; then echo 'Umlaute in einer .bat-Datei' >&2; exit 1; fi
if grep -rlaE '/home/|192\.168\.' "$z"; then echo 'Private Pfade oder Adressen im Paket' >&2; exit 1; fi
(cd dist && zip -qr "Battle-$v.zip" Battle)
ls -lh "dist/Battle-$v.zip" | awk '{print $5,$9}'
