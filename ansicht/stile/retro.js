// Grafikstil „Retro 2D“: feste Sechseckfelder in Pixelgrafik, eine gemeinsame Farbtafel, metallisches Bedienpult.
// Anders als die übrigen Stile hängt er sich nicht in die 3D-Ansicht ein, sondern bringt Karte und Einzelansicht selbst mit
// (macheStil.ansicht und macheStil.vitrine). Bildtafeln: werkzeuge/retro/, Aufbau: doku/grafikstile.md
import { macheAnsicht } from './retro/ansicht.js';
import { macheVitrine } from './retro/vitrine.js';
import { kacheln, BREIT, PULTBREITE } from './retro/pult.js';
const { blech, dunkel } = kacheln();
const taste = 'border:2px solid;border-color:#a8aeae #2c323a #1c2026 #a8aeae;box-shadow:0 0 0 2px #06070a;border-radius:0;background:#545c64;color:#f4eed8;text-shadow:1px 1px 0 #06070a';

export const kleid = {
  variablen: { '--dunkel': '#1c2026', '--hell': '#f4eed8', '--matt': '#d2c082', '--akzent': '#facc4c', '--A': '#58a0f4', '--B': '#ee6a48', '--schrift': 'Terminal,ui-monospace,monospace', '--radius': '0', '--radius-gross': '0', '--auf-akzent': '#1c1408', '--text': '#e2dcc6', '--leise': '#b6ae9c', '--knopf': '#545c64', '--feld': '#0e1014', '--eingabe': '#0e1014', '--linie': '#06070a', '--leiste': '#46423c', '--schleier': '#06070ab0', '--balken': '#0e1014', '--vitrine': '#46423c' },
  css: `
html,body{font-size:19px;line-height:1.2}#feld{background:#06070a}
header,footer{background:${blech};background-size:192px;image-rendering:pixelated;box-shadow:inset 0 2px 0 #96907f,inset 0 -2px 0 #302c28}
header{border-bottom:2px solid #06070a;box-shadow:inset 0 2px 0 #96907f,inset 0 -4px 0 var(--seite)}footer{border-top:2px solid #06070a}
header>div{text-shadow:2px 2px 0 #06070a}#lage{color:var(--hell)}#bps{font-size:16px}
#info{font-size:18px;color:#a6de52;background:#0a120c;border:2px solid;border-color:#0e1014 #a8aeae #a8aeae #0e1014;padding:6px 8px}#info b{font-size:20px;color:#facc4c}
button{${taste};font-size:19px;font-weight:400;line-height:1.05;margin:2px}button:active{border-color:#1c2026 #a8aeae #a8aeae #1c2026;background:#3e464e}
button.haupt{background:#c4821e;border-color:#facc4c #6a3c14 #6a3c14 #facc4c;color:#1c1408;text-shadow:1px 1px 0 #facc4c80}button.klein{font-size:17px;border:2px solid;border-color:#a8aeae #2c323a #1c2026 #a8aeae}
button:disabled{opacity:1;color:#8a9094;background:#3a4048;text-shadow:none}
#schritte span{border-radius:0;font-size:16px;border:2px solid;border-color:#0e1014 #96907f #96907f #0e1014;background:#0e1014}#schritte .jetzt{background:#c4821e;color:#1c1408;font-weight:400;text-shadow:none}
#menue{margin:-4px -6px -4px 0}
#blatt{background:${dunkel};background-size:128px;image-rendering:pixelated}#blatt.durch{background:#06070ab8}#blatt.durch>div{background:${blech};background-size:192px;border:2px solid #06070a;box-shadow:inset 0 0 0 2px #96907f,0 0 0 2px #6c747a,0 0 0 4px #06070a;text-shadow:1px 1px 0 #06070a}
#blatt h1,#blatt h2,#blatt h3{font-weight:400;text-shadow:2px 2px 0 #06070a}#blatt h2{font-size:32px}#blatt h3{font-size:23px;color:#d2c082}#blatt dt{font-size:18px}#blatt b{font-weight:400;color:#facc4c}#blatt button.haupt b{color:inherit}
#blatt dd{border-radius:0;border:1px solid #06070a;background:repeating-linear-gradient(90deg,#1c2026 0 8px,#0e1014 8px 10px)}#blatt dd i{opacity:1;background:repeating-linear-gradient(90deg,var(--seite) 0 8px,#0e1014 8px 10px)}#blatt dd span{text-shadow:none;background:#0e1014;color:#f4eed8;padding:0 5px;font-size:17px}
#blatt ul.wege{font-size:18px}#vitrine{border-radius:0;height:min(46vh,380px);background:#46423c}.karten b{font-size:22px}.welt,.ansage,#blatt input{border-radius:0}.reihe.unten{background:#1c2026}
.lagebild,.bildnis{display:none!important}
@media(max-width:600px) and (orientation:portrait),(max-height:500px){
#info{padding:1px 6px;font-size:16px;line-height:18px}#info .kurz b{font-size:18px}#info>button.klein{font-size:16px}#knoepfe button{font-size:18px}#runde,#material{font-size:20px}#schritte span{font-size:14px;line-height:14px}#genau{font-size:18px}
#info>.text{color:#a6de52;background:#0a120c;font-size:18px}#kopf>#schritte{margin-bottom:7px}
}
@media${BREIT}{
#feld,header{right:${PULTBREITE}px}
#feld .lagebild,#feld .bildnis{display:block!important;position:fixed;right:0;width:${PULTBREITE}px;image-rendering:pixelated;touch-action:none}
#feld .lagebild{top:0;height:252px;cursor:crosshair}#feld .bildnis{top:252px;height:192px}
footer{left:auto;right:0;top:444px;bottom:0;width:${PULTBREITE}px;transform:none;border-radius:0;padding:14px;display:flex;flex-direction:column;overflow:auto;border:2px solid #06070a}
#info{flex:0 1 auto;min-height:110px;overflow:auto}#knoepfe{flex-wrap:wrap;margin-top:auto;padding-top:10px}#knoepfe button{flex:1 1 122px;min-height:44px}
}`,
};

/** Wird die 3D-Ansicht trotzdem gebaut (etwa für einen Film), bleibt sie unverändert */
export function macheStil() { return null; }
macheStil.ansicht = macheAnsicht; macheStil.vitrine = macheVitrine;
