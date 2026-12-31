"""Sucht im englischen Lauf nach deutschen Resttexten. Braucht Playwright und Chrome, startet einen eigenen Server auf freiem Port.
Aufruf: python3 werkzeuge/sprachprobe.py [Teil …]   Teile: menue missionen retro bleistift pixel amiga drei fern filme gleich
„gleich“ spielt dieselbe Partie deutsch und englisch, wechselt dazwischen die Sprache und vergleicht den gespeicherten Stand.
Gesammelt wird jeder Text, der je im Dokument stand, dazu Text auf Zeichenflächen und die Liste der fehlenden Schlüssel."""
import functools, http.server, json, os, random, re, subprocess, sys, threading
from playwright.sync_api import sync_playwright
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Still(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Still, directory=W)); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{srv.server_port}/'
VOR = 'battle-see.' if 'see-probe' in open(f'{W}/app/version.js').read() else 'battle.'
LISTE = json.loads(subprocess.run(['node', f'{W}/werkzeuge/sprachen.mjs', '--json'], capture_output=True, text=True, check=True).stdout)
GLEICH = set(LISTE['en'].values())
# Einzelne Buchstaben zählen nicht: Am Kartenrand stehen Spalten A, B, C …
KEYS = {k.split('|')[-1].strip() for k, v in LISTE['en'].items() if k.split('|')[-1] != v and len(k.split('|')[-1]) > 1 and not k.isupper()} - {v.strip() for v in GLEICH}
WORT = re.compile(r"[äöüÄÖÜß„]|\b(der|das|und|oder|nicht|ist|sind|ein|eine|einen|Runde|Runden|Zug|Feld|Felder|Einheit|Einheiten|mit|auf|von|noch|nur|hier|dein|deine|du|wird|zu|zum|zur|kein|keine|Gegner|Kampf|Angriff|Weiter|Fertig|Boden|Luft|Weite|Partei|Lager|Karte|Fabrik|Bergwerk|Labor|LP)\b")
JS = """(()=>{const T=window.__T=new Set(),n=s=>{s=(s??'').trim();if(s)T.add(s)};
const el=e=>{if(e.nodeType===3){if(!/^(SCRIPT|STYLE)$/.test(e.parentNode?.nodeName))n(e.data);return}if(e.nodeType!==1)return;for(const a of ['title','aria-label','placeholder','alt'])if(e.hasAttribute(a))n(e.getAttribute(a));for(const k of e.childNodes)el(k)};
new MutationObserver(L=>{for(const m of L){if(m.type==='childList')m.addedNodes.forEach(el);else el(m.target)}}).observe(document,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder','alt']});
for(const f of ['fillText','strokeText']){const o=CanvasRenderingContext2D.prototype[f];CanvasRenderingContext2D.prototype[f]=function(s,...a){n(String(s));return o.call(this,s,...a)}}})()"""
MISS = re.findall(r"datei: '([a-z0-9]+)'", open(f'{W}/app/missionen.js').read())
FUND, TEXTE, FEHLT, FEHLER, GEKLICKT = {}, set(), set(), [], set()
def ernte(p, wo):
    r = p.evaluate("()=>{const L=[...window.__T];window.__T.clear();return [L,window.battle?.fehlende()??[]]}")
    FEHLT.update(r[1]); TEXTE.update(r[0])
    for t in r[0]:
        if t != 'Menü' and (WORT.search(t) or t in KEYS):  # „Menü“ steht fest in index.html und wird beim Start ersetzt
            FUND.setdefault(t[:160], wo)
def seite(b, vp=(1280, 720), sprache='en', stil='retro', dazu='', lager={}):
    c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, locale='en-US', reduced_motion='reduce', has_touch=vp[0] < 900, is_mobile=vp[0] < 900)
    c.route('**/*', lambda r: r.continue_() if r.request.url.startswith((U, 'data:', 'blob:')) else r.abort())
    c.route('https://battle-ironbloom.de/**', lambda r: r.fulfill(status=204, headers={'Access-Control-Allow-Origin': '*'}))  # keine Versionsabfrage aus der Probe
    c.add_init_script(JS); p = c.new_page(); p.set_default_timeout(60000)
    p.on('pageerror', lambda e: FEHLER.append((str(e)+' '+(e.stack or '')).replace(U,'')[:500]))
    if lager: p.goto(U + 'manifest.json'); p.evaluate("L=>{for(const[k,v]of Object.entries(L))localStorage.setItem(k,v)}", {VOR + k: json.dumps(v) for k, v in lager.items()})
    p.goto(f'{U}?sprache={sprache}&stil={stil}{dazu}'); p.wait_for_selector('#blatt.titel'); return p
def klick(p, text):
    p.evaluate("t=>{const b=[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&!b.disabled).find(b=>b.innerText.trim()===t||b.innerText.trim().startsWith(t));if(!b)throw new Error('kein Knopf '+t+' in '+[...document.querySelectorAll('button')].map(b=>b.innerText).join('|').slice(0,300));b.click()}", text); p.wait_for_timeout(60)
