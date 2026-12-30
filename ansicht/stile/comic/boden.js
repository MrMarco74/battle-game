// Gezeichnete Böden des Comics: je Geländeart ein Muster aus Farbflächen mit harten Rändern und Tuschestrichen. Dieselben Muster gelten für Karte und Zweikampf.
import { lin } from '../gemeinsam/grund.js';

/** Hilfen für alle Stoffe des Stils, kommt hinter das Rauschen */
export const HILFEN = `
float hart(float a,float b){return smoothstep(-.75,.75,(a-b)/max(fwidth(a),1e-5));}
// Abstand zum Rand eines kantigen Steins je Zelle, aussen positiv. dichte: Anteil der Zellen mit Stein
float stein(vec2 z,float dichte,float saat){vec2 i=floor(z),f=fract(z)-.5;float h=hs(i+saat);if(h>dichte)return 9.;f-=(vec2(hs(i+saat+7.),hs(i+saat+11.))-.5)*.36;float w=hs(i+saat+3.)*6.283,g=.6+.4*hs(i+saat+5.);f=mat2(cos(w),sin(w),-sin(w),cos(w))*f/g;return (max(max(abs(f.x)*.9+abs(f.y)*.3,abs(f.y)*1.15),abs(f.x)*.55+abs(f.y)*.95)-.23)*g;}
// Bogen je Zelle, wie Laub oder Wellen: Abstand zur Linie
float bogen(vec2 z,float hoch){z.x+=.5*mod(floor(z.y),2.);vec2 f=fract(z)-.5;return abs(length(vec2(f.x,(f.y-.5)*hoch+.42))-.46);}
// Büschel aus drei spitzen Halmen, positiv innen
float halm(vec2 z,float dichte,float saat,float n){vec2 i=floor(z),f=fract(z)-.5;if(hs(i+saat)>dichte)return -1.;f-=(vec2(hs(i+saat+7.),hs(i+saat+11.))-.5)*.4;float y=(.16-f.y)/(.3+.14*hs(i+saat+2.)),k=-1.;if(y<0.||y>1.)return -1.;for(float a=-1.;a<=1.;a+=1./n){float r=hs(i+a*3.1+saat+40.);k=max(k,.034*(1.-y/(.65+.35*r))-abs(f.x-a*.1-a*(.13+.08*r)*y*y));}return k;}
`;

/** Vorlauf aller Muster: Striche, grosse Flecken fl. mass vergrössert die Muster im Zweikampf */
export const VORLAUF = `float tu=0.,fl=ns(p*.75+20.)+.35*ns(p*2.6+7.),dfl=max(fwidth(fl),1e-5);
#define FLECK(t) smoothstep(-.75,.75,(fl-(t))/dfl)
#define FLECKRAND(t) (abs(fl-(t))/dfl*fw*1.61)
#define INNEN(d,m) smoothstep(-fw*.7,fw*.7,-(d)/(m))
`;

/** Stein mit Umriss, Glanzseite und Schlagschatten. n: Name, m: Zellen je Längeneinheit */
const STEIN = (m, dichte, saat, hell, dunkel) => `{vec2 z=p*${m};float d=stein(z,${dichte},${saat}),sh=stein(z-vec2(.05,.07),${dichte},${saat}),li=stein(z+vec2(.05,.07),${dichte},${saat});if(min(d,sh)<1.){e=mix(e,e*vec3(.58,.5,.66),INNEN(sh,${m})*(1.-INNEN(d,${m})));e=mix(e,mix(${lin(dunkel)},${lin(hell)},INNEN(li,${m})),INNEN(d,${m}));tu=max(tu*(1.-INNEN(d,${m})),ZUG(abs(d)/${m},.012));}}`;
const HALM = (m, dichte, saat, n = '1.', k = '1.') => `{float g=halm(p*${m},${dichte},${saat},${n});tu=max(tu,smoothstep(-fw*${m}*.5,fw*${m}*.9,g)*min(1.,.06/(fw*${m}))*${k});}`;
/** Kurze Risse und Schraffen entlang einer Linienschar */
const SCHRAFFE = (weg, breit, wo) => `{float y=${weg};tu=max(tu,ZUG(abs(fract(y)-.5)/max(length(vec2(dFdx(y),dFdy(y)))/fw*.88,.01),${breit})*${wo});}`;

