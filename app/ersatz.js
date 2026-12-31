// Ersatz für Funktionen, die ältere Browser nicht kennen (geprüft an Chromium 89). Läuft vor allen Modulen: index.html lädt die Datei als
// gewöhnliches Skript, denker.js als ersten Import. Deshalb steht hier weder import noch export. Vorhandenes bleibt unberührt.
(() => {
  const G = globalThis, setze = (o, n, f) => { if (o && !(n in o)) Object.defineProperty(o, n, { value: f, configurable: true, writable: true }); };
  const at = function (n) { n = Math.trunc(n) || 0; if (n < 0) n += this.length; return this[n]; };
  for (const C of [Array, String, Object.getPrototypeOf(Int8Array)]) setze(C.prototype, 'at', at);
  const letzter = function (f, w) { for (let i = this.length - 1; i >= 0; i--) if (f.call(w, this[i], i, this)) return i; return -1; };
  setze(Array.prototype, 'findLastIndex', letzter); setze(Array.prototype, 'findLast', function (f, w) { return this[letzter.call(this, f, w)]; });
  setze(Object, 'hasOwn', (o, k) => Object.prototype.hasOwnProperty.call(o, k));

  /** Tiefe Kopie wie im Original: undefined, Set, Map, Datum, Zahlenfelder und Ringe bleiben erhalten, Funktionen sind ein Fehler */
  setze(G, 'structuredClone', wert => {
    const schon = new Map();
    const kopie = v => {
      if (typeof v === 'function' || typeof v === 'symbol') throw new TypeError('structuredClone: nicht kopierbar');
      if (v === null || typeof v !== 'object') return v;
      if (schon.has(v)) return schon.get(v);
      const merke = k => { schon.set(v, k); return k; };
      if (v instanceof Date) return merke(new Date(v.getTime()));
      if (v instanceof RegExp) return merke(new RegExp(v.source, v.flags));
      if (v instanceof ArrayBuffer) return merke(v.slice(0));
      if (ArrayBuffer.isView(v)) { const b = kopie(v.buffer); return merke(new v.constructor(b, v.byteOffset, v instanceof DataView ? v.byteLength : v.length)); }
      if (v instanceof Map) { const k = merke(new Map()); for (const [a, b] of v) k.set(kopie(a), kopie(b)); return k; }
      if (v instanceof Set) { const k = merke(new Set()); for (const a of v) k.add(kopie(a)); return k; }
      const k = merke(Array.isArray(v) ? new Array(v.length) : {}); for (const n of Object.keys(v)) k[n] = kopie(v[n]); return k;
    };
    return kopie(wert);
  });

  if (G.AbortSignal) setze(AbortSignal, 'timeout', ms => { const a = new AbortController(); setTimeout(() => a.abort(), ms); return a.signal; });
  /** Rechteck mit runden Ecken; das Spiel nutzt nur eine Zahl als Halbmesser */
  const rund = function (x, y, b, h, r = 0) { r = Math.max(0, Math.min(Array.isArray(r) ? r[0] : r, b / 2, h / 2)); this.moveTo(x + r, y); this.arcTo(x + b, y, x + b, y + h, r); this.arcTo(x + b, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + b, y, r); this.closePath(); };
  for (const C of [G.CanvasRenderingContext2D, G.OffscreenCanvasRenderingContext2D, G.Path2D]) setze(C?.prototype, 'roundRect', rund);
})();