TABU = re.compile(r'Language|Update App|Homepage|Check Now|Save as File|Load from File|Reload|Back Up|Restart|Graphics Style|Draw Sparingly|Sparing')
def affe(p, wo, schritte, rng, tabu=None):
    """Klickt, was noch nie geklickt wurde, sonst zufällig, dazwischen Felder auf der Karte."""
    for i in range(schritte):
        try:
            B = p.evaluate("()=>[...document.querySelectorAll('button')].map((b,i)=>[i,b.innerText.trim()||b.id,!!b.offsetParent&&!b.disabled]).filter(b=>b[2])")
            blatt = p.evaluate("()=>document.querySelector('#blatt').childElementCount>0")
            B = [x for x in B if not TABU.search(x[1]) and not (tabu and re.search(tabu, x[1])) and (not blatt or x[1] not in ('menue', '☰'))]
            if not blatt and (not B or rng.random() < .55):
                E = p.evaluate("()=>{const a=document.querySelector('#feld canvas')?.getBoundingClientRect();return a?[a.x,a.y,a.width,a.height]:null}")
                if E: p.mouse.click(E[0] + E[2] * rng.uniform(.05, .95), E[1] + E[3] * rng.uniform(.12, .85)); p.wait_for_timeout(40)
            elif B:
                n = [x for x in B if re.sub(r'\d+', '#', x[1]) not in GEKLICKT] or B; x = rng.choice(n); GEKLICKT.add(re.sub(r'\d+', '#', x[1]))
                p.evaluate("i=>document.querySelectorAll('button')[i]?.click()", x[0]); p.wait_for_timeout(120)
        except Exception as e:
            if 'Execution context' not in str(e): FEHLER.append(f'{wo}: {str(e)[:160]}')
            p.wait_for_timeout(500)
        if i % 10 == 9: ernte(p, wo)
    ernte(p, wo)
VET = [dict(typ=t, seite='A', ep=99, abschuesse=n, name=n, kann=[]) for n, t in enumerate(['panzer', 'kundschafter', 'raketenwerfer'])]
def stand(bis=None, alles=False, **mehr):
    E = MISS if alles else MISS[:MISS.index(bis)] if bis else []
    return dict(erledigt=E, stufe='mittel', bilanz={m: dict(runde=5, verluste=1, abschuesse=3) for m in E}, stand=dict(seite='A', kader=[], tafel=[], benannt=0, technik=[], forschung=0, funde=[], **mehr))
def mission(b, m, stil, rng, schritte, vp=(1280, 720)):
    p = seite(b, vp, stil=stil, lager={'kampagne': stand(m), 'filme': json.loads(FILMNAMEN)}); wo = f'{stil}:{m}'
    klick(p, 'Continue Campaign'); ernte(p, wo)
    p.evaluate("()=>{const b=[...document.querySelectorAll('.welt [data-ort], .welt button, .welt g')];}")
    for _ in range(3):
        if p.evaluate("()=>[...document.querySelectorAll('button')].some(b=>/^Start Mission/.test(b.innerText))"): break
        p.evaluate("()=>[...document.querySelectorAll('button')].find(b=>/^Next/.test(b.innerText))?.click()"); p.wait_for_timeout(100)
    klick(p, 'Start Mission'); p.wait_for_timeout(150); ernte(p, wo)
    klick(p, "Let's Go"); p.wait_for_function("()=>window.battle.p?.zustand&&!document.querySelector('#kopf').hidden", timeout=90000); p.wait_for_timeout(300)
    affe(p, wo, schritte, rng, tabu=r'^(Main Menu|Start Screen|Home)$'); p.context.close()
