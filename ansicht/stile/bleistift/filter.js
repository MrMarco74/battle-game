// Lichtrechnung und Bildfilter des Bleistifts: Aus Grautönen werden Strichlagen, aus bunten Flächen Buntstift.
// Alle Striche hängen an der Welt: Eine Lage ist eine Schar schräger Ebenen, die die Dinge schneidet. So laufen die Linien um jede Form herum.
import * as T from 'three';
import { zufall } from '../gemeinsam/grund.js';
import { KOPF, AUS } from '../gemeinsam/filter.js';

/**
 * Shaderblock für tauscheShader. Heraus kommt kein Licht, sondern der Ton auf dem Papier (1 weiss, 0 schwarz), bei Einheiten der Buntstift dazu.
 * gKante: xy Normale in der Welt (x und z), b Kennzahl, a beim Boden die Stärke gezeichneter Striche (gDirekt). gDirekt + 2 heisst: Ton verwischt statt schraffiert
 */
export const STOFF = `{ bool figur = metalness > .5, boden = roughness < .3; vec3 a = diffuseColor.rgb, nw = inverseTransformDirection(normal, viewMatrix); float l = smoothstep(.04, .62, gLicht), h = .55;
  #ifdef USE_MAP
    h = pow(dot(sampledDiffuseColor.rgb, vec3(.3, .55, .15)), .45);
  #endif
  if (figur) { a = diffuse / max(diffuse.r, max(diffuse.g, diffuse.b)); a = mix(a, vec3(.34), smoothstep(.3, .14, h) * .85) * mix(.55, 1., l) * mix(.82, 1., smoothstep(.2, .5, h)); }
  else {
    #ifdef USE_MAP
      a = vec3(mix(.45, 1., smoothstep(.12, .5, h)));
    #else
      a = vec3(a.g);
    #endif
    a *= mix(boden ? .5 : .46, 1., l);
  }
  outgoingLight = a + totalEmissiveRadiance; gKante = vec4(nw.xz * .5 + .5, boden ? step(1.5, gDirekt) * .0165 : figur ? vKid * .38 + .6 : vKid * .42 + .06, gDirekt - step(1.5, gDirekt) * 2.); }`;

/** Rauschen als Bild, nahtlos: r Papierzahn, g und b Zittern der Hand, a Druck. Ein Zugriff ersetzt ein Dutzend Rechnungen im Filter */
export function rauschbild(n = 256) {
  const rn = zufall(77), D = new Uint8Array(n * n * 4);
  const feld = z => { const G = Array.from({ length: z * z }, rn), k = n / z; return (x, y) => { const a = x / k, b = y / k, i = a | 0, j = b | 0, g = v => v * v * (3 - 2 * v), u = g(a - i), v = g(b - j), p = (c, d) => G[(d % z) * z + c % z]; return (p(i, j) * (1 - u) + p(i + 1, j) * u) * (1 - v) + (p(i, j + 1) * (1 - u) + p(i + 1, j + 1) * u) * v; }; };
  const K = [[[128, .55], [64, .3], [32, .15]], [[11, .7], [23, .3]], [[13, .7], [21, .3]], [[7, .6], [17, .4]]].map(L => L.map(([z, w]) => [feld(z), w]));
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++) for (const L of K) D[i++] = Math.max(0, Math.min(255, ((L.reduce((s, [f, w]) => s + f(x, y) * w, 0) - .5) * 1.35 + .5) * 255));
  const t = new T.DataTexture(D, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}

