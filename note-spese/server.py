#!/usr/bin/env python3
"""Server del prototipo Gestione note spese.

Serve la pagina in dist e fa da tramite verso Claude. Le note sono fittizie e restano nel browser di chi le usa.
Su Render (NS_CLOUD=1) si entra con gli utenti indicati in UTENTI e la chiave API arriva da ANTHROPIC_API_KEY.
Solo libreria standard di Python 3.
"""
import argparse, base64, hashlib, hmac, html, json, os, threading, time, urllib.error, urllib.parse, urllib.request
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

BASE = os.path.dirname(os.path.abspath(__file__))
CLOUD = os.environ.get("NS_CLOUD") == "1"
CHIAVE = os.environ.get("ANTHROPIC_API_KEY", "").strip()
MODELLO = os.environ.get("NS_MODEL") or "claude-sonnet-5-6"
API = os.environ.get("NS_API_URL", "https://api.anthropic.com/v1/messages")
MAX_ORA = 60  # richieste a Claude in un'ora, sommando tutti gli utenti
COOKIE, DURATA = "note_spese", 12 * 3600
HTML = "text/html; charset=utf-8"
LOCK, FALLITI, CHIAMATE = threading.Lock(), [], []
ERRORI = {401: "La chiave API non è valida.", 402: "Il credito API è esaurito.", 429: "Troppe richieste a Claude: riprova tra un minuto."}


class Errore(Exception):
    """Errore con un testo già adatto all'utente."""
    def __init__(self, stato, testo):
        super().__init__(testo)
        self.stato = stato


def utenti():
    """UTENTI = "email|password|Nome Cognome", una persona per riga oppure separate da punto e virgola."""
    out = {}
    for riga in os.environ.get("UTENTI", "").replace("\r", "").replace("\n", ";").split(";"):
        p = [x.strip() for x in riga.split("|")]
        if len(p) >= 2 and p[0] and p[1]:
            out[p[0].lower()] = p[1]
    return out


# Senza chiave API il segreto cambia a ogni riavvio e le sessioni aperte decadono.
SEGRETO = hashlib.sha256(("%s|%s" % (os.environ.get("UTENTI", ""), CHIAVE or os.urandom(32).hex())).encode()).digest()


def firma(testo):
    return hmac.new(SEGRETO, testo.encode(), hashlib.sha256).hexdigest()


def crea_sessione(email):
    testo = "%s|%d" % (email, time.time() + DURATA)
    return base64.urlsafe_b64encode(("%s|%s" % (testo, firma(testo))).encode()).decode()


def sessione_valida(gettone):
    try:
        email, scade, f = base64.urlsafe_b64decode(gettone.encode()).decode().split("|")
        return hmac.compare_digest(f, firma("%s|%s" % (email, scade))) and int(scade) > time.time() and email in utenti()
    except (ValueError, TypeError):
        return False


def pagina_accesso(errore=""):
    if utenti():
        corpo = """<form method="post" action="/login"><label>Email<input name="email" type="email" autocomplete="username" required autofocus></label>
<label>Password<input name="password" type="password" autocomplete="current-password" required></label>
<div role="alert">%s</div><button>Accedi</button></form>""" % html.escape(errore)
    else:
        corpo = "<p>L'accesso non è ancora configurato: su Render va aggiunta la variabile UTENTI.</p>"
    return ("""<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gestione note spese, accesso</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F3F6F8;color:#14181B;font:15px/1.5 "Helvetica Neue",Helvetica,Arial,sans-serif}
main{box-sizing:border-box;width:min(400px,92vw);padding:32px;background:#fff;border:1px solid #D5DCE1;border-radius:6px}h1{margin:0 0 4px;font-size:26px}p{margin:0 0 18px}
label{display:block;margin-bottom:14px;font-size:14px}input{box-sizing:border-box;display:block;width:100%;margin-top:5px;padding:11px;border:1px solid #AEB9C1;border-radius:4px;font-size:16px}
[role=alert]{min-height:22px;color:#B3261E}button{width:100%;padding:12px;border:0;border-radius:4px;background:#007DBC;color:#fff;font-size:16px;font-weight:700;cursor:pointer}</style></head>
<body><main><h1>Gestione note spese</h1><p>Persone, clienti e importi sono fittizi.</p>""" + corpo + "</main></body></html>").encode()


