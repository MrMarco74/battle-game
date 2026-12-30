#!/usr/bin/env bash
# Kopiert die im Spiel benutzten Modelle und Bodentexturen aus battle-assets.
set -euo pipefail
cd "$(dirname "$0")/.."
A=../battle-assets
for n in kundschafter gelaende panzer raketen flak hubschrauber depot \
         spinne jaeger roboter geschuetz abwehr drohne berger \
         ranke roller pflanze sporen peitsche samen herz; do
  cp "$A/entwurf/$n.glb" "$A/entwurf/${n}_leicht.glb" modelle/
done
# Diese bringen ihre Fernfassung schon mit
for n in pionier sturm haubitze leger greifer belagerer landkreuzer schreiter urbaum; do
  cp "$A/entwurf/$n.glb" "$A/entwurf/${n}_leicht.glb" "$A/entwurf/${n}_fern.glb" modelle/
done
# Umgebung wird immer in der leichten Fassung gezeichnet, nur der Bunker auch voll
for n in kiefer kiefer2 laubbaum laubbaum2 busch trockenbusch totbaum stamm fels felsnadel felsplatte pilze ruine bunker fabrik mine zentrum stellung ruestungswerk kernschmiede mutterbaum festung; do cp "$A/entwurf/${n}_leicht.glb" modelle/; done
for n in laubbaum laubbaum2 busch trockenbusch stamm felsplatte zentrum stellung ruestungswerk kernschmiede mutterbaum festung; do cp "$A/entwurf/${n}_fern.glb" modelle/; done
cp "$A/entwurf/sprengkopf.glb" "$A/entwurf/sprengkopf_leicht.glb" modelle/ # liegt nur auf einer Karte, braucht keine Fernfassung
cp "$A"/boden/*.jpg modelle/boden/
du -sh modelle
mkdir -p bilder; cp "$A"/titel/titel_*.jpg bilder/
node werkzeuge/toene.mjs "$A"/toene/fertig
mkdir -p musik; cp "$A"/musik/titel.mp3 "$A"/musik/mission[1-4].mp3 musik/