export const farben = gruen => ({
  E: gruen ? ['#a5da4c', '#86c83c', '#c6ea6a'] : ['#f4c65e', '#e9ae48', '#ffdd86'], W: gruen ? ['#4fa844', '#3b9040', '#6cbc4a'] : ['#93ac48', '#7a963e', '#b2c056'],
  G: ['#b7b0d0', '#9790ba', '#d6d2ea'], S: ['#ffe092', '#f7cc72', '#fff0ba'], V: ['#a673d8', '#8654bc', '#c79af0'], '~': ['#ffe6a4', '#efc97c', '#fff4cc'],
  H: ['#e2b98a', '#cc9c6c', '#f4d6a8'], R: ['#dcd6e8', '#c2bad6', '#f2eefa'], P: ['#868aae', '#73779c', '#a0a4c4'], T: ['#cfb6a4', '#b89a8a', '#e6d2c0'],
});

/** Muster je Geländeart: zeichnet auf e (Farbe) und tu (Tusche). mitte: Abstand zur Feldmitte, nur auf der Karte */
export const muster = (feld, gruen, karte = true) => {
  const f = farben(gruen)[feld], G = `e=${lin(f[0])};e=mix(e,${lin(f[1])},1.-FLECK(.52));e=mix(e,${lin(f[2])},FLECK(.93));`;
  switch (feld) {
    case 'E': return G + (gruen
      ? `tu=max(tu,ZUG(FLECKRAND(.52),.01)*step(.5,ns(p*1.7+3.))*.55);${HALM('1.7', '.42', '3.')}${HALM('2.9', '.3', '51.', '1.', '.6')}{vec2 z=p*2.3,i=floor(z),g=fract(z)-.5;g-=(vec2(hs(i+61.),hs(i+67.))-.5)*.5;float h=hs(i+71.),d=length(g)-.055;if(h<.09){e=mix(e,h<.045?vec3(1.):vec3(1.,.8,.1),INNEN(d,2.3));tu=max(tu,ZUG(abs(d)/2.3,.007)*.8);}}`
      : `tu=max(tu,ZUG(FLECKRAND(.52),.011)*step(.45,ns(p*1.7+3.))*.6);${HALM('1.6', '.2', '3.')}${STEIN('2.1', '.16', '23.', '#fff0c8', '#dba65c')}`);
    case 'W': return G + `{vec2 z=p*3.1+vec2(ns(p*2.),ns(p*2.+9.))*.5;float d=bogen(z,1.);tu=max(tu,ZUG(d/3.1,.012)*step(.42,ns(p*1.9+5.))*.75);}${HALM('2.1', '.4', '3.')}`;
    case 'G': return G + SCHRAFFE('(p.x*.8+p.y*1.1)*3.6+ns(p*1.8)*2.2', '.011', 'smoothstep(.55,.62,ns(p*1.3+14.))*.7') + STEIN('1.7', '.4', '29.', '#dcd8f0', '#9a92be');
    case 'S': return G + `{float y=p.y*2.1+sin(p.x*1.9+floor(p.y*.5)*2.)*.32+ns(p*.9)*1.3,o=smoothstep(.44,.5,ns(p*vec2(.9,1.7)+5.));float a=fract(y),d=abs(a-.5)/2.3;e=mix(e,${lin(f[1])},hart(a,.5)*o);tu=max(tu,ZUG(d,.011)*o*.75);}${STEIN('2.4', '.08', '23.', '#fff6d8', '#e0b264')}`;
    case 'V': return G + `tu=max(tu,ZUG(FLECKRAND(.93),.013)*.8);{vec2 z=p*1.75,i=floor(z),g=fract(z)-.5;g-=(vec2(hs(i+61.),hs(i+67.))-.5)*.36;float h=hs(i+71.),r=.1+.17*hs(i+73.),d=length(g)-r,k=length(g+r*.36)-r*.3;if(h<.6){e=mix(e,h<.3?${lin('#b6e04a')}:${lin('#e08af0')},INNEN(d,1.75));e=mix(e,vec3(1.),INNEN(k,1.75));e*=1.-.35*INNEN(d,1.75)*(1.-INNEN(length(g+r*.22)-r*.86,1.75));tu=max(tu,ZUG(abs(d)/1.75,.014));}}`;
    case 'H': return G + `{vec2 z=p*1.25,a=abs(fract(z)-.5);tu=max(tu,ZUG((.5-max(a.x,a.y))/1.25,.009)*.55);}` + (karte ? `{float k=smoothstep(-fw,fw,.2-gitter),s=hart(fract((p.x+p.y)*2.6),.5);e=mix(e,mix(${lin('#ffd02e')},${lin('#2a2140')},s),k*smoothstep(-fw,fw,gitter-.07));tu=max(tu,ZUG(min(abs(gitter-.2),abs(gitter-.07)),.009));}` : '');
    case 'R': return G + `{vec2 z=p*vec2(1.5,1.5)+vec2(floor(p.y*1.5)*.5,0.),i=floor(z),a=abs(fract(z)-.5);float h=hs(i+5.);e*=h<.3?.86:h>.85?1.08:1.;tu=max(tu,ZUG((.5-max(a.x,a.y))/1.5,.01)*.75);}` + SCHRAFFE('p.x*1.3+p.y*.4+ns(p*2.4)*1.7', '.01', 'smoothstep(.6,.63,ns(p*1.1+31.))*.8') + STEIN('2.2', '.14', '29.', '#fff6ea', '#c4a89a');
    case 'P': return G + SCHRAFFE('p.x*.9-p.y*.7+ns(p*2.2)*2.', '.009', 'smoothstep(.62,.65,ns(p*1.2+31.))*.8') + `{vec2 z=p*4.6,i=floor(z),g=fract(z)-.5;float d=length(g)-.1;if(hs(i+3.)<.16)e=mix(e,${lin(f[2])},INNEN(d,4.6));}` + (karte ? `{vec2 v=w-m1;float d=max(abs(v.y)-.045,abs(abs(v.x)-.43)-.2);e=mix(e,vec3(1.,.95,.72),INNEN(d,1.));tu=max(tu,ZUG(abs(d),.007)*.6);}` : `{float d=max(abs(abs(p.x)-1.6)-.09,abs(fract(p.y*.3)-.5)/.3-1.);e=mix(e,vec3(1.,.95,.72),INNEN(d,1.));tu=max(tu,ZUG(abs(d),.012)*.7);}`);
    case 'T': return G + STEIN('1.45', '.5', '29.', '#f6eadc', '#b79c92') + STEIN('2.6', '.3', '37.', '#f0a070', '#c06a4a');
    default: return G;
  }
};

