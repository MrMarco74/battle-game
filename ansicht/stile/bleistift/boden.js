// Boden des Bleistifts: e ist der Ton der Fläche (1 weiss), tu die Stärke der gezeichneten Striche.

/** Grasbüschel: drei bis vier rasche Halme */
const HALME = (mass, dichte) => `{vec2 z=p*${mass},zi=floor(z),zf=fract(z)-.5;float h=hs(zi+3.),g=fwidth(z.x)*.5+1e-4;zf-=(vec2(hs(zi+7.),hs(zi+11.))-.5)*.5;float y=-zf.y+.1,k=min(min(abs(zf.x-y*.15),abs(zf.x+.06+y*.55)),min(abs(zf.x-.06-y*.6),abs(zf.x-.02+y*.2)));
  tu=max(tu,(1.-smoothstep(.013,.013+g*1.5,k))*step(abs(zf.y),.11+.1*h)*step(1.-${dichte},hs(zi+21.))*min(1.,.034/g)*.85);}`;
/** Punkte (ring 0) oder flüchtige Kringel */
const PUNKTE = (mass, dichte, ring) => `{vec2 z=p*${mass},zi=floor(z),zf=fract(z)-.5;float g=fwidth(z.x)*.6+1e-4;zf-=(vec2(hs(zi+17.),hs(zi+31.))-.5)*.5;float d=length(zf*vec2(1.,1.2)),w=atan(zf.y,zf.x)+hs(zi+9.)*6.;tu=max(tu,(1.-smoothstep(.022,.022+g,${ring ? 'abs(d-.1-.12*hs(zi+23.)-.012*w)' : 'd-.02*hs(zi+23.)'}))*step(1.-${dichte},hs(zi+5.))*min(1.,.05/g)*.75);}`;
/** Kritzelschleifen, wie man Laub andeutet: eine laufende Schlaufe je Zeile, stellenweise unterbrochen */
const SCHLEIFEN = `{float r=floor(p.y*1.9),x=p.x*4.6+r*2.7,y=(fract(p.y*1.9)-.5)*1.15,k=9.;for(int i=-1;i<2;i++){float n=floor(x)+float(i);vec2 v=vec2(x-n-.5-(hs(vec2(n,r))-.5)*.4,(y-(hs(vec2(r,n+4.))-.5)*.25)*2.1);k=min(k,abs(length(v)-.56-.18*hs(vec2(n+8.,r))));}
  tu=max(tu,ZUG(k*.2,.011)*smoothstep(.42,.55,ns(p*1.1+20.))*.7);}`;
/** Bruchsteine: kleine Vielecke mit einem Schattenstrich */
const STEINE = (mass, dichte) => `{vec2 z=p*${mass},zi=floor(z),zf=fract(z)-.5;float h=hs(zi+3.),g=fwidth(z.x)*.6+1e-4,o=.12+.12*h;zf-=(vec2(hs(zi+7.),hs(zi+11.))-.5)*.4;float d=max(max(abs(zf.x+zf.y*(h-.4)),abs(zf.y-zf.x*(.7-h))),abs(zf.x-zf.y)*.8)-o,da=step(1.-${dichte},hs(zi+13.));
  tu=max(tu,da*min(1.,.05/g)*max((1.-smoothstep(.018,.018+g,abs(d)))*.85,step(d,0.)*step(.02,zf.x+zf.y)*(1.-smoothstep(.02,.02+g,abs(fract((zf.x-zf.y)*13.)-.5)*.08))*.6));e=mix(e,1.,da*step(d,0.));}`;

