// Akt 1 „Hinauf“: Texte und Reihenfolge der Missionen. Karten und Ziele liegen in daten/missionen/.
export const AKT = 'Akt 1: Hinauf';
export const MISSIONEN = [
  { datei: 'm1', name: 'Das Funkeln', auftrag: 'Bring eine deiner Bodeneinheiten auf das markierte Feld ★ am Abhang.',
    vor: ['Seit zwei Stunden bin ich wach. Mir ist immer noch kalt. Über uns liegt ein Tal, in dem nichts mehr an den Krieg erinnert.',
      'Auf dem Rückweg zum Feldlager hat einer von uns es gesehen: ein Funkeln, oben am Abhang. Es bewegt sich nicht. Aber etwas anderes bewegt sich, zwischen den Felsen. Maschinen.',
      'Wir müssen wissen, was dort liegt, bevor sie es holen.'],
    sieg: ['Es ist eine Maschine. Oder das, was von ihr übrig ist. Das Metall ist noch warm.',
      'Der Panzer ist von einer Waffe aufgerissen, die keiner von uns kennt. Wir haben nicht geschossen. Hier oben gibt es außer uns niemanden, der auf Maschinen schießen könnte.',
      'Wer hat dann diesen Roboter zerstört?'],
    niederlage: 'Der Abhang gehört den Maschinen. Als wir wieder hinaufkommen, ist das Funkeln verschwunden. Wir haben nie erfahren, was dort lag.' },
  { datei: 'm2', name: 'Das Feldlager', auftrag: 'Halte dein Hauptquartier bis zum Ende von Runde 12.',
    vor: ['Unten im Bunker versagen die Reaktoren. Die Schlafkammern lassen sich nicht wieder schließen. Tausende sind auf dem Weg nach oben, und oben gibt es nur unser Lager.',
      'Die Maschinen haben uns bemerkt. Aus dem Norden kommen sie das Tal herunter, und es werden mehr.',
      'Der Aufstieg dauert. So lange darf niemand an den Eingang heran.'],
    sieg: ['Sie sind oben. Frierend, blinzelnd, viele ohne Schuhe. Aber sie sind oben.',
      'In den Trümmern finden wir einen Speicher, der noch läuft. Darin steht ein Befehl, den wir alle kennen: Tötet alle Menschen. Und ein zweiter Eintrag, zwei Stunden älter als mein Erwachen: Wecksignal an Bunker gesendet.',
      'Das Signal kam nicht von uns. Es kam aus einer Station im Norden.'],
    niederlage: 'Der Eingang ist gefallen. Unten warten Tausende im Dunkeln darauf, dass jemand die Luke öffnet.' },
  { datei: 'm3', name: 'Das Signal', auftrag: 'Nimm mit einem Kundschaftertrupp die Station (HQ) im Norden ein. Du hast 30 Runden.',
    vor: ['Jemand hat uns geweckt. Nicht der Bunker, nicht ein Wächter. Das Signal kam aus der Station hinter dem Pass, und sie wird schwer bewacht.',
      'Seltsam ist nur, wohin die Geschütze zeigen. Nicht alle zeigen auf uns.',
      'Wir gehen hinein. Ich will wissen, wem ich mein Leben verdanke.'],
    sieg: ['Der Raum ist leer bis auf einen Roboter. Er steht still und hebt keine Waffe. Neben ihm liegen drei Maschinen, aufgerissen wie die am Abhang.',
      '„Ich habe das Aufweckprogramm gestartet“, sagt er. „Wir verlieren diesen Krieg. Ihr habt ihn schon einmal überlebt.“',
      'Es gibt also zwei Lager. Und eines davon hat uns gerade um Hilfe gebeten.'],
    niederlage: 'Die Station sendet nicht mehr. Wer uns geweckt hat, ist verstummt, und wir wissen immer noch nicht, warum.' },
];
/** Untertitel des Intros: Beginn in Sekunden und Text. */
export const INTRO = [
  [0.4, 'Sie hatten nur einen Befehl: Tötet alle Menschen.'], [5.2, 'Die Letzten von uns gingen unter die Berge. Und schliefen.'],
  [10.2, 'Mir ist kalt. Das war mein erster Gedanke.'], [15.2, 'Niemand hatte uns geweckt. Jedenfalls keiner von uns.'],
  [20.2, 'Oben war kein Feind. Keine Spur der Bombe. Nur Licht.'], [25.2, 'Und auf einem Abhang: ein Funkeln.'],
];
