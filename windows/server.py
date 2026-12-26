"""Kleiner Webserver fuer Battle, braucht nur Python ab 3.7. Start ueber "Battle starten.bat"."""
import http.server, os, socket, socketserver, sys, threading, urllib.request, webbrowser

HIER = os.path.dirname(os.path.abspath(__file__))
# Feste Dateitypen: Windows liefert fuer .js sonst je nach Rechner "text/plain", dann laedt das Spiel nicht.
TYPEN = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
         '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg'}


def port():
    try:
        with open(os.path.join(HIER, '.env'), encoding='utf-8-sig') as f:
            for zeile in f:
                if zeile.startswith('BATTLE_PORT='):
                    return int(zeile.split('=', 1)[1])
    except (OSError, ValueError):
        pass
    return 8090


class Seite(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=os.path.join(HIER, 'spiel'), **k)

    def guess_type(self, pfad):
        return TYPEN.get(os.path.splitext(pfad)[1].lower(), 'application/octet-stream')

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def list_directory(self, pfad):
        self.send_error(403)

    def log_message(self, *a):
        pass


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = os.name != 'nt'  # unter Windows koennten sonst zwei Programme denselben Port belegen

    def server_bind(self):
        if hasattr(socket, 'SO_EXCLUSIVEADDRUSE'):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]

    def handle_error(self, *a):
        pass  # abgebrochene Verbindungen des Browsers sind harmlos


def main():
    nr = port()
    adresse = 'http://localhost:%d/' % nr
    if not os.path.isfile(os.path.join(HIER, 'spiel', 'index.html')):
        print('  Der Ordner "spiel" fehlt. Bitte die ZIP-Datei zuerst entpacken.')
        return 1
    try:
        server = Server(('127.0.0.1', nr), Seite)  # nur von diesem Rechner aus erreichbar
    except (OSError, OverflowError):
        try:
            with urllib.request.urlopen(adresse, timeout=3) as a:
                laeuft = b'<title>Battle' in a.read(3000)
        except OSError:
            laeuft = False
        if laeuft:
            print('  Battle laeuft schon: ' + adresse)
            webbrowser.open(adresse)
            return 0
        print('  Die Nummer %d ist belegt oder gesperrt.' % nr)
        print('  In der Datei .env eine andere eintragen, zum Beispiel BATTLE_PORT=8095.')
        return 1
    print('\n  Battle laeuft: ' + adresse)
    print('  Dieses Fenster offen lassen. Zum Beenden einfach schliessen.\n', flush=True)
    threading.Timer(0.5, webbrowser.open, [adresse]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == '__main__':
    sys.exit(main())
