"""Probiert die Versionsprüfung im echten Browser gegen einen eigenen Server auf 127.0.0.1. Braucht Playwright, Chrome und openssl.
Aufruf: python3 werkzeuge/neufassungsprobe.py [--bilder Ordner] [--messen Läufe]
Das Spiel bleibt unverändert: Chrome bekommt nur gesagt, dass battle-ironbloom.de auf diesem Rechner liegt. Die echte Seite wird nie gefragt.
Gemessen wird die Zeit vom Seitenaufruf bis zum ersten Bild mit bedienbarem Startbildschirm, reihum mit allen Arten von Servern."""
import argparse, hashlib, http.server, json, os, re, socket, ssl, statistics, subprocess, sys, tempfile, threading, time
from playwright.sync_api import sync_playwright
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True; sys.path.insert(0, f'{W}/windows'); import server as paket  # der Server des Windows-Pakets
a = argparse.ArgumentParser(); a.add_argument('--bilder'); a.add_argument('--messen', type=int, default=0); a = a.parse_args()
HAT = re.search(r"'([^']+)'", open(f'{W}/app/version.js').read())[1]; NEU = '2099-01-05'
ordner = tempfile.TemporaryDirectory(); os.symlink(W, f'{ordner.name}/spiel'); paket.HIER = ordner.name
subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', f'{ordner.name}/k', '-out', f'{ordner.name}/z'], check=True, capture_output=True)
art, koepfe, neu = {'browser': NEU}, [], False

class Homepage(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        koepfe.append((self.command, self.path, dict(self.headers))); d = art.get('roh', json.dumps({'browser': art.get('browser'), 'pc': None})).encode()
        time.sleep(art.get('warte', 0))
        try:
            self.send_response(art.get('code', 200)); self.send_header('Access-Control-Allow-Origin', '*'); self.send_header('Cache-Control', 'no-cache'); self.send_header('Content-Length', str(len(d))); self.end_headers()
            if art.get('halb'): self.wfile.write(d[:3]); self.wfile.flush(); time.sleep(30)
            self.wfile.write(d)
        except OSError: pass
    do_OPTIONS = do_GET
class Seite(paket.Seite):
    """Das Spiel. Mit neu = True liegt dort eine neuere Fassung für den Service Worker bereit."""
    def do_GET(self):
        p = self.path.split('?')[0]
        if not neu or p not in ('/app/version.js', '/sw-liste.js'): return super().do_GET()
        v = open(f'{W}/app/version.js', 'rb').read(); n = v.replace(HAT.encode(), NEU.encode()); d = n
        if p == '/sw-liste.js': s = lambda b: hashlib.sha256(b).hexdigest(); d = re.sub(r'"stand": "\w+"', '"stand": "neu"', open(W + p).read().replace(s(v), s(n)).replace(f'"version": "{HAT}"', f'"version": "{NEU}"')).encode()
        self.send_response(200); self.send_header('Content-Type', 'text/javascript'); self.send_header('Content-Length', str(len(d))); self.end_headers(); self.wfile.write(d)
def starte(s): threading.Thread(target=s.serve_forever, daemon=True).start(); return s.server_address[1]
spiel = f"http://localhost:{starte(paket.Server(('127.0.0.1', 0), Seite))}/"
hs = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Homepage); hs.daemon_threads = True; k = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); k.load_cert_chain(f'{ordner.name}/z', f'{ordner.name}/k'); hs.socket = k.wrap_socket(hs.socket, server_side=True, do_handshake_on_connect=False); gut = starte(hs)
ohr = socket.create_server(('127.0.0.1', 0), backlog=200); stumm = ohr.getsockname()[1]  # nimmt Verbindungen an und sagt nie etwas
zu = socket.socket(); zu.bind(('127.0.0.1', 0)); taub = zu.getsockname()[1]  # lehnt ab

UHR = """addEventListener('DOMContentLoaded',()=>{const f=()=>{const b=document.querySelector('#blatt.titel button:not([disabled])');if(!b||!b.offsetHeight)return requestAnimationFrame(f);requestAnimationFrame(()=>{window.__bereit=performance.now()})};f()})"""
RECHTE = "()=>JSON.stringify([...document.querySelectorAll('#blatt button')].filter(b=>!b.closest('#neufassung')).map(b=>{const r=b.getBoundingClientRect();return [b.textContent,r.x,r.y,r.width,r.height]}))"
HINWEIS = "()=>document.querySelector('#neufassung')?.textContent??null"
fehler = []
def pruefe(was, ok, dazu=''):
    print('gut   ' if ok else 'FEHLER', was, dazu, flush=True); ok or fehler.append(was)

