// Battle ohne Netz. Jede Fassung liegt vollständig in einem eigenen Zwischenspeicher. Eine neue
// Fassung wartet, bis jemand in den Einstellungen „App aktualisieren“ tippt oder die App ganz geschlossen wurde.
// Spielstände liegen in localStorage und werden hier nie berührt.
importScripts('sw-liste.js');
const VORSILBE = BATTLE.version.includes('see-probe') ? 'battle-see-' : 'battle-', LAGER = `${VORSILBE}${BATTLE.version}-${BATTLE.stand}`;
const WURZEL = new URL('./', self.location), PRUEFSUMME = new Map(BATTLE.dateien);
const schluessel = pfad => new URL(`${pfad}?h=${PRUEFSUMME.get(pfad)}`, WURZEL).href;

async function lade(lager, pfad) {
  const k = schluessel(pfad);
  if (await lager.match(k)) return;
  // Unveränderte Dateien kommen aus der alten Fassung statt aus dem Netz.
  const alt = await caches.match(k);
  if (alt) return lager.put(k, alt);
  const a = await fetch(new URL(pfad, WURZEL), { cache: 'reload' });
  if (!a.ok) throw new Error(`${pfad}: ${a.status}`);
  const daten = await a.clone().arrayBuffer();
  const summe = [...new Uint8Array(await crypto.subtle.digest('SHA-256', daten))].map(b => b.toString(16).padStart(2, '0')).join('');
  if (summe !== PRUEFSUMME.get(pfad)) throw new Error(`${pfad}: passt nicht zur Fassung ${BATTLE.version}`);
  // Neu verpackt: Safari lehnt umgeleitete Antworten beim Öffnen der App ab.
  await lager.put(k, new Response(daten, { headers: { 'Content-Type': a.headers.get('Content-Type') ?? 'application/octet-stream' } }));
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const lager = await caches.open(LAGER), offen = [...PRUEFSUMME.keys()];
  await Promise.all(Array.from({ length: 6 }, async () => { while (offen.length) await lade(lager, offen.shift()); }));
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith(VORSILBE) && n !== LAGER) await caches.delete(n);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'uebernehmen') self.skipWaiting(); });

async function antworte(anfrage, pfad) {
  const lager = await caches.open(LAGER);
  if (PRUEFSUMME.has(pfad)) return (await lager.match(schluessel(pfad))) ?? fetch(anfrage);
  try { return await fetch(anfrage); } catch (fehler) {
    const leicht = pfad.replace(/\.glb$/, '_leicht.glb');
    const a = PRUEFSUMME.has(leicht) && await lager.match(schluessel(leicht));
    if (a) return a;
    throw fehler;
  }
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== WURZEL.origin || !u.pathname.startsWith(WURZEL.pathname)) return;
  const pfad = decodeURIComponent(u.pathname.slice(WURZEL.pathname.length)) || 'index.html';
  if (pfad === 'sw.js' || pfad === 'sw-liste.js' || pfad === 'version.json') return; // version.json: Angabe der Homepage, falls das Spiel dort liegt
  e.respondWith(antworte(e.request, pfad));
});
