// Bewegliche Teile der Modelle: k(name) liefert ein Teil, Rückgabe ist eine Funktion der Zeit.
export function belebe(typ,k,x=0){const T=n=>k(n),A=(...n)=>n.map(T).filter(Boolean),dreh=(L,a,f)=>t=>L.forEach(o=>o.rotation[a]=f(t));
 const F=[];
 if(['panzer','gelaende','raketen','flak','jaeger','berger'].includes(typ))F.push(dreh(A('turm'),'y',t=>Math.sin(t*.4+x)*.4));
 if(['geschuetz','abwehr'].includes(typ))F.push(dreh(A('turm','glut'),'y',t=>Math.sin(t*.45+x)*.4));
 if(['zerstoerer','kreuzer','kanonenboot','schwimmdrohne'].includes(typ))F.push(dreh(A('turm'),'y',t=>Math.sin(t*.35+x)*.35));
 if(typ=='boot')F.push(dreh(A('turm'),'y',t=>Math.sin(t*.4+x)*.6));
 if(typ=='roboter')F.push(dreh(A('rumpf','glut'),'y',t=>Math.sin(t*.5+x)*.3));
 if(typ=='haubitze')F.push(dreh(A('turm'),'y',t=>Math.sin(t*.3+x)*.15));
 if(typ=='belagerer')F.push(dreh(A('turm','glut'),'y',t=>Math.sin(t*.3+x)*.2));
 if(typ=='leger')F.push(dreh(A('trommel'),'y',t=>t*.4));
 if(typ=='greifer'){F.push(dreh(A('arm1'),'y',t=>Math.sin(t*.9+x)*.15));F.push(dreh(A('arm2'),'y',t=>-Math.sin(t*.9+x)*.15))}
 if(typ=='hubschrauber'){F.push(dreh(A('rotor'),'y',t=>t*22));F.push(dreh(A('heck'),'z',t=>t*26))}
 if(typ=='drohne')A('rotor1','rotor2','rotor3','rotor4').forEach((o,i)=>F.push(t=>o.rotation.y=t*(i%3?24:-24)));
 if(['taucher','uboot','tauchdrohne'].includes(typ))F.push(dreh(A('schraube'),'x',t=>t*9));
 if(typ=='samen')F.push(dreh(A('rotor'),'y',t=>t*3));
 if(typ=='roller')F.push(dreh(A('ball','glut'),'z',t=>Math.sin(t*.8+x)*.35));
 const wieg=L=>t=>L.forEach(o=>{o.rotation.z=Math.sin(t*.9+x)*.07;o.rotation.x=Math.cos(t*.7+x)*.07});
 if(typ=='pflanze'||typ=='seerose')F.push(wieg(A('kopf','glut')));if(typ=='sporen')F.push(wieg(A('rohre','glut')));if(typ=='peitsche')F.push(wieg(A('arme','glut')));
 if(typ=='herz')F.push(t=>A('herz','glut').forEach(o=>o.scale.setScalar(1+Math.max(0,Math.sin(t*2.2))**4*.05)));
 if(typ=='landkreuzer'){F.push(dreh(A('turm'),'y',t=>Math.sin(t*.3+x)*.35));F.push(dreh(A('turm2'),'y',t=>-Math.sin(t*.22+x)*.5))}
 if(typ=='schreiter')F.push(dreh(A('rumpf','glut'),'y',t=>Math.sin(t*.3+x)*.22));
 if(typ=='urbaum')F.push(t=>A('krone').forEach(o=>{o.rotation.z=Math.sin(t*.6+x)*.035;o.rotation.x=Math.cos(t*.5+x)*.035}));
 return t=>F.forEach(f=>f(t))}
