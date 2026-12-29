"""Prova il server online con un finto Claude: python3 tests/prova_server.py"""
import http.client, json, os, subprocess, sys, threading, time, urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VISTE = []


class Finto(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        VISTE.append((dict(self.headers), json.loads(self.rfile.read(int(self.headers["Content-Length"])))))
        b = b'{"content":[{"type":"text","text":"ok"}]}'
        self.send_response(200); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)


f = HTTPServer(("127.0.0.1", 8931), Finto); threading.Thread(target=f.serve_forever, daemon=True).start()


def avvia(porta, **env):
    p = subprocess.Popen([sys.executable, "server.py", "--port", str(porta)], cwd=QUI, env={**os.environ, "NS_CLOUD": "1", **env}, stdout=subprocess.DEVNULL); time.sleep(1); return p


def chiama(porta, metodo, via, corpo=None, h={}):
    c = http.client.HTTPConnection("127.0.0.1", porta); c.request(metodo, via, corpo, h); r = c.getresponse(); return r.status, r.read().decode(), r.getheader("Set-Cookie") or ""


a = avvia(8932, UTENTI="", ANTHROPIC_API_KEY="")
b = avvia(8933, UTENTI="prova@esempio.it|prova-locale|Prova", ANTHROPIC_API_KEY="finta", NS_API_URL="http://127.0.0.1:8931/")
try:
    s, t, _ = chiama(8932, "GET", "/"); assert s == 200 and "non è ancora configurato" in t
    assert chiama(8932, "GET", "/healthz")[0] == 200
    s, t, _ = chiama(8933, "GET", "/index.html"); assert "type=\"password\"" in t and "NS2612" not in t and "Controllo note" not in t
    assert chiama(8933, "GET", "/api/stato")[0] == 401
    ct = {"Content-Type": "application/x-www-form-urlencoded"}
    assert chiama(8933, "POST", "/login", "email=prova@esempio.it&password=x", ct)[0] == 401
    s, _, ck = chiama(8933, "POST", "/login", urllib.parse.urlencode({"email": "prova@esempio.it", "password": "prova-locale"}), ct); assert s == 303
    h = {"Cookie": ck.split(";")[0]}
    assert "Controllo note" in chiama(8933, "GET", "/", None, h)[1]
    assert chiama(8933, "GET", "/server.py", None, h)[0] == 404
    q = json.dumps({"content": [{"type": "text", "text": "ciao"}]})
    assert chiama(8933, "POST", "/api/ai", q, h)[0] == 403
    assert chiama(8933, "POST", "/api/ai", q, {**h, "X-NS": "1"})[:2] == (200, '{"testo": "ok"}')
    assert chiama(8933, "POST", "/api/ai", '{"content":[{"type":"x"}]}', {**h, "X-NS": "1"})[0] == 400
    assert VISTE[0][1]["model"] == "claude-sonnet-5-6" and len(VISTE) == 1
    print("Tutto in ordine")
finally:
    a.terminate(); b.terminate()
