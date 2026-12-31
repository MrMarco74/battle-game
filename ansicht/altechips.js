// Ältere Grafikchips (gemessen: Adreno 330) lesen Verbünde (struct) falsch, sobald sie als Parameter an eine
// Funktion gehen oder als Ganzes kopiert werden. Alles Beleuchtete bleibt dann schwarz, ohne Fehlermeldung.
// Deshalb stehen Licht, Material und Ergebnis hier als globale Größen in den Programmen von three.js.
// Gerechnet wird genau dasselbe. Gilt für Richtungslicht und Himmelslicht, andere Lampen hat das Spiel nicht.
import * as T from '../lib/three.module.js';

export function ohneVerbuende(t) {
  return t
    // Funktionsköpfe
    .replace(/(?:const in|inout) (?:IncidentLight directLight|\w+Material material|ReflectedLight reflectedLight)\s*,\s*/g, '')
    .replace(/,\s*(?:const in|inout) (?:IncidentLight directLight|\w+Material material|ReflectedLight reflectedLight)\s*(?=\))/g, ' ')
    // Aufrufe
    .replace(/\(\s*directLight\s*,\s*/g, '( ').replace(/,\s*(?:material|reflectedLight)\s*(?=[,)])/g, ' ')
    // eine globale Größe je Verbund statt der lokalen
    .replace(/^([ \t]*)(IncidentLight directLight|\w+Material material);[ \t]*$/gm, '')
    .replace(/ReflectedLight reflectedLight = ReflectedLight\([^;]*;/g, ['directDiffuse', 'directSpecular', 'indirectDiffuse', 'indirectSpecular'].map(n => `reflectedLight.${n} = vec3( 0.0 );`).join(' '))
    .replace(/struct (IncidentLight|\w+Material|ReflectedLight) \{[^}]*\};/g, (s, n) => `${s}\n${n} ${n === 'IncidentLight' ? 'directLight' : n === 'ReflectedLight' ? 'reflectedLight' : 'material'};`)
    // Lampen direkt aus den Vorgaben lesen
    .replace('getDirectionalLightInfo( directionalLight, directLight );', 'directLight.color = directionalLights[ i ].color; directLight.direction = directionalLights[ i ].direction; directLight.visible = true;')
    .replace('directionalLight = directionalLights[ i ];', '').replace('directionalLightShadow = directionalLightShadows[ i ];', '').replace(/directionalLightShadow\./g, 'directionalLightShadows[ i ].')
    .replace('getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )', 'mix( hemisphereLights[ i ].groundColor, hemisphereLights[ i ].skyColor, 0.5 * dot( geometryNormal, hemisphereLights[ i ].direction ) + 0.5 )');
}
for (const [n, t] of Object.entries(T.ShaderChunk)) T.ShaderChunk[n] = ohneVerbuende(t);
for (const s of Object.values(T.ShaderLib)) s.fragmentShader = ohneVerbuende(s.fragmentShader);