with sync_playwright() as pw:
    def browser(ziel): return pw.chromium.launch(channel='chrome', args=['--disable-gpu', '--ignore-certificate-errors', '--host-resolver-rules=' + (f'MAP battle-ironbloom.de:443 127.0.0.1:{ziel}, ' if ziel else '') + 'MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'])
    def seite(b, vp=(390, 844), sprache='de', dazu='', aus=False, c=None):
        c = c or b.new_context(viewport={'width': vp[0], 'height': vp[1]}, locale='de-DE'); c.add_init_script(UHR + (";localStorage.setItem('battle.neufassung','aus')" if aus else ''))
        p = c.new_page(); p.set_default_timeout(20000); p.anfragen, p.wann = [], []; p.on('request', lambda r: 'battle-ironbloom.de' in r.url and (p.anfragen.append(r), p.wann.append(time.time() * 1000))); p.on('pageerror', lambda e: fehler.append(str(e)))
        p.goto(f'{spiel}?sprache={sprache}&stil=retro{dazu}'); p.wait_for_function('window.__bereit'); return p
    def klick(p, text): p.locator('#blatt button', has_text=text).first.click()
    def bild(p, name):
        if a.bilder: p.wait_for_timeout(150); p.screenshot(path=f'{a.bilder}/browser_{name}.png')
    def ergebnis(p): klick(p, 'Einstellungen'); klick(p, 'Jetzt prüfen'); p.wait_for_function("!/Suche nach/.test(document.querySelector('#blatt h2').textContent)"); return p.locator('#blatt').inner_text().replace('\n', ' ')

    b = browser(gut)
    # 700 ms Ruhe vorab: Unter Last rückt der Startbildschirm auch ohne Prüfung noch zurecht, wenn die Schrift für ♪ ankommt
    for vp in ((390, 844), (390, 664), (320, 568), (844, 390), (1000, 600), (1000, 601), (1280, 720)):
        for sprache in ('de', 'en'):
            p = seite(b, vp, sprache); p.wait_for_timeout(700); vor = p.evaluate(RECHTE); leer = p.evaluate(HINWEIS); p.wait_for_selector('#neufassung button'); r = p.evaluate("()=>{const r=document.querySelector('#neufassung').getBoundingClientRect(),B=[...document.querySelectorAll('#blatt button')].filter(b=>!b.closest('#neufassung')).map(b=>b.getBoundingClientRect());return [r.left>=0&&r.right<=innerWidth&&r.top>=0,B.every(q=>q.top>=r.bottom||q.bottom<=r.top||q.left>=r.right||q.right<=r.left),r.height]}")
            t = p.evaluate(HINWEIS); pruefe(f'Hinweis {vp[0]}x{vp[1]} {sprache}: beide Versionen, kein Knopf verschoben oder verdeckt', leer == '' and HAT in t and NEU in t and vor == p.evaluate(RECHTE) and r[0] and r[1], str(r)); bild(p, f'hinweis_{vp[0]}x{vp[1]}_{sprache}'); p.context.close()
    p = seite(b); p.wait_for_selector('#neufassung button'); p.evaluate("()=>{window.open=(...a)=>{window.__auf=a}}"); klick(p, 'Zur Homepage'); pruefe('Knopf öffnet genau die Homepage', p.evaluate('window.__auf') == ['https://battle-ironbloom.de/', '_blank', 'noopener,noreferrer'])
    pruefe('Prüfen: neuere Fassung', NEU in ergebnis(p)); bild(p, 'jetzt_neuer'); klick(p, 'Zurück'); bild(p, 'einstellungen')
    m, w, h = koepfe[-1]; h = {k.lower(): v for k, v in h.items()}; pruefe('Anfrage ohne Kennung, Version, Cookie, Referrer und Vorabfrage', m == 'GET' and w == '/version.json' and not {'cookie', 'referer'} & set(h) and HAT not in json.dumps(h) and not any(x[0] == 'OPTIONS' for x in koepfe), ', '.join(sorted(h)))
    for was, neueart, soll in (('gleich', {'browser': HAT}, 'Alles aktuell'), ('null', {'browser': None}, 'Noch nichts'), ('kaputt', {'roh': '<html>'}, 'nicht erreichbar'), ('Fehler 404', {'code': 404, 'browser': NEU}, 'nicht erreichbar'), ('zu groß', {'roh': json.dumps({'browser': NEU, 'x': 'x' * 5000})}, 'nicht erreichbar'), ('langsam, 2 s', {'browser': NEU, 'warte': 2}, NEU), ('hängt nach den Kopfzeilen', {'browser': NEU, 'halb': 1}, 'nicht erreichbar')):
        art = neueart; c = b.new_context(viewport={'width': 390, 'height': 844}); p = seite(b, c=c); p.wait_for_timeout(1900 if 'warte' not in art and 'halb' not in art else 4200); h = p.evaluate(HINWEIS); ab = time.time(); t = ergebnis(p); dauer = time.time() - ab
        pruefe(f'{was}: beim Start {"Hinweis" if soll == NEU else "still"}, auf Knopfdruck „{soll}“', (NEU in h if soll == NEU else h == '') and soll in t and dauer < 6, f'{dauer:.1f} s'); bild(p, 'jetzt_' + re.sub(r'\W+', '_', was)); c.close()
    art = {'browser': NEU, 'warte': 2}
    p = seite(b); p.wait_for_function('performance.now()>window.__bereit+1700'); klick(p, 'Einzelpartie'); klick(p, 'Computer: Leicht'); p.wait_for_timeout(3000); pruefe('Partie begonnen, bevor die Antwort da ist: kein Hinweis', len(p.anfragen) == 1 and p.evaluate(HINWEIS) is None and p.locator('text=' + NEU).count() == 0)
    p.reload(); art = {'browser': NEU}; p.wait_for_selector('#neufassung button'); klick(p, 'Hilfe'); klick(p, 'Verstanden'); pruefe('Nächster Startbildschirm zeigt den gemerkten Hinweis sofort', NEU in p.evaluate(HINWEIS))
    n = len(koepfe); p = seite(b, aus=True); p.wait_for_timeout(4000); pruefe('Schalter aus: keine Anfrage', len(koepfe) == n and not p.anfragen); klick(p, 'Einstellungen'); bild(p, 'einstellungen_aus'); klick(p, 'Nach neuer Fassung sehen'); pruefe('Schalter gespeichert', p.evaluate("localStorage.getItem('battle.neufassung')") is None)
    # Als App: Der Service Worker läuft hier auf localhost mit ?pwa
    c = b.new_context(viewport={'width': 390, 'height': 844}); p = seite(b, dazu='&pwa', c=c); p.wait_for_function("navigator.serviceWorker.getRegistration().then(r=>!!r?.active)", timeout=120000)
    p.reload(); p.wait_for_selector('#neufassung button'); pruefe('App, Service Worker findet nichts: ein Hinweis', p.locator('#neufassung button').count() == 1)
    lager = p.evaluate("caches.keys().then(async K=>(await Promise.all(K.map(async k=>(await (await caches.open(k)).keys()).map(r=>r.url)))).flat())"); pruefe('Antwort nicht zwischengespeichert', len(lager) > 100 and not any('version.json' in u for u in lager), f'{len(lager)} Dateien')
    neu = True; p.reload(); p.wait_for_function("/liegt bereit/.test(document.querySelector('#fassung')?.textContent)", timeout=120000); p.wait_for_timeout(3000); pruefe('App, Service Worker hat die neue Fassung: kein doppelter Hinweis', p.evaluate(HINWEIS) == '', p.evaluate("document.querySelector('#fassung').textContent")); bild(p, 'app_bereit'); neu = False; b.close()

    # Hängende Server: Start und Bedienung gehen weiter
    b = browser(stumm); p = seite(b); p.wait_for_function('performance.now()>window.__bereit+1700'); ab = time.time(); klick(p, 'Einheiten'); klick(p, 'Zurück'); pruefe('Hängender Server: Bedienung läuft weiter', len(p.anfragen) == 1 and time.time() - ab < 1, f'{(time.time() - ab) * 1000:.0f} ms für zwei Klicks')
    p.wait_for_timeout(5500); pruefe('Hängender Server: nach 5 s abgebrochen, still', p.anfragen[0].failure is not None and p.evaluate(HINWEIS) == ''); b.close()
    for was, ziel in (('Server lehnt ab', taub), ('Name nicht auflösbar', None)): b = browser(ziel); p = seite(b); p.wait_for_timeout(2500); pruefe(f'{was}: still, auf Knopfdruck „nicht erreichbar“', p.evaluate(HINWEIS) == '' and 'nicht erreichbar' in ergebnis(p)); b.close()

    if a.messen:
        ARTEN = {'Prüfung aus': (gut, True), 'schneller Server': (gut, False), 'nimmt an, antwortet nie': (stumm, False), 'Name nicht auflösbar': (None, False)}; Z, vorher = {n: [] for n in ARTEN}, []
        for lauf in range(a.messen + 1):
            L = list(ARTEN.items()); L = L[lauf % 4:] + L[:lauf % 4]
            for n, (ziel, aus) in L:
                b = browser(ziel); p = seite(b, (1280, 720), aus=aus); t = p.evaluate('window.__bereit'); p.wait_for_timeout(1800)
                if lauf: Z[n].append(t)  # der erste Durchgang wärmt nur vor
                if not aus: vorher.append(p.wann[0] - p.evaluate('performance.timeOrigin') - t if p.anfragen else None)
                else: vorher += [None] if p.anfragen else []
                b.close()
        print(f'\nMillisekunden bis zum bedienbaren Startbildschirm, je {a.messen} Läufe'); grund = statistics.median(Z['Prüfung aus']); streu = max(Z['Prüfung aus']) - min(Z['Prüfung aus'])
        for n, L in Z.items(): print(f'  {n:26} Median {statistics.median(L):6.0f}  von {min(L):.0f} bis {max(L):.0f}  Streuung {statistics.stdev(L):.0f}')
        pruefe('Kein Unterschied über die normale Streuung hinaus', all(abs(statistics.median(L) - grund) <= streu for L in Z.values())); pruefe('Jede Anfrage begann nach dem bedienbaren Startbildschirm', None not in vorher and min(vorher) > 500, f'frühestens {min(v for v in vorher if v is not None):.0f} ms danach')
print('ERGEBNIS', 'gut' if not fehler else fehler); sys.exit(bool(fehler))
