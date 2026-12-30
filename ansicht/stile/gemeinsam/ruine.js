// Große Ruinen in den Grafikstilen. Die Bauteile kommen aus ruinen.js, das Netz aus stadtbau.js, der Stil gibt nur Stoff und Farben dazu.
import * as T from 'three';
import { SCHNITT } from '../../ruinen.js';

/** Farben der Bauteile, die weder Putz noch Ziegel sind. Reihenfolge wie das Merkmal art aus stadtbau.js ab 2 */
const ARTEN = ['rost', 'dunkel', 'kran', 'stahl'], zahl = v => v.toFixed(4);
const vor = (s, stelle, code) => s.replace(stelle, code + '\n' + stelle), nach = (s, stelle, code) => s.replace(stelle, stelle + '\n' + code);

/**
 * Macht aus dem Mauerstoff des Stils (Haken mauer) den Stoff für ein Ruinennetz.
 *   farben     { rost, dunkel, kran, stahl }: je ein GLSL-Ausdruck für die Farbe. putz darf dazu, wenn die Farbe des Mauerstoffs im Boden der Stadt unterginge
 *   vertex     Zusatz im Vertexshader: vM (Ort auf der Wand in Weltmaß, unten 0) ist schon gesetzt, seite.xy läuft je Fläche von 0 bis 1
 *   einrasten  wie die gleichnamige Angabe im Gerüst, dann rückt jedes Gebäude als Ganzes auf einen Rasterpunkt
 */
export function ruinenStoff(m, { farben, vertex = '', einrasten = false }, haeuser) {
  const alt = m.onBeforeCompile, key = m.customProgramCacheKey(), n = haeuser.length, ort = { value: haeuser.map(h => new T.Vector3(h.x, h.y0, h.z)) };
  m.vertexColors = true; m.customProgramCacheKey = () => key + 'gross' + n;
  m.onBeforeCompile = s => {
    alt(s); s.uniforms.ort = ort;
    s.vertexShader = `#define instanceMatrix mat4(1.)\nattribute float haus,art;attribute vec2 seite;varying float vArt;uniform vec3 ort[${n}];\n` + nach(vor(s.vertexShader, '#include <project_vertex>', `vArt=art;vM=abs(normal.y)>.8?uv+vec2(0.,8.):uv;${vertex}`), '#include <project_vertex>',
      `vKid=.1+.9*fract(sin(haus*78.2+floor(art*.5)*7.7+3.)*437.58);${einrasten ? 'if(rast.x>0.){vec4 ro=projectionMatrix*viewMatrix*vec4(ort[int(haus+.5)],1.);vec2 rs=(ro.xy/ro.w*.5+.5)*rast;gl_Position.xy+=(floor(rs)+.5-rs)/rast*2.*gl_Position.w;}' : ''}`);
    s.fragmentShader = 'varying float vArt;\n' + vor(s.fragmentShader, '#include <alphamap_fragment>', `${farben.putz ? `if(vArt<.5)diffuseColor.rgb=${farben.putz};` : ''}if(vArt>1.5)diffuseColor.rgb=${ARTEN.slice(0, -1).map((a, i) => `vArt<${i + 2}.5?${farben[a]}:`).join('')}${farben.stahl};`);
  };
  return m;
}

/**
 * Ausblenden vor Einheiten: Das Gebäude sinkt auf den Sockel zusammen (Höhe SCHNITT) und zeigt dort eine glatte Schnittfläche. Halbe
 * Durchsicht oder ein Punktmuster ginge in den Bildfiltern der Stile unter und sähe nach Fehler aus. Der Schatten schrumpft mit.
 * Setzt am Netz den Stoff m und den passenden Schattenstoff. Das Netz braucht die Merkmale haus und fuss.
 *   schnitt  GLSL-Ausdruck für die Farbe der Schnittfläche
 *   stufe    > 0: Schnitthöhe rastet auf Vielfache davon ein
 */
export function schneidbar(netz, m, { schnitt, stufe = 0 }, haeuser, fort) {
  const n = haeuser.length, fuss = netz.geometry.attributes.fuss, ort = netz.geometry.attributes.position; let hoch = 0; for (let i = 0; i < ort.count; i++) hoch = Math.max(hoch, ort.getY(i) - fuss.getX(i));
  const an = `float grenzhoehe=mix(${zahl(hoch + .1)},${zahl(SCHNITT)},vWeg);${stufe ? `grenzhoehe=floor(grenzhoehe/${zahl(stufe)}+.5)*${zahl(stufe)};` : ''}if(vWeg>.001&&vHoch>grenzhoehe)discard;`;
  const teile = s => {
    s.uniforms.fort = fort;
    s.vertexShader = `attribute float ${s.vertexShader.includes('attribute float haus') ? '' : 'haus,'}fuss;uniform float fort[${n}];varying float vWeg,vHoch;\n` + nach(s.vertexShader, '#include <begin_vertex>', 'vWeg=fort[int(haus+.5)];vHoch=position.y-fuss;');
    s.fragmentShader = 'varying float vWeg,vHoch;\n' + nach(s.fragmentShader, '#include <clipping_planes_fragment>', an);
  };
  const alt = m.onBeforeCompile, key = m.customProgramCacheKey(), dazu = `schnitt${n},${zahl(hoch)}`;
  m.side = T.DoubleSide; m.shadowSide = T.BackSide; m.customProgramCacheKey = () => key + dazu;
  m.onBeforeCompile = s => { // Rückseiten sieht man nur durch den Schnitt: Sie werden zur Schnittfläche
    alt(s); teile(s); s.fragmentShader = nach(nach(vor(s.fragmentShader, '#include <alphamap_fragment>', `if(!gl_FrontFacing)diffuseColor.rgb=${schnitt};`),
      '#include <normal_fragment_maps>', 'if(!gl_FrontFacing)normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);'), '#include <lights_fragment_end>', 'if(!gl_FrontFacing)gLicht=.8;');
  };
  const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); d.customProgramCacheKey = () => 'tiefe' + dazu; d.onBeforeCompile = teile;
  netz.material = m; netz.customDepthMaterial = d;
}
