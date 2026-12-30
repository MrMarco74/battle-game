// Menüs und Anzeigen des Stils "Pixel Art": blaue Fenster mit weissem Pixelrahmen. Schrift bleibt scharf.
const ECKE = s => `polygon(${s}px 0,calc(100% - ${s}px) 0,calc(100% - ${s}px) ${s}px,100% ${s}px,100% calc(100% - ${s}px),calc(100% - ${s}px) calc(100% - ${s}px),calc(100% - ${s}px) 100%,${s}px 100%,${s}px calc(100% - ${s}px),0 calc(100% - ${s}px),0 ${s}px,${s}px ${s}px)`;
const KARO = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' shape-rendering='crispEdges'%3E%3Cpath d='M0 0h12v12H0zM12 12h12v12H12z' fill='%23fff' opacity='.028'/%3E%3C/svg%3E")`;
export const KLEID = {
  variablen: { '--dunkel': '#16204a', '--hell': '#ffffff', '--matt': '#c2c8d2', '--text': '#eef2ff', '--leise': '#b4bbd4', '--akzent': '#ffd52e', '--auf-akzent': '#3a2430', '--A': '#7cc8ff', '--B': '#ff9478', '--leiste': '#16204af7', '--knopf': '#1f3f9a', '--feld': '#1c2f70', '--eingabe': '#0e1430', '--linie': '#4a68c8', '--schleier': '#14121fc8', '--balken': '#14121f', '--vitrine': '#45aaf5', '--radius': '0px', '--radius-gross': '0px' },
  css: `
header,footer,#blatt:not(.durch):not(.titel),#blatt.durch>div,.reihe.unten{background-image:${KARO}}
header{border-bottom:3px solid #14121f;box-shadow:inset 0 -3px 0 #fff,0 3px 0 #14121f66}footer{border-top:3px solid #14121f;box-shadow:inset 0 3px 0 #fff}
@media(min-width:800px){footer{border:3px solid #14121f;border-bottom:0;box-shadow:inset 0 3px 0 #fff,inset 3px 0 0 #fff,inset -3px 0 0 #fff}}
button{border:0;clip-path:${ECKE(3)};box-shadow:inset 0 0 0 3px #14121f,inset 0 6px 0 #45aaf5,inset 0 -7px 0 #16204a;padding-bottom:14px}
button:active{box-shadow:inset 0 0 0 3px #14121f,inset 0 7px 0 #16204a;transform:translateY(2px)}
button.haupt{box-shadow:inset 0 0 0 3px #14121f,inset 0 6px 0 #fff0b0,inset 0 -7px 0 #ff9a1f}
button:focus-visible{outline:0;box-shadow:inset 0 0 0 3px #14121f,inset 0 0 0 6px #fff}
#menue,.intro .weg{clip-path:none;box-shadow:none}
#blatt.durch>div{border:3px solid #14121f;box-shadow:inset 0 0 0 3px #fff,inset 0 0 0 6px #14121f,9px 9px 0 #14121f88}
#blatt h2{border-bottom:3px solid #fff;box-shadow:0 3px 0 #14121f;padding-bottom:7px}
#blatt.titel button:not(.haupt){background:#1f3f9af2}
#vitrine{border:3px solid #14121f;border-radius:0;outline:3px solid #fff;outline-offset:-6px;image-rendering:pixelated}
#blatt dd{border:3px solid #14121f}#blatt dd span{line-height:19px}#blatt dd i{box-shadow:inset 0 3px 0 #ffffff66,inset 0 -3px 0 #14121f55}
#schritte span{border-radius:0;border:3px solid #4a68c8}#schritte .jetzt{border-color:#ffd52e}
.intro .weg{color:#fff;background:#14121fc0}
.welt{border:3px solid #14121f;border-radius:0}.stand b{color:#fff}
.gegner{display:block;border-top:0;text-shadow:none;padding:12px}.gegner.treffer{animation:none}
.quer .gegner+.gegner{border-left:0;display:flex;justify-content:flex-end;align-items:flex-start}
.gegner>b,.gegner>span,.gegner>i,.gegner>em{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.gegner canvas{max-width:100%}
`,
};