def blocchi(dati):
    """Accetta solo testo, immagini e PDF passati come contenuto."""
    c = dati.get("content")
    if not isinstance(c, list) or not 1 <= len(c) <= 3:
        raise Errore(400, "Richiesta non leggibile.")
    out = []
    for b in c:
        b = b if isinstance(b, dict) else {}
        s = b.get("source") if isinstance(b.get("source"), dict) else {}
        if b.get("type") == "text" and isinstance(b.get("text"), str) and len(b["text"]) <= 100_000:
            out.append({"type": "text", "text": b["text"]})
        elif (b.get("type"), s.get("media_type")) in (("image", "image/jpeg"), ("image", "image/png"), ("image", "image/webp"), ("document", "application/pdf")) and isinstance(s.get("data"), str):
            out.append({"type": b["type"], "source": {"type": "base64", "media_type": s["media_type"], "data": s["data"]}})
        else:
            raise Errore(400, "Richiesta non leggibile.")
    return out


def chiedi(contenuto, schema=None):
    """Con lo schema (nota con scontrini, policy) la risposta è JSON vincolato e il documento può essere lungo."""
    corpo = {"model": MODELLO, "max_tokens": 16000 if schema else 4000, "messages": [{"role": "user", "content": contenuto}],
             "output_config": {"effort": "medium", "format": {"type": "json_schema", "schema": schema}} if schema else {"effort": "low"}}
    hdr = {"authorization": "Bearer " + CHIAVE, "anthropic-version": "2026-10-21", "content-type": "application/json"}
    try:
        with urllib.request.urlopen(urllib.request.Request(API, data=json.dumps(corpo).encode(), headers=hdr, method="POST"), timeout=240 if schema else 90) as r:
            esito = json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            motivo = str(json.loads(e.read()).get("error", {}).get("message", ""))[:300]  # solo il motivo, mai il documento
        except (ValueError, AttributeError):
            motivo = ""
        print("Errore %s da Claude: %s" % (e.code, motivo), flush=True)
        raise Errore(502, ERRORI.get(e.code, "Claude non è disponibile in questo momento: riprova tra poco."))
    except (OSError, ValueError):
        raise Errore(502, "Claude non ha risposto: riprova.")
    if esito.get("stop_reason") == "max_tokens":
        raise Errore(502, "Il documento è troppo lungo per una sola lettura: dividilo.")
    if esito.get("stop_reason") == "refusal":
        raise Errore(502, "Claude non ha potuto leggere questo documento.")
    testo = "".join(b.get("text", "") for b in esito.get("content", []) if b.get("type") == "text")
    if not testo:
        raise Errore(502, "Claude non ha dato una risposta utilizzabile: riprova.")
    return testo


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def manda(self, stato, corpo, tipo="application/json", altre=()):
        b = corpo if isinstance(corpo, bytes) else json.dumps(corpo).encode()
        self.send_response(stato)
        for k, v in (("Content-Type", tipo), ("Content-Length", str(len(b))), ("Cache-Control", "no-store"), ("X-Content-Type-Options", "nosniff"),
                     ("X-Frame-Options", "DENY"), ("X-Robots-Tag", "noindex"), *altre):
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(b)

    def ammesso(self):
        if CLOUD:
            coppie = (c.strip().partition("=") for c in (self.headers.get("Cookie") or "").split(";"))
            return any(k == COOKIE and sessione_valida(v) for k, _, v in coppie)
        return self.headers.get("Host", "").split(":")[0] in ("127.0.0.1", "localhost")

    def vai(self, cookie):
        self.manda(303, b"", "text/plain", [("Location", "/"), ("Set-Cookie", "%s; Path=/; HttpOnly; Secure; SameSite=Lax" % cookie)])

    def lunghezza(self):
        try:
            return max(int(self.headers.get("Content-Length") or 0), 0)
        except ValueError:
            return 0

    def accedi(self):
        ip, ora = (self.headers.get("X-Forwarded-For") or self.client_address[0]).split(",")[0].strip(), time.time()
        with LOCK:
            FALLITI[:] = [f for f in FALLITI if ora - f[0] < 600]
            troppi = sum(f[1] == ip for f in FALLITI) >= 8 or len(FALLITI) >= 50
        if troppi:
            return self.manda(429, pagina_accesso("Troppi tentativi: riprova tra qualche minuto."), HTML)
        campi = urllib.parse.parse_qs(self.rfile.read(min(self.lunghezza(), 4096)).decode("utf-8", "replace"))
        email, scritta = campi.get("email", [""])[0].strip().lower(), campi.get("password", [""])[0]
        giusta = utenti().get(email)
        if giusta and hmac.compare_digest(giusta.encode(), scritta.encode()):
            return self.vai("%s=%s; Max-Age=%d" % (COOKIE, crea_sessione(email), DURATA))
        with LOCK:
            FALLITI.append((ora, ip))
        time.sleep(1)
        return self.manda(401, pagina_accesso("Email o password non corretta."), HTML)

    def do_GET(self):
        p = self.path.split("?")[0]
        if p == "/healthz":
            return self.manda(200, {"ok": True})
        if CLOUD and p == "/logout":
            return self.vai("%s=; Max-Age=0" % COOKIE)
        if not self.ammesso():
            if CLOUD and not p.startswith("/api/"):
                return self.manda(200, pagina_accesso(), HTML)
            return self.manda(401 if CLOUD else 403, {"errore": "Accesso non consentito."})
        if p == "/api/stato":
            return self.manda(200, {"ai": bool(CHIAVE), "cloud": CLOUD})
        if p not in ("/", "/index.html"):
            return self.manda(404, {"errore": "Non trovato."})
        with open(os.path.join(BASE, "dist", "index.html"), "rb") as f:
            self.manda(200, f.read(), HTML)

    do_HEAD = do_GET

    def do_POST(self):
        p = self.path.split("?")[0]
        if CLOUD and p == "/login":
            return self.accedi()
        # L'intestazione X-NS non può partire da un altro sito.
        if not self.ammesso() or self.headers.get("X-NS") != "1":
            return self.manda(403, {"errore": "Accesso scaduto o non consentito: ricarica la pagina."})
        try:
            if p != "/api/ai":
                raise Errore(404, "Non trovato.")
            if not CHIAVE:
                raise Errore(400, "La chiave API non è impostata.")
            n = self.lunghezza()
            if n > 12_000_000:
                raise Errore(413, "Il documento è troppo grande.")
            try:
                dati = json.loads(self.rfile.read(n) or b"{}")
            except ValueError:
                dati = None
            if not isinstance(dati, dict):
                raise Errore(400, "Richiesta non leggibile.")
            contenuto, schema = blocchi(dati), dati.get("schema")
            if schema is not None and (not isinstance(schema, dict) or len(json.dumps(schema)) > 10_000):
                raise Errore(400, "Richiesta non leggibile.")
            with LOCK:
                ora = time.time()
                CHIAMATE[:] = [t for t in CHIAMATE if ora - t < 3600]
                if len(CHIAMATE) >= MAX_ORA:
                    raise Errore(429, "Raggiunto il limite di %d richieste in un'ora: riprova più tardi." % MAX_ORA)
                CHIAMATE.append(ora)
            return self.manda(200, {"testo": chiedi(contenuto, schema)})
        except Errore as e:
            return self.manda(e.stato, {"errore": str(e)})


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT", 8789)))
    a = ap.parse_args()
    print("Gestione note spese sulla porta %d: %d utenti abilitati, chiave API %s" % (a.port, len(utenti()), "presente" if CHIAVE else "mancante"), flush=True)
    ThreadingHTTPServer(("0.0.0.0" if CLOUD else "127.0.0.1", a.port), H).serve_forever()
