// Bildfilter der Stile pixel, amiga, indie und bleistift. Eingang: tF Farbe, tK Kante (Normale xy, Kennzahl, Sperre), tD Tiefe.
import * as T from 'three';
import { RAUSCH } from './stil.js';

const KOPF = `uniform sampler2D tF,tK,tD;uniform float nah,fern,gr,seite,wert,zeit,ist;uniform vec2 px,aufl,ecke,versatz;uniform vec4 schnitt;varying vec2 vUv;
float ld(vec2 u){return nah*fern/(fern-texture2D(tD,u).x*(fern-nah));}
float trenn(vec2 p){return seite==0.?1e4:dot(p-schnitt.xy,schnitt.zw)*seite;}
`;
const AUS = '\n#include <colorspace_fragment>\n';

// ---- Farbtafeln, selbst zusammengestellt ----
const PIXELFARBEN = '1c3a3c 1f5c46 2f8a45 5dbb3f a2dd4b dcf27a 3a2430 6e3f36 a8643c d99a4e f5cf72 fff0b0 16204a 1f3f9a 2b6fe0 45aaf5 93e0ff dff8ff 4a1030 94183c dc2f3c ff6a4a ffae7a 14121f 33324a 5c6079 8d93a8 c2c8d2 ffffff 3c2068 7038a8 b060d8 ee9cec 0f5a5c 16947a 3fd0a0 a4f5c8 ffd52e ff9a1f'.split(' ');
// 32 Farben mit vier Bit je Kanal, je eine Tafel für Tag und Nacht
const AMIGATAG = '112 333 555 777 999 bbb eed 031 341 453 574 647 9b7 321 532 753 975 b97 dc9 124 247 36a 59c 9ce 411 822 b43 e75 164 2a7 fb3 749'.split(' ');
const nachtfarbe = (h, i) => { const k = [...h].map(c => parseInt(c, 16)); return i > 18 || i === 6 ? h : [.42, .5, .78].map((f, j) => Math.min(15, Math.round(k[j] * f + (j === 2 ? 1 : 0))).toString(16)).join(''); };
const tafel = L => L.map(h => { const s = h.length === 3 ? [...h].map(c => parseInt(c, 16) / 15) : [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return new T.Vector3(...s); });
export const TAFELN = { pixel: [tafel(PIXELFARBEN), tafel(PIXELFARBEN)], amiga: [tafel(AMIGATAG), tafel(AMIGATAG.map(nachtfarbe))] };
const naechste = n => `uniform vec3 farben[${n}];vec3 naechste(vec3 c){vec3 b=farben[0];float m=9.;for(int i=0;i<${n};i++){vec3 d=c-farben[i];float g=dot(d*d,vec3(.9,1.5,.75));if(g<m){m=g;b=farben[i];}}return b;}\n`;
const GAMMA = 'vec3 srgb(vec3 c){return pow(clamp(c,0.,1.),vec3(1./2.2));}\n';

// ---- pixel: Umriss von genau einem Punkt aussen um jede Figur, dann auf die Farbtafel ----
const PIXEL = KOPF + GAMMA + naechste(PIXELFARBEN.length) + `void main(){
  vec4 k0=texture2D(tK,vUv);float d0=ld(vUv),aussen=0.,innen=0.;
  for(int i=0;i<4;i++){vec2 o=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1),u=vUv+o*px;vec4 k=texture2D(tK,u);float d=ld(u);
    if(k.b>.05&&abs(k.b-k0.b)>.012&&d<d0+.12&&k.a<.4)aussen=1.;
    if(k.b>.05&&abs(k.b-k0.b)<.012&&d<d0-.34)innen=1.;}
  vec3 f=srgb(texture2D(tF,vUv).rgb);
  if(aussen>0.&&k0.a<.6)f=vec3(.08,.07,.12);else if(innen>0.)f*=.52;
  gl_FragColor=vec4(naechste(f),1.);}`;

// ---- amiga: geordnetes Rastern auf 32 Farben, Kupferverlauf ohne Tafel ----
const AMIGA = KOPF + GAMMA + RAUSCH + naechste(32) + `uniform float duell,blitz,faktor;
float bayer(ivec2 p){int x=p.x&3,y=p.y&3,q=x^y;return (float(((q&1)<<3)|((y&1)<<2)|((q&2))|((y&2)>>1))+.5)/16.;}
vec3 zwoelf(vec3 c){return floor(clamp(c,0.,1.)*15.+.5)/15.;}
float balken(float y,float m,float h){return max(0.,1.-abs(y-m)/h);}
vec3 kupfer(float z,float y){ // z: Bildzeile, y: 0 unten bis 1 oben
  vec3 a=mix(vec3(.93,.62,.36),vec3(.35,.25,.5),wert),b=mix(vec3(.55,.3,.42),vec3(.13,.13,.36),wert),c=mix(vec3(.13,.16,.38),vec3(.01,.02,.12),wert);
  vec3 e=duell>.5?(y<.86?mix(a,b,smoothstep(.68,.86,y)):mix(b,c,smoothstep(.86,1.05,y))):mix(vec3(.05,.05,.13),mix(vec3(.2,.13,.3),vec3(.06,.07,.22),wert),.5+.5*sin(y*9.+.6));
  if(duell<.5){float q=mod(z,46.);vec3 t=mod(floor(z/46.),3.)<.5?vec3(.35,.62,.8):mod(floor(z/46.),3.)<1.5?vec3(.85,.5,.3):vec3(.5,.7,.42);float s=balken(q,16.,7.);e=mix(e,t*s+vec3(.7)*pow(s,5.),step(.01,s)*(1.-.45*wert));}
  return zwoelf(e);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 k0=texture2D(tK,vUv);float d0=ld(vUv),aussen=0.;
  for(int i=0;i<4;i++){vec2 o=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1),u=vUv+o*px;vec4 k=texture2D(tK,u);if(k.b>.55&&abs(k.b-k0.b)>.012&&ld(u)<d0+.12&&k.a<.4)aussen=1.;}
  if(k0.r+k0.g>1.98&&aussen<.5){gl_FragColor=vec4(kupfer(float(p.y),vUv.y)+blitz*.3,1.);return;}
  vec3 f=srgb(texture2D(tF,vUv).rgb);if(aussen>.5&&k0.a<.6)f=vec3(.07,.07,.13);else f+=(bayer(p-ivec2(floor(versatz/faktor+.5)))-.5)*.17; // Raster haftet an der Karte, nicht am Bildschirm

  f=naechste(f);gl_FragColor=vec4(zwoelf(f+blitz*vec3(.45,.4,.3)),1.);}`;

/** Hartes Vergrössern um einen ganzzahligen Faktor, dazu Trennlinie, Rahmen und Bildzeilen */
const gross = amiga => KOPF + `uniform float faktor;uniform vec2 ganz;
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

// ---- indie: weiche Schatten in Ecken, dann Unschärfe zum Rand ----
const ECKEN = KOPF + `void main(){float d0=ld(vUv),r=mix(.5,.34,ist)*aufl.y/(d0*.536),o=0.;r=clamp(r,2.,70.);float h=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
  for(int i=0;i<18;i++){float w=float(i)*2.39996+h*6.283,q=r*sqrt((float(i)+.5)/18.);vec2 u=vec2(cos(w),sin(w))*px*q;float a=ld(vUv+u),b=ld(vUv-u),v=d0-(a+b)*.5;o+=smoothstep(.015,.22,v)*(1.-smoothstep(.5,1.4,v));}
  vec4 f=texture2D(tF,vUv);gl_FragColor=vec4(f.rgb*mix(vec3(1.),vec3(.5,.42,.58),min(1.,o/18.*mix(1.6,1.2,ist))),d0);}`;
const LINSE = KOPF + `
float kreis(vec2 u,float d){float a=ist>.5?smoothstep(13.,32.,d)*.75:0.;float y=abs(u.y-.5),x=abs(u.x-.5);return ist>.5?a:smoothstep(.3,.56,y)+.45*smoothstep(.36,.56,x);}
void main(){float s=trenn(gl_FragCoord.xy);if(s<0.)discard;vec4 m=texture2D(tF,vUv);float k=kreis(vUv,m.a)*8.*gr;vec3 f=m.rgb;float n=1.;
  if(k>.4)for(int i=1;i<28;i++){float w=float(i)*2.39996;vec2 u=vUv+vec2(cos(w),sin(w))*px*k*sqrt(float(i)/28.);vec4 q=texture2D(tF,u);float g=ist>.5?step(m.a-2.,q.a):1.;f+=q.rgb*g;n+=g;}
  f/=n;vec2 q=vUv-.5;f*=1.-.32*dot(q,q);f=mix(f,vec3(1.,.985,.95),1.-smoothstep(1.6*gr,3.*gr,s));gl_FragColor=vec4(f,1.);${AUS}}`;

// ---- bleistift: Tonwert wird Schraffur, bunte Anteile werden Buntstift ----
const BLEISTIFT = KOPF + RAUSCH + `
float korn(vec2 p){return .55*ns(p*.9)+.45*ns(p*.43+7.);}
/** Strichlage: deckt je nach dicht (0 bis 1) breiter oder schmaler, mit Druck und Korn */
float lage(vec2 p,float w,float ab,float dicht,float k){vec2 r=vec2(cos(w),sin(w));float l=dot(p,vec2(-r.y,r.x)),t=dot(p,r);l+=(ns(vec2(t*.018,l*.05))-.5)*ab*1.1;float n=floor(l/ab),a=abs(fract(l/ab)-.5)*2.;
  float druck=.55+.45*ns(vec2(t*.03+n*7.3,n*3.1)),b=dicht*1.05;return (1.-smoothstep(b-.32,b+.22,a))*druck*smoothstep(.1,.55,dicht*.9+k-.25);}
float kanten(vec2 u,float rad){vec4 k0=texture2D(tK,u);float d0=ld(u),l=0.;vec3 n0=vec3(k0.xy*2.-1.,0.);n0.z=sqrt(max(0.,1.-dot(n0.xy,n0.xy)));
  for(int i=0;i<8;i++){float w=float(i)*.785398;vec2 v=u+vec2(cos(w),sin(w))*px*rad;vec4 k=texture2D(tK,v);float d=ld(v),id=step(.012,abs(k.b-k0.b));
    l+=max(id,step(.36+d0*.004,abs(d-d0)))*step(d,d0+.07)*step(k.a,.4);
    if(k0.b>.05){vec3 n=vec3(k.xy*2.-1.,0.);n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));l+=.42*(1.-id)*step(.36,1.-dot(n,n0));}}
  return smoothstep(.12,.42,l/8.);}
