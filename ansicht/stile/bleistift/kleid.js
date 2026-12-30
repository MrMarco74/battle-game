// Kleid der Seite: Papier, mit dem Stift gezogene Rahmen, Schraffur für die wichtigste Taste.
const svg = (b, h, inhalt, mehr = '') => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${b}' height='${h}' ${mehr}>${inhalt}</svg>`).replace(/'/g, '%27')}")`;
const zug = (d, farbe, dick, deck = 1) => `<path d='${d}' fill='none' stroke='${farbe}' stroke-width='${dick}' stroke-linecap='round' stroke-opacity='${deck}'/>`;
/** Rahmen für border-image: zwei Linienzüge, die an den Ecken überstehen */
const rahmen = (farbe = '#2c2c33') => svg(120, 120, [['M2 7Q40 3 118 6', 2.6], ['M114 2Q117 50 113 118', 2.6], ['M118 113Q60 117 3 114', 2.6], ['M6 118Q3 60 7 2', 2.6], ['M5 10Q60 7 112 9', 1.3, .55], ['M110 6Q112 60 110 112', 1.3, .55], ['M112 110Q60 112 9 110', 1.3, .55], ['M10 112Q8 60 10 8', 1.3, .55]].map(([d, k, a]) => zug(d, farbe, k, a)).join(''));
const KORN = svg(220, 220, "<filter id='a'><feTurbulence type='fractalNoise' baseFrequency='.7' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .2 0 0 0 0 .2 0 0 0 0 .22 0 0 0 .5 -.2'/></filter><rect width='220' height='220' filter='url(#a)'/>");
const STRICHE = (farbe, deck) => svg(26, 26, [['M-2 9L9 -2', 1.6], ['M-2 18L18 -2', 1.2], ['M-1 27L27 -1', 1.7], ['M8 28L28 8', 1.2], ['M17 28L28 17', 1.5]].map(([d, k]) => zug(d, farbe, k, deck)).join(''));
const BINDUNG = svg(34, 26, "<circle cx='17' cy='17' r='4.6' fill='#35353b'/><path d='M17 17L17 0' stroke='#1f1f24' stroke-width='5'/><path d='M16.4 16L16.4 0' stroke='#b9b9be' stroke-width='2.4'/>");
const HAND = '"Segoe Print","Bradley Hand","Chalkboard SE","Comic Neue",system-ui,sans-serif';
const kasten = (dick, bild) => `border:${dick}px solid #2c2c33;border-image:${bild} 14/${dick}px stretch;border-radius:0;background-clip:padding-box`;
const R = rahmen();

export const KLEID = {
  variablen: { '--dunkel': '#f1eee3', '--hell': '#222228', '--matt': '#55555c', '--text': '#34343a', '--leise': '#5f5f66', '--akzent': '#2a55a8', '--auf-akzent': '#ffffff', '--A': '#2a62c8', '--B': '#c2301f', '--leiste': '#f1eee3f5', '--knopf': '#fbf9f2', '--feld': '#e2dfd4', '--eingabe': '#fbf9f2', '--linie': '#8a8a90', '--schleier': '#dcd9cfb8', '--balken': '#dedbd0', '--vitrine': '#f1eee3', '--radius': '0px', '--radius-gross': '0px' },
  css: `
header,footer,#blatt:not(.durch):not(.titel),#blatt.durch>div,.reihe.unten{background-image:${KORN}}
header{border-bottom:0}header::after{content:'';position:absolute;left:0;right:0;bottom:-3px;height:6px;background:${svg(400, 6, zug('M0 2.6Q100 1 200 2.8T400 2.4', '#2c2c33', 2) + zug('M0 4.6Q120 3.4 230 4.8T400 4.2', '#2c2c33', 1, .5), "preserveAspectRatio='none'")} 0 0/400px 6px}
header::before{content:'';position:absolute;left:0;right:0;top:0;height:4px;background:var(--seite)}
footer{border:0;border-top:7px solid #2c2c33;border-image:${R} 14 0 0/7px 0 0 stretch}@media(min-width:800px){footer{border:7px solid #2c2c33;border-bottom:0;border-image:${R} 14 14 0/7px 7px 0 stretch;border-radius:0}}
button{${kasten(6, R)}}button.haupt{background-image:${STRICHE('#ffffff', '.28')};border-image-source:${rahmen('#16244a')}}
button.klein,#blatt input{${kasten(5, R)}}button:active{background-image:${STRICHE('#2c2c33', '.3')}}
#menue,.intro .weg{border:0;background:none}
#blatt h1,#blatt h2,#blatt h3,button.haupt{font-family:${HAND}}
#blatt h2{padding-bottom:8px;background:${svg(300, 8, zug('M2 4Q80 1 150 4T298 3', '#2c2c33', 2.2) + zug('M10 6.6Q90 4.4 170 6.4T270 6', '#2c2c33', 1.2, .5), "preserveAspectRatio='none'")} 0 100%/100% 8px no-repeat}
#blatt.durch>div{${kasten(9, R)};background-image:${BINDUNG},${KORN};background-repeat:repeat-x,repeat;background-position:50% 0,0 0;padding-top:40px;box-shadow:5px 7px 0 -1px #2c2c3338}
#blatt.titel button:not(.haupt){background-color:#fbf9f2f2}#blatt.titel button.haupt{background-color:var(--akzent)}
#vitrine{border-radius:0}.welt{${kasten(7, R)}}
#blatt dd,.gegner i{border:1.5px solid #2c2c33;border-radius:0}#blatt dd span{line-height:23px}#blatt dd i{opacity:.55;background-image:${STRICHE('#ffffff', '.5')}}
#schritte span{border-radius:0;border:1px solid #8a8a90}#schritte .jetzt{border-color:#2c2c33;background-image:${STRICHE('#ffffff', '.25')}}
.intro button{color:#222228}.intro .weg{color:#fff;background:#1c1c22a0}
.stand b{color:#222228}
.quer .gegner+.gegner{border-left:0}.gegner{border-top:0;text-shadow:none}.gegner.treffer{animation:none}.gegner>b,.gegner>span,.gegner>i,.gegner>em{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.gegner{display:block;padding:30px 18px 18px}.quer .gegner+.gegner{display:flex;justify-content:flex-end;align-items:flex-start}.gegner canvas{max-width:100%}
`,
};
