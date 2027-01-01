// Grundlage aller Grafikstile: Farben und Rauschen für Shader, gezeichnete Bilder, Tausch der Lichtrechnung.
import * as T from 'three';
import '../../altechips.js'; // muss vor tauscheShader laufen: Licht, Material und Ergebnis sind danach globale Größen

export const HP = Math.PI / 2;
/** Geländearten in der Reihenfolge der Kennzahlen t1/t2: Ebene, Wald, Gebirge, Sand, Seuche, Wasser, Bauplatz, Ruine, Strasse, Trümmer */
export const ARTEN = 'EWGSV~HRPT';
/** Farbe als vec3 für den Shader */
export const lin = h => { const c = new T.Color(h); return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(4)).join()})`; };

/** hs: Zufallswert je Punkt, ns: weiches Rauschen */
export const RAUSCH = `float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
`;
/** Dasselbe Rauschen ohne Sprünge: RAUSCH kann an einzelnen Zellgrenzen durch Rundung von 1 auf 0 springen, das gibt gerade Kanten in grossen Flächen */
export const RAUSCH_GLATT = RAUSCH.replace('return fract((p.x+p.y)*p.x*7.13);', 'return abs(fract((p.x+p.y)*p.x*7.13)*2.-1.);');
/** Saubere Striche für Bodenbilder, die in der Ferne verblassen statt zu flimmern: ZUG(Abstand, halbe Breite) in Weltmass, braucht vec2 p */
export const STRICHE = `float fw=max(length(fwidth(p))*.62,1e-4);
#define ZUG(d,b) ((1.-smoothstep((b)-fw*.5,(b)+fw*.9,d))*min(1.,(b)*2.4/fw))
`;
export const QUER = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';

/** Rastermass für RASTPUNKT, setzt das Gerüst mit der Angabe einrasten. x = 0: aus */
export const rast = { x: 0, y: 0 };
/** Nach project_vertex: rückt jedes Stück einer Schar (Bäume, Ruinen, Steine) auf einen ganzen Rasterpunkt, damit seine Kanten bei Kamerafahrten nicht flimmern */
const RASTPUNKT = `
#ifdef USE_INSTANCING
  if (rast.x > 0.) { vec4 ro = projectionMatrix * viewMatrix * modelMatrix * vec4(instanceMatrix[3].xyz, 1.); vec2 rs = (ro.xy / ro.w * .5 + .5) * rast; gl_Position.xy += (floor(rs) + .5 - rs) / rast * 2. * gl_Position.w; }
#endif
`;

/** Gezeichnete Leinwand als Bild */
export const bild = (b, h, f) => { const c = document.createElement('canvas'); c.width = b; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
export const zufall = s => () => (s = s * 16807 % 2147483647) / 2147483647;

/**
 * Ersetzt die Lichtrechnung von MeshStandardMaterial. Muss vor dem ersten Renderer laufen und gilt für die ganze Seite:
 * deshalb rufen die Stildateien es beim Laden auf, und ein Wechsel lädt die Seite neu.
 * bias: Unschärfe der Modellbilder (0: wie sie sind) · stoff: Shaderblock, setzt outgoingLight und gKante · sperre: Kante der übrigen
 * flachen Flächen ohne Bild · rest: Zusatz für ebendiese Flächen · einrasten: wie die gleichnamige Angabe im Gerüst
 */
export function tauscheShader({ bias = 0, stoff, sperre = '0.', rest = '', einrasten = false }) {
  const K = T.ShaderChunk;
  K.common += '\nvarying float vKid;\n';
  K.project_vertex += `
{ vec3 ko = modelMatrix[3].xyz;
#ifdef USE_INSTANCING
  ko += instanceMatrix[3].xyz;
#endif
  vKid = .1 + .9 * fract(sin(dot(ko, vec3(12.99, 7.82, 37.7))) * 437.58); }