/** drall: Drehung der Einzelansicht (cos, sin), damit die Striche auf dem Modell bleiben. rand: 1 = Strich läuft zum Bildrand aus */
export const filter = spar => KOPF + `uniform mat4 zurueck;uniform sampler2D farben;uniform vec2 drall,ganzPx;uniform float stufe;
vec3 nw(vec4 k){vec2 n=k.xy*2.-1.;return vec3(n.x,sqrt(max(0.,1.-dot(n,n))),n.y);}
// Rauschen, das beim Zoomen gleich grob bleibt: zwei Stufen, dazwischen wird geblendet
vec4 rau(vec2 q,float e){float o=log2(e),i=floor(o),k=exp2(-i)*.5/256.;return mix(texture2D(farben,q*k),texture2D(farben,q*k*.5),o-i);}
// Eine Strichlage: Ebenen quer zu a im Abstand von etwa weit Bildpunkten. In der Ferne wird jede zweite Linie dünner, bis sie fort ist, die andere dafür breiter
float lage(vec3 P,vec3 N,vec3 a,float weit,float dicht,float e,float wo){float c=dot(a,N),o=log2(e*weit/sqrt(max(.1,1.-c*c))),i=floor(o),f=o-i,S=exp2(i),l=dot(P,a)/S+wo*e/S,n=floor(l+.5),g=mod(n,2.);
  float h=.5*dicht*(g>.5?1.-f:1.+f),w=e/S*.75;return clamp((h-abs(l-n))/w+.5,0.,1.);}
void main(){float s=trenn(gl_FragCoord.xy);if(s<0.)discard;
  vec4 k0=texture2D(tK,vUv);vec3 f=clamp(texture2D(tF,vUv).rgb,0.,1.);float z0=texture2D(tD,vUv).x,d=nah*fern/(fern-z0*(fern-nah));
  vec4 w0=zurueck*vec4(vUv*2.-1.,z0*2.-1.,1.);vec3 P=w0.xyz/w0.w,N=nw(k0);
  // e: Weltmass je Bildpunkt (auf die Bildgrösse bezogen), q: Ort auf dem Papier
  float e=length(zurueck[0].xyz)*2.*px.x*d*gr;vec2 q;
  if(ist>.5)q=vec2(dot(P,normalize(zurueck[0].xyz)),dot(P,normalize(zurueck[1].xyz)));else{vec4 a=zurueck*vec4(0.,0.,-1.,1.),b=zurueck*vec4(0.,0.,1.,1.);vec3 v=b.xyz/b.w-a.xyz/a.w;q=P.xz-P.y*v.xz/v.y;}
  vec4 r=rau(q,e);float gross=texture2D(farben,q*.0031).a;
  if(k0.b>.03){P.xz=mat2(drall.x,drall.y,-drall.y,drall.x)*P.xz;N.xz=mat2(drall.x,drall.y,-drall.y,drall.x)*N.xz;}
  float figur=step(.59,k0.b),flach=step(k0.b,.03),gez=smoothstep(.4,.6,k0.x+k0.y),strich=flach*gez*k0.a,direkt=flach*(1.-gez)*k0.a;
  vec3 blatt=mix(vec3(.945,.932,.89),vec3(.7,.71,.735),wert)*(.955+.09*r.r)*(.985+.03*gross);
  float mx=max(f.r,max(f.g,f.b)),mn=min(f.r,min(f.g,f.b)),satt=(1.-mn/max(mx,.01))*smoothstep(mix(.1,.02,flach),mix(.35,.16,flach),(mx-mn)/max(mx,.01)),wisch=flach*step(.01,k0.b)*step(k0.b,.022);

  // Umrisse: zweimal gezogen, jedes Mal etwas daneben. hof: ausradierter Rand um Einheiten
  vec2 zit=(r.gb-.5)*vec2(5.);float l1=0.,l2=0.,hof=0.,tief=clamp(.05/e,.55,1.15),aus=clamp(.035/e,.4,1.),klein=smoothstep(.013,.024,e)*figur; // kleine Einheiten: innen weniger Striche, damit die Farbe trägt
  int nj=${spar ? '1' : 'stufe>0.?1:2'},na=${spar ? '6' : 'stufe>0.?6:8'},nh=${spar ? '4' : 'stufe>0.?4:8'};for(int j=0;j<nj;j++){float jf=float(j);vec2 u=vUv+(j==0?zit:vec2(-zit.y,zit.x)*1.25+.9)*px*gr*tief;vec4 k=texture2D(tK,u);float t=ld(u),l=0.;vec3 n=nw(k);
    for(int i=0;i<na;i++){float w=(float(i)+jf*.5)*(na==6?1.0472:.7854);vec2 v=u+vec2(cos(w),sin(w))*px*gr*tief*(1.2-.25*jf);vec4 b=texture2D(tK,v);float y=ld(v),id=step(.02,abs(b.b-k.b));
      l+=max(id,step(.34+t*.004,abs(y-t))*(1.-ist*step(b.b+k.b,.01)))*step(y,t+.07)*step(b.a*step(b.b,.03),.4);if(k.b>.05)l+=(1.-id)*.55*(1.-.6*klein)*smoothstep(.2,.5,1.-dot(nw(b),n));}
    l*=(1.-.45*klein)/float(na);if(j==0)l1=l;else l2=l;}
  for(int i=0;i<nh;i++){float w=float(i)*(nh==4?1.5708:.7854)+.4;hof+=step(.59,texture2D(tK,vUv+vec2(cos(w),sin(w))*px*gr*4.4*tief).b);}hof=min(1.,hof*(nh==4?.5:.34))*(1.-figur);

  // Ton: Nachts liegt über allem eine dichte Lage, Einheiten bleiben hell
  float grau=(1.-mx)*(1.-.85*satt*flach);grau=mix(grau,1.-(1.-grau)*mix(1.,mix(.8,.57,flach),wert),1.-figur);grau*=1.-hof*(1.-direkt)*mix(.75,.6,wert);
  float radier=smoothstep(.6,.72,texture2D(farben,vec2(q.x*.6+q.y,q.y*2.4-q.x)*.0042).g)*flach;grau*=1.-.4*radier;
  float neig=(fract(k0.b*7.3)-.5)*step(.03,k0.b)*1.1,wob=(r.g-.5)*mix(5.,3.,flach);if(ist>.5&&P.y<.2)grau*=mix(1.,smoothstep(-26.,-8.,P.z),flach*(1.-wert));vec3 a1=normalize(vec3(-.55,.75,.35)),a2=normalize(vec3(.72,.6,.32));a1.xz=mat2(cos(neig),sin(neig),-sin(neig),cos(neig))*a1.xz;
  float druck=.62+.76*r.a,zahn=r.r,weit=ist*flach*smoothstep(11.,24.,d);
  float s1=lage(P,N,a1,mix(7.2,4.9,flach),smoothstep(.03,.55,grau)*.66*druck,e,wob),s2=grau>.3?lage(P,N,a2,7.,smoothstep(.32,.85,grau)*.62*druck,e,wob+3.):0.;
  float kohle=(1.-(1.-s1*.62)*(1.-s2*.6))*(1.-.85*wisch)*mix(1.,.62,wert*flach);kohle=max(kohle*smoothstep(-.25,.5,.62-zahn+grau*.55),smoothstep(.7,1.,grau)*(.62+.3*zahn));
  kohle=mix(kohle,grau*.42,weit*.85); // zum Horizont hin wird der Ton gewischt, sonst bilden die gestauchten Striche Ringe
  vec3 graphit=mix(vec3(.17,.17,.195),vec3(.1,.1,.125),wert),c=blatt;c=mix(c,c*mix(vec3(1.),vec3(.96,.97,1.),figur)+figur*.18*wert,1.);
  c*=1.-grau*mix(mix(.36,.62,max(wisch,wert*.35)),.3,figur)*(.8+.4*r.a);
  // Buntstift: satte Grundlage, darüber Striche
  vec3 fn=f/max(mx,.01),ton=pow(fn,vec3(mix(.5,2.4,flach)))*(1.-.3*smoothstep(.6,1.,fn.g)*(1.-flach));float b1=satt>.02?lage(P,N,a1.zyx,5.4,.6+.3*druck,e,wob*1.2):0.;c*=mix(vec3(1.),ton,satt*mix(.62,.95,b1)*(1.1-.3*zahn));
  c=mix(c,graphit,kohle*mix(.86,.6-.2*klein,figur));
  // gezeichnete Striche des Bodens, dann Umrisse
  c=mix(c,graphit,strich*(1.-.5*radier)*(1.-hof*.5)*clamp(1.35-zahn*.75,0.,1.)*.92);
  float frei=1.-smoothstep(.4,.8,direkt);
  c=mix(c,mix(vec3(.1,.1,.125),vec3(.03,.03,.05),wert),max(smoothstep(.04,.5,l1)*(.7+.4*r.a),smoothstep(.06,.55,l2)*.5*smoothstep(.25,.6,r.a))*frei*clamp(1.25-zahn*.5,0.,1.)*mix(.75,1.,aus)*(1.-figur*mix(.5,.15,aus)));
  c=mix(c,min(vec3(1.),blatt*mix(1.,1.32,wert))*mix(vec3(1.),pow(f,vec3(mix(.64,.56,wert))),.94)*(1.05-.12*zahn),smoothstep(.36,.95,direkt)*(1.-smoothstep(.97,1.,direkt)*.06));
  // Zweikampf und Einzelansicht sind je ein Blatt: Der Strich läuft zum Rand aus, oben sitzt die Bindung
  if(ist>.5){vec2 b=gl_FragCoord.xy/gr,B=ganzPx/gr,v=min(b,B-b);vec4 k=texture2D(farben,b/256.*.7);float rand=min(v.x,v.y)+(k.g-.5)*16.+(texture2D(farben,vec2((b.x+b.y)*.004,(b.x-b.y)*.0002)).r-.5)*22.;c=mix(blatt,c,smoothstep(12.,20.,rand));
    if(s<9.*gr){float t=s/gr+(k.b-.5)*3.;c=t<5.?blatt:mix(c,graphit,(1.-smoothstep(5.6,7.,t))*(.75+.3*k.r));}
    float ob=B.y-b.y;if(ob<26.){float x=mod(b.x,34.)-17.;c=mix(c,vec3(.2,.2,.22),1.-smoothstep(4.2,5.4,length(vec2(x,ob-15.))));c=mix(c,vec3(.12)+.62*smoothstep(-2.,1.,1.2-abs(x+.5)),(1.-smoothstep(1.9,2.7,abs(x)))*step(ob,16.));}}
  gl_FragColor=vec4(c*c*(c*.305+.682)+c*.0125,1.);${AUS}}`;