FILMNAMEN = subprocess.run(['node', '-e', f"import('{W}/app/missionen.js').then(m=>console.log(JSON.stringify(Object.keys(m.FILME))))"], capture_output=True, text=True, check=True).stdout
def gleich(b):
    """Dieselben Klicks nach Knopfnummer in beiden Sprachen, die Uhr steht fest. Danach Sprachwechsel mitten in der Partie."""
    E = {}
    for sp in ('de', 'en'):
        rng = random.Random(3); p = seite(b, sprache=sp, lager={'kampagne': stand('m2'), 'filme': json.loads(FILMNAMEN)}); T = lambda de, en: klick(p, de if sp == 'de' else en); S = []
        p.evaluate("()=>{const t=1.8e12;Date.now=()=>t}")
        T('Kampagne fortsetzen', 'Continue Campaign'); T('Mission beginnen', 'Start Mission'); T('Los geht’s', "Let's Go"); p.wait_for_function("()=>window.battle.p?.zustand&&!document.querySelector('#kopf').hidden"); p.wait_for_timeout(500)
        for i in range(140):
            p.wait_for_function("()=>!window.battle.spielt", timeout=90000)
            K = p.evaluate("()=>[...document.querySelectorAll('#blatt button,#knoepfe button')].map((b,i)=>[i,b.offsetParent&&!b.disabled&&(b.closest('#blatt')||!document.querySelector('#blatt').childElementCount)]).filter(b=>b[1]).map(b=>b[0])"); blatt = p.evaluate("()=>document.querySelector('#blatt').childElementCount>0")
            if i % 8 == 7 and p.evaluate("()=>{const b=document.querySelector('#blatt').childElementCount?null:[...document.querySelectorAll('#knoepfe button')].find(b=>/^(Zug beenden|Angriff beenden|Beenden|Fertig.*|End Turn|End Attack|End|Done.*)$/.test(b.innerText.trim()));b?.click();return !!b}"): pass
            elif K and (blatt or rng.random() < .5): p.evaluate("i=>document.querySelectorAll('#blatt button,#knoepfe button')[i].click()", K[0] if blatt else rng.choice(K))
            else:
                e = p.evaluate("()=>{const a=document.querySelector('#feld canvas').getBoundingClientRect();return [a.x,a.y,a.width,a.height]}"); p.mouse.click(e[0] + e[2] * rng.uniform(.1, .9), e[1] + e[3] * rng.uniform(.3, .85))
            p.wait_for_timeout(120); S.append(p.evaluate("()=>JSON.stringify(window.battle.p)"))
        E[sp] = S, p.evaluate("()=>window.battle.p.zustand.runde"), {k: v for k, v in p.evaluate("()=>({...localStorage})").items() if not k.endswith('.sprache')}
        if sp == 'en':
            for _ in range(20):
                if p.evaluate("()=>[...document.querySelectorAll('#blatt button')].some(b=>/^Language/.test(b.innerText))"): break
                p.wait_for_function("()=>!window.battle.spielt", timeout=90000)
                p.evaluate("()=>(document.querySelector('#blatt button')??document.querySelector('#menue')).click()"); p.wait_for_timeout(200)
            vor = p.evaluate("()=>JSON.stringify(window.battle.p)")
            with p.expect_navigation(): klick(p, 'Language')
            p.wait_for_function("()=>window.battle?.sprache==='de'&&window.battle.p?.zustand&&!document.querySelector('#kopf').hidden", timeout=90000); p.wait_for_timeout(800)
            nach = p.evaluate("()=>JSON.stringify(window.battle.p)"); print('Wechsel mitten in der Partie: Stand', 'gleich' if nach == vor else 'VERSCHIEDEN', '| Adresse', p.url.split('/')[-1], '| Menü:', p.evaluate("()=>document.querySelector('#menue').ariaLabel"))
            if nach != vor: FEHLER.append('Sprachwechsel verändert die Partie')
        p.context.close()
    n = next((i for i, (x, y) in enumerate(zip(E['de'][0], E['en'][0])) if x != y), None); lager = E['de'][2] == E['en'][2]
    print('Gleiche Partie:', len(E['de'][0]), 'Schritte, Runde', E['de'][1], '| erster Unterschied:', n, '| Speicher gleich:', lager)
    if n is not None or not lager or E['de'][1] < 2: FEHLER.append('Partie hängt von der Sprache ab oder kam nicht voran')
if __name__ == '__main__':
    teile = sys.argv[1:] or ['menue', 'missionen', 'retro', 'bleistift', 'pixel', 'amiga', 'drei', 'fern', 'filme', 'gleich']; rng = random.Random(7)
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for t in teile:
            if t == 'menue':
                for lager in ({}, {'kampagne': stand(alles=True)}): p = seite(b, lager=lager); affe(p, 'menue', 160, rng); p.context.close()
            elif t == 'missionen':
                for m in MISS: mission(b, m, 'retro', rng, 45)
            elif t == 'filme':
                p = seite(b, dazu='&filme'); klick(p, 'Videos'); ernte(p, t); p.context.close()
            elif t == 'fern': p = seite(b); klick(p, 'Remote Game'); affe(p, t, 60, rng); p.context.close()
            elif t == 'gleich': gleich(b)
            else:
                for m in ('m1', 'm8', 's3', 'o4'): mission(b, m, {'drei': 'standard'}.get(t, t), rng, 60 if t != 'drei' else 25)
            print(t, 'fertig,', len(TEXTE), 'Texte', flush=True)
        b.close()
    print('Fehler:', len(FEHLER), *sorted(set(FEHLER))[:12], sep='\n  '); print('Ohne Schlüssel:', *sorted(FEHLT)[:40], sep='\n  '); print('Deutsch:', len(FUND), *[f'{w}: {x}' for x, w in list(FUND.items())[:60]], sep='\n  ')
    sys.exit(bool(FUND or FEHLT or FEHLER))