`;
  if (einrasten) { // einfaches Objekt statt Vector2: Es wird nicht kopiert, alle Stoffe sehen dieselben Werte
    T.ShaderLib.physical.uniforms.rast = { value: rast }; K.common += 'uniform vec2 rast;\n'; K.project_vertex += RASTPUNKT;
  }
  K.fog_pars_fragment = 'layout(location = 1) out highp vec4 gKante;\nfloat gDirekt = 0., gLicht = 0.;\n';
  K.fog_fragment = '';
  if (bias) K.map_fragment = K.map_fragment.replace('vec4 sampledDiffuseColor = texture2D( map, vMapUv );', `#ifdef STANDARD\nvec4 sampledDiffuseColor = texture2D( map, vMapUv, ${bias} );\n#else\nvec4 sampledDiffuseColor = texture2D( map, vMapUv );\n#endif`);
  K.lights_physical_pars_fragment = K.lights_physical_pars_fragment.replace(/#define RE_Direct\s+RE_Direct_Physical/, `
void RE_Direct_Stufen( const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn ) {
  gLicht += saturate( dot( n, directLight.direction ) ) * ( directLight.color.g / max( .001, directionalLights[ 0 ].color.g ) );
}
#define RE_Direct RE_Direct_Stufen`);
  // Der Shaderübersetzer alter Handys (Adreno 330) stürzt am Bodenshader ab, wenn zu viele Zwischenwerte zugleich leben. Deshalb kommt
  // der Schatten zuerst, und das Umgebungslicht von three.js entfällt: outgoingLight wird unten ohnehin ganz neu gesetzt.
  const SCHATTEN = 'getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )';
  const EINER = 'defined( STANDARD ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 1';
  K.clipping_planes_fragment = `
#if ${EINER}
  #ifndef SCHATTENKARTE
    #define SCHATTENKARTE directionalShadowMap[ 0 ]
  #endif
  float schatten0 = receiveShadow ? ${SCHATTEN.replace('directionalShadowMap[ i ]', 'SCHATTENKARTE').replaceAll('[ i ]', '[ 0 ]').replaceAll('directionalLightShadow.', 'directionalLightShadows[ 0 ].')} : 1.;
#endif
` + K.clipping_planes_fragment;
  K.lights_fragment_begin = K.lights_fragment_begin.replace(/^.*getShadow\( directionalShadowMap\[ i \].*$/m, z => `#if ${EINER}\n directLight.color *= directLight.visible ? schatten0 : 1.0;\n#else\n${z}\n#endif`);
  K.lights_physical_pars_fragment = K.lights_physical_pars_fragment.replace(/#define RE_Indirect(Diffuse|Specular)\s+RE_Indirect\1_Physical/g, '');
  K.opaque_fragment = `
#ifdef STANDARD
${stoff}
#else
  #if defined( USE_MAP ) || defined( VORN )
    gKante = vec4(0., 0., 0., diffuseColor.a);
  #else
    gKante = vec4(0., 0., 0., ${sperre});${rest}
  #endif
#endif
` + K.opaque_fragment;
}

/**
 * Üblicher Shaderblock. lack rechnet aus: a (Eigenfarbe) und licht (Farbfaktor). Zur Hand sind figur (Einheit), boden, bild (hat ein
 * Modellbild), diffuse (bei Einheiten die Farbe der Seite), h (Helligkeit im Modellbild), bunt und satt (kräftige Zeichen im Modellbild),
 * gLicht (Sonne nach Schatten, 0 bis 1), hell und dunkel (Farbe im Licht und im Schatten), oben (wie sehr die Fläche nach oben zeigt).
 */
export const stoffBild = lack => `  { bool figur = metalness > .5, boden = roughness < .3, bild = false; vec3 a = diffuseColor.rgb, licht = vec3(1.), satt = vec3(0.); float h = .5, bunt = 0.;
    #ifdef USE_MAP
    { bild = true; vec3 t = sampledDiffuseColor.rgb; float mx = max(t.r, max(t.g, t.b)), mn = min(t.r, min(t.g, t.b)); bunt = smoothstep(.55, .75, (mx - mn) / max(mx, .02)) * smoothstep(.06, .12, mx) * .85; h = pow(dot(t, vec3(.3, .55, .15)), .45); satt = pow(t / max(mx, .02), vec3(1.4)) * min(1., .35 + mx * 3.); }
    #endif
    vec3 hell = directionalLights[0].color, dunkel = hemisphereLights[0].skyColor; float oben = inverseTransformDirection(normal, viewMatrix).y;
    ${lack}
    outgoingLight = (gDirekt > .5 ? a : a * licht) + totalEmissiveRadiance;
    gKante = vec4(normal.xy * .5 + .5, boden ? 0. : figur ? vKid * .38 + .6 : vKid * .42 + .06, gDirekt); }`;
