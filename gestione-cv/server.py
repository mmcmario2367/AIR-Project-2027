#!/usr/bin/env python3
"""Server del prototipo Gestione CV.

Serve l'applicazione compilata (cartella dist) e fa da tramite verso le API di Claude per la lettura dei CV.
Su Render (GCV_CLOUD=1) la chiave arriva da ANTHROPIC_API_KEY e si entra con gli utenti indicati in UTENTI;
in locale si inserisce in Impostazioni e resta su questo computer (dati/impostazioni.json).
La pagina non vede mai la chiave e può chiedere solo la lettura di un CV o la preparazione di un modello. Il contenuto dei CV non viene conservato né scritto nei registri.
Solo libreria standard di Python 3.
"""
import argparse, base64, hashlib, hmac, html, json, os, posixpath, ssl, subprocess, threading, time, urllib.error, urllib.parse, urllib.request
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

BASE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(BASE, "dist")
DATI = os.path.join(BASE, "dati")
SETF = os.path.join(DATI, "impostazioni.json")
CLOUD = os.environ.get("GCV_CLOUD") == "1"
API = os.environ.get("GCV_API_URL", "https://api.anthropic.com/v1/messages")
MODELLI = ["claude-sonnet-5-6", "claude-opus-5-6"]
MAX_ORA = 60  # letture all'ora, sommando tutti gli utenti
LETTURE, LOCK = [], threading.Lock()
TIPI = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
        ".woff": "font/woff", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".json": "application/json"}


class Errore(Exception):
    """Errore con un testo già adatto all'utente."""
    def __init__(self, stato, testo):
        super().__init__(testo)
        self.stato = stato


# ---------------- impostazioni ----------------
def carica():
    base = {"chiave": "", "modello": MODELLI[0]}
    if CLOUD:
        return {"chiave": os.environ.get("ANTHROPIC_API_KEY", "").strip(), "modello": os.environ.get("GCV_MODEL") or MODELLI[0]}
    try:
        with open(SETF) as f:
            return {**base, **json.load(f)}
    except (OSError, ValueError):
        return base


