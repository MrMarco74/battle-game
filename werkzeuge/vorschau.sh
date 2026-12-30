#!/usr/bin/env bash
# Legt den aktuellen Stand auf den Vorschau-Server im Heimnetz.
set -euo pipefail
cd "$(dirname "$0")/.."
node werkzeuge/liste.mjs
rsync -a --delete --exclude .git --exclude tests --exclude werkzeuge --exclude windows --exclude dist --exclude doku ./ ~/vorschau/battle/spiel/
# Versionsnummer an alle eigenen Module hängen, sonst mischt der Browser alte und neue Dateien.
v=$(date +%s)
cd ~/vorschau/battle/spiel
sed -i -E "s#((from|import) ?\(?['\"]\.{1,2}/[^'\"?]+\.js)(['\"])#\1?v=$v\3#g" app/*.js ansicht/*.js ansicht/stile/*.js ansicht/stile/gemeinsam/*.js regeln/*.js
sed -i -E "s#((src|href)=\"[^\":?]+\.(js|css))\"#\1?v=$v\"#g" index.html
echo "http://$(hostname -I | cut -d' ' -f1):8098/battle/spiel/"
