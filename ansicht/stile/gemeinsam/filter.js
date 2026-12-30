// Bausteine für die Bildfilter.
import * as T from 'three';

/** Eingang jedes Bildfilters: tF Farbe, tK Kante (Normale xy, Kennzahl b, Sperre a), tD Tiefe. ld: Abstand zur Kamera, trenn: Abstand zur Trennlinie im Zweikampf */
export const KOPF = `uniform sampler2D tF,tK,tD;uniform float nah,fern,gr,seite,wert,zeit,ist;uniform vec2 px,aufl,ecke,versatz;uniform vec4 schnitt;varying vec2 vUv;
float ld(vec2 u){return nah*fern/(fern-texture2D(tD,u).x*(fern-nah));}
float trenn(vec2 p){return seite==0.?1e4:dot(p-schnitt.xy,schnitt.zw)*seite;}
`;
/**
 * ebene: Ort des Bildpunkts in der Kartenebene, damit Muster an der Karte hängen statt am Bildschirm. korn: Rauschen, das beim Zoomen immer
 * gleich grob bleibt (s Weltmass je Bildpunkt, weit Korngrösse in Bildpunkten). nrm: Normale aus der Kante. Braucht ns()
 */
export const EBENE = `uniform mat4 zurueck;
vec2 ebene(vec2 u){vec4 a=zurueck*vec4(u*2.-1.,-1.,1.),b=zurueck*vec4(u*2.-1.,1.,1.);a/=a.w;b/=b.w;return mix(a,b,(.3-a.y)/(b.y-a.y)).xz;}
float korn(vec2 q,float s,float weit){float o=log2(s*weit),i=floor(o),k=exp2(-i);return mix(ns(q*k+17.3),ns(q*k*.5+17.3),o-i);}
vec3 nrm(vec4 k){vec3 n=vec3(k.xy*2.-1.,0.);n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));return n;}
`;
export const AUS = '\n#include <colorspace_fragment>\n';

/** Farbtafel aus Farben mit drei oder sechs Stellen */
export const farbtafel = L => L.map(h => { const s = h.length === 3 ? [...h].map(c => parseInt(c, 16) / 15) : [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return new T.Vector3(...s); });
/** Nächste Farbe der Tafel */
export const naechste = n => `uniform vec3 farben[${n}];vec3 naechste(vec3 c){vec3 b=farben[0];float m=9.;for(int i=0;i<${n};i++){vec3 d=c-farben[i];float g=dot(d*d,vec3(.9,1.5,.75));if(g<m){m=g;b=farben[i];}}return b;}\n`;
export const GAMMA = 'vec3 srgb(vec3 c){return pow(clamp(c,0.,1.),vec3(1./2.2));}\n';

/** Hartes Vergrössern um einen ganzzahligen Faktor, dazu Trennlinie, Rahmen und Bildzeilen */
export const vergroessern = amiga => KOPF + `uniform float faktor;uniform vec2 ganz;
float kante3(float a,float b){return a<1.?0.:a<2.?1.:a<b-2.?2.:a<b-1.?3.:4.;}
vec3 metall(float s){return s<.5?vec3(.07,.07,.13):s<1.5?vec3(.93,.93,.87):s<2.5?vec3(.6):s<3.5?vec3(.33):vec3(.07,.07,.13);}
void main(){vec2 g=floor((gl_FragCoord.xy-ecke)/faktor);vec2 b=ecke+(g+.5)*faktor;float s=trenn(b)/faktor;if(s<0.)discard;
  vec3 f=texelFetch(tF,ivec2(g),0).rgb;` + (amiga ? `
  if(s<3.)f=metall(seite<0.?(s<1.?2.:s<2.?1.:0.):(s<1.?2.:s<2.?3.:0.));
  vec2 v=floor(gl_FragCoord.xy/faktor),m=floor(ganz/faktor);float r=min(min(v.x,m.x-v.x),min(v.y,m.y-v.y));
  if(r<6.){bool ho=r==m.y-v.y||r==v.x;f=r<1.?(ho?vec3(.93,.93,.87):vec3(.33)):r<4.?vec3(.6):r<5.?(ho?vec3(.33):vec3(.93,.93,.87)):vec3(.07,.07,.13);
    if(r>=1.&&r<4.){vec2 q=mod(v,vec2(40.));if((r==2.)&&(q.x<1.||q.y<1.))f=vec3(.2,.2,.27);}}
  float z=fract((gl_FragCoord.y-ecke.y)/faktor);f*=z<1./faktor?.8:1.04;` : `
  if(s<3.)f=s<2.?vec3(1.):vec3(.08,.07,.12);`) + `
  gl_FragColor=vec4(f,1.);}`;
