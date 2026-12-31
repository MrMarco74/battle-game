// Texte der Kopf- und Fußleiste. Auf dem Handy zeigt die Fußleiste nur zwei Zeilen und die Kopfleiste eine, damit die Karte Platz hat.
// Der ganze Text liegt daneben im Dokument und klappt beim Antippen auf. Welche Fassung zu sehen ist, entscheidet allein app/stil.css.
import { tx } from './sprache.js';

const WARNUNG = /<b class="warnung">.*?<\/b>/g;

/** Teilt einen Hinweis „Titel<br>Rest“ in zwei Zeilen. Warnungen stehen in der zweiten vorn, damit das Abschneiden sie nicht trifft. */
export function kurzfassung(html) {
  const i = html.indexOf('<br>'), oben = i < 0 ? html : html.slice(0, i), rest = i < 0 ? '' : html.slice(i + 4), W = rest.match(WARNUNG) ?? [];
  return { oben, unten: [...W, rest.replace(WARNUNG, '')].join(' ').replace(/(<br>|\s)+/g, ' ').trim() };
}
export const hinweisHtml = html => { const { oben, unten } = kurzfassung(html); return `<div class="kurz"><div>${oben}</div>${unten ? `<div>${unten}</div>` : ''}</div><div class="text">${html}</div>`; };

/** Vier Runden Tag, zwei Runden Nacht */
export const TAG = 4, UMLAUF = 6;
export const tagesstand = runde => { const t = (runde - 1) % UMLAUF, n = (t < TAG ? TAG : UMLAUF) - t, w = n === 1 ? tx('nächste Runde') : tx`in ${n} Runden`; return t < TAG ? tx`Tag, Nacht ${w}` : tx`Nacht, Tag ${w}`; };
export const tageHtml = runde => { const t = (runde - 1) % UMLAUF; return Array.from({ length: UMLAUF }, (_, i) => `<${i === t ? 'b' : 'i'} class="${i < TAG ? 'tag' : 'nacht'}">${i < TAG ? '☀︎' : '☾'}</${i === t ? 'b' : 'i'}>`).join(''); };