void main(){float s=trenn(gl_FragCoord.xy);if(s<0.)discard;vec2 p=(gl_FragCoord.xy-ecke-versatz)/gr,b=gl_FragCoord.xy/gr;float k=korn(b*1.15),k2=korn(p);
  vec3 blatt=mix(vec3(.93,.915,.87),vec3(.52,.55,.63),wert)*(.965+.06*k)*(1.-.03*ns(b*.012));
  vec2 z=(vec2(ns(p*.045),ns(p*.045+31.))-.5)*4.2,z2=(vec2(ns(p*.03+63.),ns(p*.03+94.))-.5)*7.;
  vec4 k0=texture2D(tK,vUv);vec3 f=clamp(texture2D(tF,vUv).rgb,0.,1.);
  float mx=max(f.r,max(f.g,f.b)),mn=min(f.r,min(f.g,f.b)),bunt=smoothstep(.12,.4,(mx-mn)/max(mx,.01)),dreh=(floor(k0.b*4.9)-2.)*.22;
  float grau=1.-mix(mx,min(1.,mx*1.12),bunt),g=0.;
  if(grau>.06)g=lage(p,.82+dreh,6.2,smoothstep(.04,.62,grau),k);if(grau>.36)g=max(g,lage(p+3.,-.72+dreh,6.,smoothstep(.34,.85,grau),k)*.92);if(grau>.6)g=max(g,lage(p,1.62+dreh,4.6,smoothstep(.58,1.,grau),k));
  g=max(g,smoothstep(.72,1.,grau)*(.55+.4*k));
  vec3 c=blatt;float satt=(1.-mn/max(mx,.01))*bunt;vec3 ton=f/max(mx,.01);
  float bs=max(lage(p,.52+dreh,4.4,.35+.6*satt,k),.5*satt*(.45+.7*k));c*=mix(vec3(1.),mix(vec3(1.),ton*.94,.95),bs*smoothstep(.05,.5,satt)*1.05);
  c=mix(c,vec3(.17,.17,.2)*mix(1.,.6,wert),g*.8);
  float frei=1.-smoothstep(.5,.8,k0.a),l=kanten(vUv+z*px*gr,1.15*gr)*(.62+.38*ns(p*.06)),l2=kanten(vUv+z2*px*gr,.8*gr)*.42*ns(p*.02+5.);
  c=mix(c,vec3(.11,.11,.14),max(l,l2)*frei*(.62+.42*k));
  c=mix(c,blatt*mix(vec3(1.),f,.9),smoothstep(.3,.95,k0.a)*(1.-smoothstep(.97,1.,k0.a)*.15)*(.75+.35*k));
  // Der Strich läuft zum Blattrand hin aus
  vec2 B=ganzPx/gr,q=min(b,B-b);float rand=min(q.x,q.y)+(ns(b*.035)-.5)*20.+(ns(vec2((b.x+b.y)*.22,(b.x-b.y)*.012))-.5)*16.;c=mix(blatt,c,smoothstep(13.,21.,rand));
  if(s<9.*gr){float t=s/gr+(ns(b*.03)-.5)*2.;c=t<5.?blatt:mix(c,vec3(.13,.13,.16),(1.-smoothstep(5.6,7.,abs(t-.0)))*(.6+.4*k));}
  // Ringbindung am oberen Blattrand
  float ob=B.y-b.y;if(ob<26.){float r=mod(b.x,34.)-17.;float loch=length(vec2(r,ob-15.));c=mix(c,vec3(.12,.12,.15),1.-smoothstep(4.4,5.4,loch));c=mix(c,vec3(.06)+.62*smoothstep(-2.,1.,-abs(r+.5)+1.2),(1.-smoothstep(1.9,2.7,abs(r)))*step(ob,16.));}
  gl_FragColor=vec4(c*c*(c*.305+.682)+c*.0125,1.);${AUS}}`.replace('/** Strichlage: deckt je nach dicht (0 bis 1) breiter oder schmaler, mit Druck und Korn */', '');

export const FILTER = {
  pixel: { erst: PIXEL, dann: gross(false) }, amiga: { erst: AMIGA, dann: gross(true) }, indie: { erst: ECKEN, dann: LINSE },
  bleistift: { dann: BLEISTIFT.replace('varying vec2 vUv;', 'varying vec2 vUv;uniform vec2 ganzPx;') },
};