export const boden = ({ aufWeg, mittelstrich, wahl, gruen }) => `float tu=0.,wi=0.,rau=ns(p*6.),e=${wahl([1, .88, .92, .985, .8, .96, .94, .88, .82, .94])};
  if(t1==0){${HALME('1.6', gruen ? '.62' : '.4')}${PUNKTE('2.4', '.1', 0)}}
  if(t1==1){${SCHLEIFEN}e-=.1*smoothstep(.45,.7,ns(p*.9));}
  if(t1==3){${PUNKTE('4.2', '.62', 0)}float y=p.y*1.15+sin(p.x*1.5+floor(p.y*.6)*2.)*.2+ns(p*.8)*.9,d=abs(fract(y)-.5);tu=max(tu,ZUG(d*.87,.014)*smoothstep(.47,.6,ns(p*vec2(.7,1.5)+5.))*.75);}
  if(t1==4){${PUNKTE('2.1', '.75', 1)}e-=.16*smoothstep(.4,.7,ns(p*.8+60.));}
  if(t1==6){tu=max(tu,ZUG(abs(gitter-.17-.02*rau),.012)*.75);vec2 f=abs(fract(vec2(p.x+p.y,p.x-p.y)*1.1)-.5);tu=max(tu,ZUG((.5-max(f.x,f.y))*.9,.007)*.35*step(.4,ns(p*1.4)));}
  if(t1==7){vec2 f=abs(fract(p*1.5+vec2(floor(p.y*1.5)*.5,0.))-.5);tu=max(tu,ZUG((.5-max(f.x,f.y))/1.5,.01)*.6*step(.42,ns(p*1.2)));${STEINE('2.3', '.3')}}
  if(t1==9){${STEINE('1.7', '.7')}}
  // Hänge und Fels: kurze Striche den Hang hinunter, dazu gebrochene Höhenlinien
  if(t1==2||steil>.22&&t1!=5&&t2!=5){vec2 h=normalize(nf.xz+vec2(1e-4)),s=vec2(-h.y,h.x);float kl=t1==2?1.:smoothstep(.22,.32,steil),y=vP.y*2.5+ns(p*1.5)*1.6,x=dot(p,s)*5.+ns(p*1.3)*2.;
    tu=max(tu*(1.-kl*.7),kl*max(ZUG(abs(fract(y)-.5)*.32,.014)*smoothstep(.4,.55,ns(p*2.1+4.))*.85,ZUG(abs(fract(x)-.5)*.2,.009)*smoothstep(.08,.24,steil)*step(.36,ns(vec2(floor(x)*3.,y*1.4)))*.7));}
  // Grenze zweier Geländearten: doppelt gezogen, die zweite Linie setzt aus
  if(t1!=t2&&t1!=5&&t2!=5){tu=max(tu,ZUG(grenze,.013+.016*rau)*.85*step(.24,ns(p*2.2+8.)));tu=max(tu,ZUG(abs(grenze-.075-.05*ns(p*1.7)),.008)*.55*smoothstep(.45,.55,ns(p*1.4+30.)));}
  ${aufWeg(`float u=g.x+(rau-.5)*.022,k=smoothstep(.012,-.012,u);tu*=1.-k;e=mix(e,1.,smoothstep(.16,.03,u)*.8);e=mix(e,.72+.14*ns(p*vec2(1.7,1.1)+30.)-.08*smoothstep(-.12,0.,u),k);
    tu=max(tu,k*smoothstep(.45,.85,g.w)*.7);wi=2.*step(u,0.);tu=max(tu,ZUG(abs(u),.018+.012*rau)*.95);tu=max(tu,ZUG(abs(u+.055),.008)*.5*step(.4,ns(p*1.9+3.)));e=mix(e,1.,${mittelstrich('g', '.036')});`)}
  tu=max(tu,ZUG(gitter,.01+.014*rau)*(.3+.3*ns(p*1.8+70.))*step(.2,ns(p*2.3+8.)));
  // Ufer: Böschungsstriche quer zum Wasser und eine kräftige Linie
  float nass=texture2D(ufer,p/masse+.5).r;if(vP.y<.5&&(t1==5||t2==5)&&nass<2.){float o=step(.13,vP.y);tu*=1.-o*smoothstep(.34,.2,nass);e=mix(e,1.,smoothstep(.45,.3,vP.y));tu=max(tu,o*ZUG(abs(nass-.045-.05*ns(p*3.)),.018+.016*rau)*.95);
    float a=fract((p.x+p.y*.55)*5.5+ns(p*3.)*2.);tu=max(tu,o*ZUG(abs(a-.5)*.18,.01)*step(nass,.14+.3*ns(p*7.))*.8);}
  tu*=mix(1.,.7,step(0.,aus));diffuseColor.rgb=vec3(e);gDirekt=tu+wi;`.replace(/ \/\/ .*$/gm, '');

/** Wasser: weisses Papier, Wellen laufen als Linien am Ufer entlang, draussen kurze Bögen. d: Abstand zum Ufer */
export const wellen = d => `float be=(ns(p*1.1+zeit*.12)-.5)*.16+(ns(p*2.7-zeit*.08)-.5)*.07,d=${d},t=d+be,rau=ns(p*3.),tu=0.,e=mix(.985,.85,smoothstep(.25,1.3,t));
  tu=max(tu,ZUG(abs(t-.1),.012+.012*rau)*.9);tu=max(tu,ZUG(abs(t-.22),.01)*smoothstep(.3,.42,ns(p*1.3+3.))*.75);tu=max(tu,ZUG(abs(t-.38),.009)*smoothstep(.4,.52,ns(p*1.2+zeit*.04+9.))*.65);tu=max(tu,ZUG(abs(t-.6),.008)*smoothstep(.48,.6,ns(p*1.1-zeit*.03+20.))*.55);
  if(d>.62){float n=floor(p.y*1.7),y=p.y*1.7+sin(p.x*3.4+n*1.9+zeit*.35)*.15,o=smoothstep(.5,.6,ns(vec2(p.x*.95+zeit*.07+n*7.,floor(y)*3.7)));tu=max(tu,ZUG(abs(fract(y)-.5)*.59,.012)*o*.8);tu=max(tu,ZUG(abs(fract(y)-.36)*.59,.008)*o*smoothstep(.5,.6,ns(p*1.7+40.))*.5);}
  `;

export const DUELL = { halme: HALME, punkte: PUNKTE, steine: STEINE };