/** Felswand an steilen Stellen: gestufte Lagen mit Strichen */
export const FELS = `{float y=vP.y*2.6+ns(p*1.5)*1.7,a=fract(y);vec3 f=mix(${lin('#8f88b4')},${lin('#c3bddc')},hart(a,.42));float d=abs(a-.42)/max(length(vec2(dFdx(y),dFdy(y)))/fw*.88,.01),k=smoothstep(.31,.35,steil);e=mix(e,f,k);tu=mix(tu,max(ZUG(d,.015)*step(.36,ns(p*2.1+4.)),ZUG(abs(fract(p.x*2.2+p.y*1.4+ns(p*2.)*2.)-.5)/2.7,.012)*smoothstep(.62,.66,ns(p*2.4+50.))),k);}`;

/** Wasser: Schaum am Ufer, drei Tiefen mit harten Rändern, Wellenbögen und Glanzflächen. d: Abstand zum Ufer, p und fw müssen da sein */
export const wasserbild = (d, offen = '.75') => `vec3 e;float we=0.,d=${d},t=d+(ns(p*1.2+zeit*.16)-.5)*.2+(ns(p*3.1-zeit*.12)-.5)*.08,rau=ns(p*3.);
  float s1=smoothstep(-fw,fw,t-.1),s2=smoothstep(-fw,fw,t-.36),s3=smoothstep(-fw,fw,t-.86);
  e=mix(${lin('#ffffff')},${lin('#74dcf2')},s1);e=mix(e,${lin('#34b2ee')},s2);e=mix(e,${lin('#1f8bdc')},s3);
  tu=max(tu,ZUG(abs(t-.1),.016+.012*rau));we=max(we,ZUG(abs(t-.36),.02)*step(.3,ns(p*1.4+3.)));
  {vec2 z=p*vec2(1.15,2.3)+vec2(zeit*.05,0.);z.x+=.5*mod(floor(z.y),2.);vec2 i=floor(z),f=fract(z)-.5;float h=hs(i+9.),o=step(${offen},d)*step(h,.4),y=(f.y-.12*sin(f.x*10.+h*20.+zeit*.6))/2.3,b=max(0.,1.-f.x*f.x*6.);
    we=max(we,ZUG(abs(y),.03*b)*o*step(.05,b));tu=max(tu,ZUG(abs(y-.05*b),.013*b)*o*step(.05,b)*.8);}
  {vec2 z=p*vec2(.85,1.9)+3.,i=floor(z),g=fract(z)-.5;g-=(vec2(hs(i+61.),hs(i+67.))-.5)*.4;float h=hs(i+71.),r=(.2+.1*sin(zeit*1.3+h*40.))*(1.-smoothstep(.1,.2,h)),l=abs(g.x)+abs(g.y)*3.2-r;we=max(we,INNEN(l,1.3)*step(.4,d)*step(.02,r));}
  e=mix(e,${lin('#0d3f7c')},tu*.85);e=mix(e,vec3(1.),we);`;