def salva(s):
    os.makedirs(DATI, exist_ok=True)
    with os.fdopen(os.open(SETF, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f:
        json.dump(s, f)


def pubbliche(s):
    k = s["chiave"]
    return {"ai": bool(k), "cloud": CLOUD, "finale": k[-4:] if k else "", "modello": s["modello"], "modelli": MODELLI}


# ---------------- accesso su Render ----------------
COOKIE, DURATA = "gestione_cv", 12 * 3600
FALLITI = []  # (momento, indirizzo) degli accessi non riusciti negli ultimi 10 minuti


def utenti():
    """UTENTI = "email|password|Nome Cognome", una persona per riga oppure separate da punto e virgola."""
    out = {}
    for riga in os.environ.get("UTENTI", "").replace("\r", "").replace("\n", ";").split(";"):
        p = [x.strip() for x in riga.split("|")]
        if len(p) >= 2 and p[0] and p[1]:
            out[p[0].lower()] = p[1]
    return out


# Cambiando utenti, password o chiave API le sessioni aperte decadono. Senza chiave API il segreto cambia a ogni riavvio.
SEGRETO = hashlib.sha256(("%s|%s" % (os.environ.get("UTENTI", ""), os.environ.get("ANTHROPIC_API_KEY") or os.urandom(32).hex())).encode()).digest()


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
    return ("""<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gestione CV, accesso</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#E6E5E4;color:#003324;font:400 15px/1.5 "Red Hat Display",Calibri,Arial,sans-serif}
main{box-sizing:border-box;width:min(400px,92vw);padding:32px;background:#fff}h1{margin:0 0 4px;font:400 30px/1.2 "Libre Caslon Text",Georgia,serif}p{margin:0 0 18px}
label{display:block;margin-bottom:14px;font-weight:700;font-size:13px}input{box-sizing:border-box;display:block;width:100%;margin-top:5px;padding:11px;border:1.5px solid #003324;font-size:16px}
[role=alert]{min-height:22px;color:#a3121f;font-size:14px}button{width:100%;padding:14px;border:0;border-radius:99px;background:#003324;color:#fff;font-size:15px;font-weight:700;cursor:pointer}</style></head>
<body><main><h1>Gestione CV</h1><p>Prototipo Spindox con persone inventate</p>""" + corpo + "</main></body></html>").encode()


# ---------------- richiesta a Claude ----------------
S = {"type": "string"}
RIGHE = {"type": "array", "items": {"type": "integer"}}


def elenco(*campi):
    return {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": [*campi, "righe"],
                                       "properties": {**{c: S for c in campi}, "righe": RIGHE}}}


CAMPI = {
    "nome": S, "ruolo": S, "sintesi": S, "righeIntestazione": RIGHE,
    "tecniche": elenco("voce", "livello"), "soft": elenco("voce"), "lingue": elenco("voce", "livello"),
    "certificazioni": elenco("voce", "ente", "conseguita", "scadenza"),
    "esperienze": elenco("voce", "azienda", "settore", "cliente", "dal", "al", "descrizione"),
    "istruzione": elenco("voce", "livello", "istituto", "anno"),
}
SCHEMA = {"type": "object", "additionalProperties": False, "required": list(CAMPI), "properties": CAMPI}
with open(os.path.join(BASE, "src", "gestione-cv", "lettura", "istruzioni.json"), encoding="utf-8") as f:
    ISTRUZIONI = json.load(f)  # le stesse che la pagina propone per Copilot
MODIFICHE = {"type": "object", "additionalProperties": False, "required": ["modifiche", "note"], "properties": {"note": S, "modifiche": {"type": "array", "items": {
    "type": "object", "additionalProperties": False, "required": ["id", "azione", "testo"],
    "properties": {"id": S, "azione": {"type": "string", "enum": ["scrivi", "prima", "dopo", "elimina"]}, "testo": S}}}}}
LISTE = {"tecniche": "Tecniche", "soft": "Soft skill", "lingue": "Lingue", "certificazioni": "Certificazioni", "ruoli": "Ruoli", "settori": "Settori",
         "istruzione": "Titoli di studio", "livelliLingua": "Livelli di lingua", "livelliIstruzione": "Livelli di istruzione"}
ERRORI = {
    400: "Claude ha rifiutato la richiesta: controlla il modello impostato e il credito disponibile nella Console.",
    401: "La chiave API non è valida: controllala nella Console di Claude.",
    402: "Il credito API è esaurito: ricaricalo nella Console di Claude.",
    403: "La chiave API non ha i permessi necessari.",
    404: "Il modello impostato non esiste o non è disponibile per questa chiave.",
    429: "Troppe richieste a Claude in questo momento: riprova tra un minuto.",
}


def stringhe(x, quante, lunghe):
    return isinstance(x, list) and len(x) <= quante and all(isinstance(s, str) and len(s) <= lunghe for s in x)


def componi(dati, modello):
    righe, liste = dati.get("righe"), dati.get("liste")
    if not stringhe(righe, 3000, 5000) or not righe or sum(map(len, righe)) > 120_000:
        raise Errore(400, "Il documento è vuoto o troppo lungo per essere letto con Claude.")
    if not isinstance(liste, dict) or not all(stringhe(liste.get(k), 5000, 300) for k in LISTE):
        raise Errore(400, "Le liste validate non sono arrivate correttamente.")
    testo_liste = "\n\n".join("## %s\n%s" % (t, "\n".join(liste[k]) or "(lista vuota)") for k, t in LISTE.items())
    return {
        "model": modello,
        "max_tokens": 32000,  # comprende anche il ragionamento interno del modello, non solo la risposta
        # Le liste sono uguali per tutti i CV: in cache costano molto meno dal secondo in poi.
        "system": [{"type": "text", "text": ISTRUZIONI["cv"]}, {"type": "text", "text": testo_liste, "cache_control": {"type": "ephemeral"}}],
        "messages": [{"role": "user", "content": "<cv>\n%s\n</cv>" % "\n".join("%d. %s" % (i, r) for i, r in enumerate(righe, 1))}],
        "output_config": {"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}},
    }


def componi_modello(dati, modello):
    paragrafi, precedenti = dati.get("paragrafi"), dati.get("precedenti", "")
    if not stringhe(paragrafi, 2000, 5000) or not paragrafi or sum(map(len, paragrafi)) > 120_000 or not isinstance(precedenti, str) or len(precedenti) > 120_000:
        raise Errore(400, "Il modello è vuoto o troppo lungo per essere preparato con Claude.")
    testo = "<documento>\n%s\n</documento>" % "\n".join(paragrafi)
    if precedenti:
        testo += "\n\n<tentativo_precedente>\n%s\n</tentativo_precedente>\nCorreggi il tentativo precedente e riscrivi l'elenco completo delle modifiche, sempre riferite al documento originale." % precedenti
    return {"model": modello, "max_tokens": 32000, "system": ISTRUZIONI["modello"], "messages": [{"role": "user", "content": testo}],
            "output_config": {"effort": "medium", "format": {"type": "json_schema", "schema": MODIFICHE}}}


def chiama(s, corpo):
    dati = json.dumps(corpo).encode()
    hdr = {"authorization": "Bearer " + s["chiave"], "anthropic-version": "2026-10-21", "content-type": "application/json"}
    stato, risposta = 0, b""
    try:
        with urllib.request.urlopen(urllib.request.Request(API, data=dati, headers=hdr, method="POST"), timeout=280) as r:
            stato, risposta = r.status, r.read()
    except urllib.error.HTTPError as e:
        stato, risposta = e.code, e.read()
    except (OSError, ssl.SSLError) as e:
        if "CERTIFICATE" not in str(e).upper():
            print("Claude non raggiungibile: %s" % type(e).__name__, flush=True)
            raise Errore(502, "Claude non ha risposto in tempo o non è raggiungibile: riprova.")
        # Python di python.org senza certificati installati: ripiega su curl di macOS. La chiave passa dallo standard input, non dalla riga di comando.
        cfg = "".join('header = "%s: %s"\n' % kv for kv in hdr.items()) + 'data = %s\n' % json.dumps(dati.decode())
        p = subprocess.run(["curl", "-sS", "--max-time", "280", "-w", "\n%{http_code}", "-K", "-", API], input=cfg.encode(), capture_output=True)
        risposta, _, codice = p.stdout.rpartition(b"\n")
        stato = int(codice or 0)
    try:
        esito = json.loads(risposta)
    except ValueError:
        esito = {}
    if stato != 200:
        # Nel registro va solo il motivo dell'errore, mai il contenuto del CV.
        err = esito.get("error") or {}
        print("Errore %s da Claude: %s %s" % (stato, err.get("type", ""), err.get("message", "")), flush=True)
        raise Errore(502, ERRORI.get(stato, "Claude non è disponibile in questo momento: riprova tra poco."))
    if esito.get("stop_reason") == "max_tokens":
        raise Errore(502, "Il documento è troppo lungo per una sola lettura con Claude.")
    if esito.get("stop_reason") == "refusal":
        raise Errore(502, "Claude non ha potuto leggere questo documento.")
    return esito


def domanda(s, che, corpo):
    esito = chiama(s, corpo)
    u = esito.get("usage", {})
    print(che + ": %d token nuovi, %d messi in cache, %d dalla cache, %d in uscita" % tuple(
        u.get(k) or 0 for k in ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens")), flush=True)
    try:
        return json.loads("".join(b["text"] for b in esito["content"] if b.get("type") == "text"))
    except (ValueError, KeyError):
        raise Errore(502, "La risposta di Claude non è leggibile: riprova.")


# ---------------- richieste della pagina ----------------
class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def manda(self, stato, corpo, tipo="application/json", cache="no-store", altre=()):
        b = corpo if isinstance(corpo, bytes) else json.dumps(corpo).encode()
        self.send_response(stato)
        for k, v in (("Content-Type", tipo), ("Content-Length", str(len(b))), ("Cache-Control", cache), ("X-Content-Type-Options", "nosniff"), ("X-Frame-Options", "DENY"), *altre):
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
        self.manda(303, b"", "text/plain", altre=[("Location", "/"), ("Set-Cookie", "%s; Path=/; HttpOnly; Secure; SameSite=Lax" % cookie)])

    def accedi(self):
        ip, ora = (self.headers.get("X-Forwarded-For") or self.client_address[0]).split(",")[0].strip(), time.time()
        with LOCK:
            FALLITI[:] = [f for f in FALLITI if ora - f[0] < 600]
            troppi = sum(f[1] == ip for f in FALLITI) >= 8 or len(FALLITI) >= 50
        if troppi:
            return self.manda(429, pagina_accesso("Troppi tentativi: riprova tra qualche minuto."), TIPI[".html"])
        n = int(self.headers.get("Content-Length") or 0)
        campi = urllib.parse.parse_qs(self.rfile.read(min(max(n, 0), 4096)).decode("utf-8", "replace"))
        email, scritta = campi.get("email", [""])[0].strip().lower(), campi.get("password", [""])[0]
        giusta = utenti().get(email)
        if giusta and hmac.compare_digest(giusta.encode(), scritta.encode()):
            return self.vai("%s=%s; Max-Age=%d" % (COOKIE, crea_sessione(email), DURATA))
        with LOCK:
            FALLITI.append((ora, ip))
        time.sleep(1)
        return self.manda(401, pagina_accesso("Email o password non corretta."), TIPI[".html"])

    def do_GET(self):
        p = urllib.parse.unquote(self.path.split("?")[0])
        if p == "/healthz":
            return self.manda(200, {"ok": True})
        if CLOUD and p == "/logout":
            return self.vai("%s=; Max-Age=0" % COOKIE)
        if not self.ammesso():
            if CLOUD and not p.startswith("/api/"):
                return self.manda(200, pagina_accesso(), TIPI[".html"])
            return self.manda(401 if CLOUD else 403, {"errore": "Accesso non consentito."})
        if p == "/api/stato":
            return self.manda(200, pubbliche(carica()))
        file = os.path.realpath(os.path.join(DIST, posixpath.normpath(p).lstrip("/") if p != "/" else "index.html"))
        if not file.startswith(os.path.realpath(DIST) + os.sep) or not os.path.isfile(file):
            return self.manda(404, {"errore": "Non trovato."})
        with open(file, "rb") as f:
            self.manda(200, f.read(), TIPI.get(os.path.splitext(file)[1], "application/octet-stream"),
                       "private, max-age=31536000, immutable" if p.startswith("/assets/") else "no-cache")

    do_HEAD = do_GET

    def do_POST(self):
        p = self.path.split("?")[0]
        if CLOUD and p == "/login":
            return self.accedi()
        if CLOUD and not self.ammesso():
            return self.manda(401, {"errore": "Accesso non consentito."})
        # L'intestazione X-GCV non può partire da un altro sito.
        if not self.ammesso() or self.headers.get("X-GCV") != "1":
            return self.manda(403, {"errore": "Richiesta non consentita."})
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > 1_500_000:
                raise Errore(413, "Il documento è troppo grande.")
            try:
                dati = json.loads(self.rfile.read(n) or b"{}")
                assert isinstance(dati, dict)
            except (ValueError, AssertionError):
                raise Errore(400, "Richiesta non leggibile.")
            s = carica()
            if p == "/api/impostazioni":
                if CLOUD:
                    raise Errore(403, "Online la chiave si imposta su Render.")
                k = "".join(str(dati.get("chiave") or "").split())
                if k and not k.startswith("sk-ant-"):
                    raise Errore(400, "La chiave API di Claude deve iniziare con sk-ant-.")
                s["chiave"] = "" if dati.get("togli") else k or s["chiave"]
                if dati.get("modello") in MODELLI:
                    s["modello"] = dati["modello"]
                salva(s)
                return self.manda(200, pubbliche(s))
            if p not in ("/api/leggi-cv", "/api/prepara-modello", "/api/verifica"):
                raise Errore(404, "Non trovato.")
            if not s["chiave"]:
                raise Errore(400, "La chiave API di Claude non è impostata.")
            with LOCK:
                ora = time.time()
                LETTURE[:] = [t for t in LETTURE if ora - t < 3600]
                if len(LETTURE) >= MAX_ORA:
                    raise Errore(429, "Raggiunto il limite di %d richieste in un'ora: riprova più tardi." % MAX_ORA)
                LETTURE.append(ora)
            if p == "/api/verifica":
                chiama(s, {"model": s["modello"], "max_tokens": 1000, "output_config": {"effort": "low"}, "messages": [{"role": "user", "content": "Rispondi solo: OK"}]})
                return self.manda(200, {"ok": True})
            if p == "/api/prepara-modello":
                return self.manda(200, domanda(s, "Modello preparato", componi_modello(dati, s["modello"])))
            return self.manda(200, domanda(s, "CV letto", componi(dati, s["modello"])))
        except Errore as e:
            return self.manda(e.stato, {"errore": str(e)})
        except Exception as e:
            print("Errore interno: %s" % type(e).__name__, flush=True)
            return self.manda(500, {"errore": "Errore del server."})


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT", 8787)))
    a = ap.parse_args()
    srv = ThreadingHTTPServer(("0.0.0.0" if CLOUD else "127.0.0.1", a.port), H)
    if CLOUD:
        print("Gestione CV sulla porta %d: %d utenti abilitati, chiave API %s" % (a.port, len(utenti()), "presente" if carica()["chiave"] else "mancante"), flush=True)
    else:
        print("Gestione CV su http://127.0.0.1:%d  (chiudi questa finestra per fermarla)" % a.port, flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
