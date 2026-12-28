#!/usr/bin/env python3
"""Server del prototipo Self-assessment AIR.

Serve l'applicazione compilata (cartella dist), conserva i dati in un archivio SQLite e fa da tramite verso le API di Claude.
In locale si entra scegliendo una persona di prova; online (SA_CLOUD=1) si entra con email e password create dall'amministratore.
I permessi sono controllati qui, non solo nella pagina: chi compila vede e modifica solo i processi delle proprie aree.
Solo libreria standard di Python 3.
"""
import argparse, base64, hashlib, hmac, html, json, os, posixpath, secrets, sqlite3, ssl, subprocess, threading, time, urllib.error, urllib.parse, urllib.request
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

BASE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(BASE, "dist")
CLOUD = os.environ.get("SA_CLOUD") == "1"
DATI = os.environ.get("SA_DATI") or os.path.join(BASE, "dati")
DB = os.path.join(DATI, "archivio.sqlite")
SETF = os.path.join(DATI, "impostazioni.json")
API = os.environ.get("SA_API_URL", "https://api.anthropic.com/v1/messages")
MODELLI = ["claude-sonnet-5-6", "claude-opus-5-6"]
MAX_ORA = 400  # richieste a Claude in un'ora, sommando tutti gli utenti (un'intervista ne usa una per risposta)
RUOLI = ("compilatore", "consulente", "amministratore")
STATI = ("da compilare", "in compilazione", "inviato", "da chiarire", "validato")
FREQUENZE = {"giorno": 220, "settimana": 46, "mese": 12, "trimestre": 4, "anno": 1}
ORE_FTE = 1650
LOCK = threading.RLock()
CHIAMATE, FALLITI = [], []
TIPI = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
        ".woff": "font/woff", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".json": "application/json"}

AREE = [("facility", "Facility Management"), ("afc", "Administration and Controlling"), ("hr", "HR Administration"),
        ("presales", "Pre-sales (Advise)"), ("bid", "Bid Management"), ("legal", "Legal e Compliance"), ("acquisti", "Acquisti e Business Travel")]


class Errore(Exception):
    """Errore con un testo già adatto all'utente."""
    def __init__(self, stato, testo):
        super().__init__(testo)
        self.stato = stato


# ---------------- archivio ----------------
# In locale SQLite (libreria standard). Online, con DATABASE_URL, Postgres di Render tramite pg8000:
# il disco dei servizi Render si azzera a ogni riavvio, quindi lì i dati devono stare in un database.
URL_DB = os.environ.get("DATABASE_URL", "")


class Archivio:
    def __init__(self):
        self.pg = URL_DB.startswith(("postgres://", "postgresql://"))
        self.c = None

    def apri(self):
        if self.pg:
            import pg8000.dbapi
            u = urllib.parse.urlparse(URL_DB)
            q = urllib.parse.parse_qs(u.query)
            tls = ssl.create_default_context() if q.get("sslmode", [""])[0] in ("require", "verify-full") or "render.com" in (u.hostname or "") else None
            self.c = pg8000.dbapi.connect(user=urllib.parse.unquote(u.username or ""), password=urllib.parse.unquote(u.password or ""), host=u.hostname,
                                          port=u.port or 5432, database=u.path.lstrip("/"), ssl_context=tls, timeout=30)
            self.c.autocommit = True
        else:
            os.makedirs(DATI, exist_ok=True)
            self.c = sqlite3.connect(DB, timeout=10, check_same_thread=False, isolation_level=None)
        for sql in ("CREATE TABLE IF NOT EXISTS oggetti (tipo TEXT, id TEXT, dati TEXT, PRIMARY KEY (tipo, id))",
                    "CREATE TABLE IF NOT EXISTS segreti (chiave TEXT PRIMARY KEY, valore TEXT)"):
            self.esegui(sql)

    def esegui(self, sql, par=(), righe=False):
        if self.pg:
            sql = sql.replace("?", "%s")
        for tentativo in (0, 1):
            try:
                if self.c is None:
                    self.apri()
                cur = self.c.cursor()
                cur.execute(sql, par)
                out = cur.fetchall() if righe else None
                cur.close()
                return out
            except Exception as e:
                # Connessione a Postgres caduta: si riapre una volta sola.
                if not self.pg or tentativo:
                    raise
                print("Archivio: riconnessione (%s)" % type(e).__name__, flush=True)
                self.c = None


ARCH = Archivio()
PRONTO = False


def conn():
    global PRONTO
    if not PRONTO:
        ARCH.apri()
        PRONTO = True
        inizializza()
    return ARCH


def tutti(tipo):
    return [json.loads(r[0]) for r in conn().esegui("SELECT dati FROM oggetti WHERE tipo=? ORDER BY id", (tipo,), True)]


def uno(tipo, id_):
    r = conn().esegui("SELECT dati FROM oggetti WHERE tipo=? AND id=?", (tipo, id_), True)
    return json.loads(r[0][0]) if r else None


def scrivi(tipo, ogg):
    conn().esegui("INSERT INTO oggetti VALUES (?,?,?) ON CONFLICT (tipo, id) DO UPDATE SET dati=excluded.dati", (tipo, ogg["id"], json.dumps(ogg, ensure_ascii=False)))


def togli(tipo, id_):
    conn().esegui("DELETE FROM oggetti WHERE tipo=? AND id=?", (tipo, id_))


def segreto(nome):
    r = conn().esegui("SELECT valore FROM segreti WHERE chiave=?", (nome,), True)
    if r:
        return r[0][0]
    v = secrets.token_hex(32)
    conn().esegui("INSERT INTO segreti VALUES (?,?) ON CONFLICT (chiave) DO NOTHING", (nome, v))
    return conn().esegui("SELECT valore FROM segreti WHERE chiave=?", (nome,), True)[0][0]


def nuovo_id(prefisso):
    return "%s-%s" % (prefisso, secrets.token_hex(5))


def adesso():
    return time.strftime("%Y-%m-%dT%H:%M:%S")


def inizializza():
    """Al primo avvio crea le sette aree AIR, l'amministratore indicato in SA_ADMIN e, in locale, le persone di prova."""
    if not tutti("area"):
        for i, (k, n) in enumerate(AREE):
            scrivi("area", {"id": k, "nome": n, "ordine": i, "responsabile": "", "referenti": ""})
    adm = os.environ.get("SA_ADMIN", "").split("|")
    if len(adm) >= 2 and adm[0].strip() and adm[1] and not uno("utente", adm[0].strip().lower()):
        scrivi("utente", {"id": adm[0].strip().lower(), "nome": (adm[2] if len(adm) > 2 else adm[0]).strip(), "ruolo": "amministratore", "aree": [], **hash_password(adm[1])})
    # Recupero accesso: con SA_ADMIN_RESET impostata, la password dell'amministratore torna quella di SA_ADMIN.
    # Vale una volta sola per ogni coppia di valori, così i riavvii successivi non annullano un cambio fatto dall'app.
    if len(adm) >= 2 and adm[1] and os.environ.get("SA_ADMIN_RESET"):
        segno = hashlib.sha256(("%s|%s" % (os.environ["SA_ADMIN_RESET"], adm[1])).encode()).hexdigest()
        r = conn().esegui("SELECT valore FROM segreti WHERE chiave=?", ("reset_admin",), True)
        u = uno("utente", adm[0].strip().lower())
        if u and (not r or r[0][0] != segno):
            u.update(hash_password(adm[1]))
            u.pop("disattivo", None)
            scrivi("utente", u)
            conn().esegui("INSERT INTO segreti VALUES (?,?) ON CONFLICT (chiave) DO UPDATE SET valore=excluded.valore", ("reset_admin", segno))
            print("Password dell'amministratore %s reimpostata da SA_ADMIN" % u["id"], flush=True)
    if not CLOUD and not tutti("utente"):
        for email, nome, ruolo, aree in PROVA:
            scrivi("utente", {"id": email, "nome": nome, "ruolo": ruolo, "aree": aree})


PROVA = [("laura.ferri@esempio.it", "Laura Ferri", "compilatore", ["bid"]),
         ("paolo.gatti@esempio.it", "Paolo Gatti", "compilatore", ["hr"]),
         ("chiara.neri@esempio.it", "Chiara Neri", "consulente", []),
         ("andrea.conti@esempio.it", "Andrea Conti", "amministratore", [])]


# ---------------- password e sessioni ----------------
def hash_password(pw, sale=None):
    sale = sale or secrets.token_hex(16)
    return {"sale": sale, "hash": hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(sale), 200_000).hex()}


def password_giusta(u, pw):
    return bool(u and u.get("hash")) and hmac.compare_digest(hash_password(pw, u["sale"])["hash"], u["hash"])


COOKIE, DURATA = "self_assessment", 12 * 3600


def firma(testo):
    return hmac.new(segreto("sessioni").encode(), testo.encode(), hashlib.sha256).hexdigest()


def crea_sessione(u):
    # La sessione decade se cambia la password: l'impronta della password è dentro la firma.
    testo = "%s|%d|%s" % (u["id"], time.time() + DURATA, (u.get("hash") or "prova")[:12])
    return base64.urlsafe_b64encode(("%s|%s" % (testo, firma(testo))).encode()).decode()


def utente_da(gettone):
    try:
        email, scade, impronta, f = base64.urlsafe_b64decode(gettone.encode()).decode().split("|")
        if not hmac.compare_digest(f, firma("%s|%s|%s" % (email, scade, impronta))) or int(scade) < time.time():
            return None
        u = uno("utente", email)
        return u if u and (u.get("hash") or "prova")[:12] == impronta and not u.get("disattivo") else None
    except (ValueError, TypeError):
        return None


def pagina_accesso(errore=""):
    if CLOUD:
        corpo = """<form method="post" action="login"><label>Email<input name="email" type="email" autocomplete="username" required autofocus></label>
<label>Password<input name="password" type="password" autocomplete="current-password" required></label>
<div role="alert">%s</div><button>Accedi</button></form>""" % html.escape(errore)
    else:
        voci = "".join('<button name="email" value="%s">%s<small>%s</small></button>' % (html.escape(u["id"]), html.escape(u["nome"]), html.escape(u["ruolo"]))
                       for u in sorted(tutti("utente"), key=lambda u: (RUOLI.index(u["ruolo"]), u["nome"])) if not u.get("disattivo"))
        corpo = '<p>Versione sul tuo computer: entra come una delle persone.</p><form method="post" action="login" class="prova">%s</form>' % voci
    return ("""<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Self-assessment AIR, accesso</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#E6E5E4;color:#003324;font:400 15px/1.5 "Red Hat Display",Calibri,Arial,sans-serif}
main{box-sizing:border-box;width:min(420px,92vw);padding:32px;background:#fff}h1{margin:0 0 4px;font:400 30px/1.2 "Libre Caslon Text",Georgia,serif}p{margin:0 0 18px}
label{display:block;margin-bottom:14px;font-weight:700;font-size:13px}input{box-sizing:border-box;display:block;width:100%;margin-top:5px;padding:11px;border:1.5px solid #003324;font-size:16px}
[role=alert]{min-height:22px;color:#a3121f;font-size:14px}button{width:100%;padding:14px;border:0;border-radius:99px;background:#003324;color:#fff;font-size:15px;font-weight:700;cursor:pointer}
.prova button{display:flex;justify-content:space-between;margin-bottom:10px;text-align:left}.prova small{font-weight:400;opacity:.8}</style></head>
<body><main><h1>Self-assessment AIR</h1><p>Mappatura dei processi del programma AIR di Spindox</p>""" + corpo + "</main></body></html>").encode()


# ---------------- regole sui dati ----------------
def pubblico(u):
    return {k: u.get(k) for k in ("id", "nome", "ruolo", "aree")} | {"attivo": not u.get("disattivo")}


def vede(u, area):
    return u["ruolo"] != "compilatore" or area in (u.get("aree") or [])


def testo(x, massimo=2000):
    return str(x if x is not None else "").strip()[:massimo]


def numero(x, massimo):
    try:
        v = float(str(x).replace(",", "."))
        return v if 0 <= v <= massimo else None
    except (TypeError, ValueError):
        return None


def pulisci_attivita(a):
    return {
        "id": testo(a.get("id"), 40) or nuovo_id("a"),
        "nome": testo(a.get("nome"), 200), "descrizione": testo(a.get("descrizione")), "chi": testo(a.get("chi"), 200),
        "minuti": numero(a.get("minuti"), 100_000), "volume": numero(a.get("volume"), 1_000_000),
        "frequenza": a.get("frequenza") if a.get("frequenza") in FREQUENZE else "",
        "sistemi": testo(a.get("sistemi"), 500),
        "automazione": a.get("automazione") if a.get("automazione") in ("manuale", "parziale", "automatica") else "",
        "criticita": a.get("criticita") if a.get("criticita") in ("bassa", "media", "alta") else "",
        "rilavorazioni": numero(a.get("rilavorazioni"), 100), "problemi": testo(a.get("problemi")), "idee": testo(a.get("idee")),
    }


def pulisci_intervista(l):
    """Conversazione con cui il compilatore ha descritto il processo: ultimi 300 messaggi."""
    if not isinstance(l, list):
        return []
    return [{"da": "io" if m.get("da") == "io" else "sa", "testo": testo(m.get("testo"), 2000)} for m in l[-300:] if isinstance(m, dict) and m.get("testo")]


def ore_annue(a):
    if a.get("minuti") is None or a.get("volume") is None or a.get("frequenza") not in FREQUENZE:
        return None
    return a["minuti"] * a["volume"] * FREQUENZE[a["frequenza"]] / 60


def salva_processo(u, dati):
    area = testo(dati.get("area"), 40)
    if not uno("area", area):
        raise Errore(400, "Area non valida.")
    if not vede(u, area):
        raise Errore(403, "Puoi modificare solo i processi delle tue aree.")
    vecchio = uno("processo", testo(dati.get("id"), 40)) if dati.get("id") else None
    if vecchio:
        if not vede(u, vecchio["area"]):
            raise Errore(403, "Puoi modificare solo i processi delle tue aree.")
        if int(dati.get("versione") or 0) != vecchio["versione"]:
            raise Errore(409, "Nel frattempo il processo è stato modificato da un'altra persona: ricarica la pagina per vedere la versione aggiornata.")
        if u["ruolo"] == "compilatore" and vecchio["stato"] == "validato":
            raise Errore(403, "Il processo è già validato dai consulenti: per modificarlo chiedi di riaprirlo.")
    nome = testo(dati.get("nome"), 200)
    if not nome:
        raise Errore(400, "Il processo deve avere un nome.")
    att = dati.get("attivita") if isinstance(dati.get("attivita"), list) else []
    if len(att) > 200:
        raise Errore(400, "Troppe attività in un solo processo: dividilo in più processi.")
    stato = vecchio["stato"] if vecchio else "da compilare"
    if att and stato == "da compilare":
        stato = "in compilazione"
    invia = bool(dati.get("invia"))
    if invia:
        if not att:
            raise Errore(400, "Aggiungi almeno un'attività prima di inviare.")
        stato = "inviato"
    p = {
        "id": vecchio["id"] if vecchio else nuovo_id("p"), "area": area, "nome": nome,
        "descrizione": testo(dati.get("descrizione"), 4000), "referente": testo(dati.get("referente"), 200),
        "attivita": [pulisci_attivita(a) for a in att if isinstance(a, dict)],
        "intervista": pulisci_intervista(dati["intervista"]) if "intervista" in dati else (vecchio or {}).get("intervista", []),
        "stato": stato, "versione": (vecchio["versione"] + 1) if vecchio else 1,
        "commenti": vecchio["commenti"] if vecchio else [], "proposto": vecchio.get("proposto", False) if vecchio else False,
        "creato": vecchio["creato"] if vecchio else adesso(), "creatoDa": vecchio["creatoDa"] if vecchio else u["id"],
        "aggiornato": adesso(), "aggiornatoDa": u["id"], "inviato": adesso() if invia else (vecchio or {}).get("inviato", ""),
    }
    if invia:
        p["commenti"].append({"autore": u["id"], "nome": u["nome"], "data": adesso(), "testo": "Processo inviato ai consulenti.", "evento": True})
    scrivi("processo", p)
    return p


def dati_per(u):
    aree = [a for a in tutti("area") if vede(u, a["id"])]
    ids = {a["id"] for a in aree}
    processi = [p for p in tutti("processo") if p["area"] in ids]
    pids = {p["id"] for p in processi}
    diario = [d for d in tutti("diario") if d["processo"] in pids and (u["ruolo"] != "compilatore" or d["autore"] == u["id"])]
    out = {"aree": sorted(aree, key=lambda a: a["ordine"]), "processi": processi, "diario": diario, "utente": pubblico(u)}
    if u["ruolo"] != "compilatore":
        out["utenti"] = [pubblico(x) for x in tutti("utente")]
        out["usecase"] = tutti("usecase")
    return out


# ---------------- Claude ----------------
def carica():
    base = {"chiave": "", "modello": MODELLI[0]}
    if CLOUD:
        return {"chiave": os.environ.get("ANTHROPIC_API_KEY", "").strip(), "modello": os.environ.get("SA_MODEL") or MODELLI[0]}
    try:
        with open(SETF) as f:
            return {**base, **json.load(f)}
    except (OSError, ValueError):
        return base


def salva_impostazioni(s):
    os.makedirs(DATI, exist_ok=True)
    with os.fdopen(os.open(SETF, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f:
        json.dump(s, f)


def stato_ai(s):
    k = s["chiave"]
    return {"ai": bool(k), "cloud": CLOUD, "finale": k[-4:] if k else "", "modello": s["modello"], "modelli": MODELLI}


ERRORI = {400: "Claude ha rifiutato la richiesta: controlla il modello impostato e il credito disponibile nella Console.",
          401: "La chiave API non è valida: controllala nella Console di Claude.", 402: "Il credito API è esaurito: ricaricalo nella Console di Claude.",
          403: "La chiave API non ha i permessi necessari.", 404: "Il modello impostato non esiste o non è disponibile per questa chiave.",
          429: "Troppe richieste a Claude in questo momento: riprova tra un minuto."}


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
            raise Errore(502, "Claude non ha risposto in tempo o non è raggiungibile: riprova.")
        # Python di python.org senza certificati: ripiega su curl di macOS, con la chiave dallo standard input.
        cfg = "".join('header = "%s: %s"\n' % kv for kv in hdr.items()) + 'data = %s\n' % json.dumps(dati.decode())
        p = subprocess.run(["curl", "-sS", "--max-time", "280", "-w", "\n%{http_code}", "-K", "-", API], input=cfg.encode(), capture_output=True)
        risposta, _, codice = p.stdout.rpartition(b"\n")
        stato = int(codice or 0)
    try:
        esito = json.loads(risposta)
    except ValueError:
        esito = {}
    if stato != 200:
        err = esito.get("error") or {}
        print("Errore %s da Claude: %s %s" % (stato, err.get("type", ""), err.get("message", "")), flush=True)
        raise Errore(502, ERRORI.get(stato, "Claude non è disponibile in questo momento: riprova tra poco."))
    if esito.get("stop_reason") in ("max_tokens", "refusal"):
        raise Errore(502, "Claude non ha potuto completare la risposta: riprova con un testo più breve.")
    return esito


def domanda(s, sistema, utente, schema, sforzo="low"):
    with LOCK:
        ora = time.time()
        CHIAMATE[:] = [t for t in CHIAMATE if ora - t < 3600]
        if len(CHIAMATE) >= MAX_ORA:
            raise Errore(429, "Raggiunto il limite di %d richieste a Claude in un'ora: riprova più tardi." % MAX_ORA)
        CHIAMATE.append(ora)
    esito = chiama(s, {"model": s["modello"], "max_tokens": 16000, "system": sistema, "messages": [{"role": "user", "content": utente}],
                       "output_config": {"effort": sforzo, "format": {"type": "json_schema", "schema": schema}}})
    try:
        return json.loads("".join(b["text"] for b in esito["content"] if b.get("type") == "text"))
    except (ValueError, KeyError):
        raise Errore(502, "La risposta di Claude non è leggibile: riprova.")


S = {"type": "string"}


def oggetto(**campi):
    return {"type": "object", "additionalProperties": False, "required": list(campi), "properties": campi}


SCHEMA_ATTIVITA = oggetto(note=S, attivita={"type": "array", "items": oggetto(
    nome=S, descrizione=S, chi=S, sistemi=S, frequenza={"type": "string", "enum": [*FREQUENZE, ""]},
    automazione={"type": "string", "enum": ["manuale", "parziale", "automatica", ""]})})
NUMERO = {"anyOf": [{"type": "number"}, {"type": "null"}]}
SCHEMA_INTERVISTA = oggetto(risposta=S, scelte={"type": "array", "items": S}, descrizione=S, finito={"type": "boolean"}, attivita={"type": "array", "items": oggetto(
    id=S, nome=S, chi=S, minuti=NUMERO, volume=NUMERO, frequenza={"type": "string", "enum": [*FREQUENZE, ""]}, sistemi=S,
    automazione={"type": "string", "enum": ["manuale", "parziale", "automatica", ""]}, rilavorazioni=NUMERO, problemi=S)})
SCHEMA_SINTESI = oggetto(sintesi=S, hotspot={"type": "array", "items": oggetto(attivita=S, motivo=S)},
                         usecase={"type": "array", "items": oggetto(nome=S, leva={"type": "string", "enum": ["orchestrazione", "automazione dei dati", "AI generativa", "analisi dei dati", "organizzazione"]}, attivita={"type": "array", "items": S}, perche=S)},
                         incoerenze={"type": "array", "items": S}, domande={"type": "array", "items": S})

SISTEMA_ATTIVITA = """Aiuti un dipendente di Spindox a scomporre in attività il processo che descrive, per il self-assessment del programma AIR.
Regole:
- Un'attività è un passo con un risultato riconoscibile (per esempio "Verifica dei documenti ricevuti"), non un compito di pochi secondi né un intero processo.
- Rispetta l'ordine in cui il dipendente svolge il lavoro e usa le sue parole. Da 3 a 15 attività.
- Non inventare tempi, volumi, nomi di persone o sistemi che il testo non cita. Lascia vuoto un campo se il testo non lo dice.
- frequenza e automazione solo se il testo le indica chiaramente; altrimenti stringa vuota.
- In note scrivi in una o due frasi che cosa il dipendente deve ancora completare (di solito tempi e volumi).
Rispondi in italiano."""

SISTEMA_INTERVISTA = """Intervisti un dipendente di Spindox per ricostruire un processo di back office, per il self-assessment del programma AIR. Parli come un collega gentile e pratico, mai burocratico.
Ricevi il processo come lo conosci finora (descrizione e passi) e la conversazione. Ogni volta restituisci:
- risposta: UNA sola domanda breve (massimo due frasi), preceduta se serve da una conferma di poche parole. Mai elenchi, mai domande multiple.
- scelte: da 0 a 5 risposte rapide plausibili che il dipendente può toccare invece di scrivere (per esempio "15 minuti", "20 al giorno", "A mano", "Il processo finisce qui").
- descrizione: la descrizione aggiornata del processo, con la prima riga "Parte quando: ..." e, quando lo sai, una riga "Si chiude: ...".
- attivita: l'elenco COMPLETO e aggiornato dei passi, nell'ordine in cui si svolgono. Mantieni l'id dei passi esistenti; per un passo nuovo usa id vuoto. Unisci o dividi i passi solo se il dipendente lo dice.
- finito: true solo quando il dipendente conferma che il processo è completo e non mancano tempi, volumi e grado di automazione dei passi.
Che cosa raccogliere per ogni passo: nome breve (come un titolo), chi lo svolge (ruolo, non il nome di una persona), minuti per ogni occorrenza senza attese, quante volte capita (volume) e in quale periodo (frequenza: giorno, settimana, mese, trimestre, anno), se si fa a mano, in parte automatico o automatico, gli strumenti usati, eventuali problemi e la percentuale di pratiche da rifare.
Ordine delle domande: prima da che cosa parte il processo, poi i passi uno alla volta nell'ordine, poi come si chiude. Se il dipendente racconta più passi in una frase, registrali tutti e poi chiedi i dati mancanti del primo.
Regole sui numeri: inserisci minuti, volume e rilavorazioni SOLO se il dipendente li ha detti; altrimenti null. Converti le espressioni ("mezz'ora" = 30, "un paio d'ore" = 120, "tutti i giorni" = volume 1 al giorno). Se un numero sembra implausibile (per esempio più di 8 ore al giorno su un solo passo), chiedi conferma.
Se il dipendente dice "io", usa come ruolo quello del referente del processo se c'è, altrimenti chiedi il ruolo una volta.
Non inventare passi, sistemi o problemi che il dipendente non ha detto. Scrivi in italiano."""

SISTEMA_SINTESI = """Sei un consulente di operational excellence del programma AIR di Spindox. Ricevi il self-assessment di un'area: processi, attività, tempi per occorrenza, volumi, frequenze, ore annue calcolate, grado di automazione, criticità, rilavorazioni, problemi e idee dei dipendenti.
Produci:
- sintesi: 3-5 frasi con il so what dell'area, con i numeri (ore annue, quota manuale, dove si concentra il tempo).
- hotspot: le attività che pesano di più o creano più rilavorazioni, con il motivo.
- usecase: proposte di use case, ciascuna con la leva principale, le attività coinvolte (nomi esatti) e perché. Distingui orchestrazione e automazione dei dati senza AI da AI generativa: usa l'AI solo dove si leggono o scrivono documenti o testi.
- incoerenze: dati da verificare (ore implausibili, tempi o volumi mancanti, attività duplicate, scostamenti tra diario e stime).
- domande: domande precise da fare ai compilatori per chiarire.
Non inventare dati: basati solo su quelli ricevuti. Scrivi in italiano, frasi brevi."""


def per_claude(area):
    """Dati dell'area per la sintesi: nessun nome o email di persone."""
    processi = [p for p in tutti("processo") if p["area"] == area["id"]]
    diario = tutti("diario")
    righe = []
    for p in processi:
        att = []
        for a in p["attivita"]:
            voci = [d for d in diario if d["attivita"] == a["id"]]
            q = sum(d.get("quantita") or 0 for d in voci)
            att.append({k: a.get(k) for k in ("nome", "descrizione", "minuti", "volume", "frequenza", "sistemi", "automazione", "criticita", "rilavorazioni", "problemi", "idee")}
                       | {"oreAnnue": round(ore_annue(a), 1) if ore_annue(a) is not None else None,
                          "diario": {"pratiche": q, "minutiMedi": round(sum(d.get("minuti") or 0 for d in voci) / q, 1)} if q else None})
        righe.append({"processo": p["nome"], "descrizione": p["descrizione"], "stato": p["stato"], "attivita": att})
    return json.dumps({"area": area["nome"], "processi": righe, "oreFte": ORE_FTE}, ensure_ascii=False)


# ---------------- richieste della pagina ----------------
class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def manda(self, stato, corpo, tipo="application/json", cache="no-store", altre=()):
        b = corpo if isinstance(corpo, bytes) else json.dumps(corpo, ensure_ascii=False).encode()
        self.send_response(stato)
        for k, v in (("Content-Type", tipo), ("Content-Length", str(len(b))), ("Cache-Control", cache), ("X-Content-Type-Options", "nosniff"), ("X-Frame-Options", "DENY"), *altre):
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(b)

    def locale_ok(self):
        return CLOUD or self.headers.get("Host", "").split(":")[0] in ("127.0.0.1", "localhost")

    def utente(self):
        coppie = (c.strip().partition("=") for c in (self.headers.get("Cookie") or "").split(";"))
        for k, _, v in coppie:
            if k == COOKIE:
                with LOCK:
                    return utente_da(v)
        return None

    def vai(self, cookie, dove="./"):
        sicuro = "; Secure" if CLOUD else ""
        self.manda(303, b"", "text/plain", altre=[("Location", dove), ("Set-Cookie", "%s; Path=/; HttpOnly; SameSite=Lax%s" % (cookie, sicuro))])

    def accedi(self):
        ip, ora = (self.headers.get("X-Forwarded-For") or self.client_address[0]).split(",")[0].strip(), time.time()
        with LOCK:
            FALLITI[:] = [f for f in FALLITI if ora - f[0] < 600]
            troppi = sum(f[1] == ip for f in FALLITI) >= 8 or len(FALLITI) >= 50
        if troppi:
            return self.manda(429, pagina_accesso("Troppi tentativi: riprova tra qualche minuto."), TIPI[".html"])
        n = int(self.headers.get("Content-Length") or 0)
        campi = urllib.parse.parse_qs(self.rfile.read(min(max(n, 0), 4096)).decode("utf-8", "replace"))
        email = campi.get("email", [""])[0].strip().lower()
        with LOCK:
            u = uno("utente", email)
            ok = u and not u.get("disattivo") and (password_giusta(u, campi.get("password", [""])[0]) if CLOUD else True)
        if ok:
            return self.vai("%s=%s; Max-Age=%d" % (COOKIE, crea_sessione(u), DURATA))
        with LOCK:
            FALLITI.append((ora, ip))
        time.sleep(1)
        return self.manda(401, pagina_accesso("Email o password non corrette."), TIPI[".html"])

    def do_GET(self):
        p = urllib.parse.unquote(self.path.split("?")[0])
        if p == "/healthz":
            return self.manda(200, {"ok": True})
        if not self.locale_ok():
            return self.manda(403, {"errore": "Accesso non consentito."})
        if p == "/logout":
            return self.vai("%s=; Max-Age=0" % COOKIE)
        u = self.utente()
        if not u:
            if not p.startswith("/api/"):
                with LOCK:
                    return self.manda(200, pagina_accesso(), TIPI[".html"])
            return self.manda(401, {"errore": "La sessione è scaduta: ricarica la pagina e accedi di nuovo."})
        if p == "/api/dati":
            with LOCK:
                return self.manda(200, {**dati_per(u), "ai": stato_ai(carica())})
        if p == "/api/backup":
            if u["ruolo"] != "amministratore":
                return self.manda(403, {"errore": "Solo l'amministratore può scaricare il backup."})
            with LOCK:
                b = {t: tutti(t) for t in ("area", "utente", "processo", "diario", "usecase")}
            b["utente"] = [{k: v for k, v in x.items() if k not in ("hash", "sale")} for x in b["utente"]]
            return self.manda(200, json.dumps({"versione": 1, "creato": adesso(), **b}, ensure_ascii=False, indent=1).encode(), "application/json",
                              altre=[("Content-Disposition", 'attachment; filename="self-assessment-backup-%s.json"' % time.strftime("%Y-%m-%d"))])
        file = os.path.realpath(os.path.join(DIST, posixpath.normpath(p).lstrip("/") if p != "/" else "index.html"))
        if not file.startswith(os.path.realpath(DIST) + os.sep) or not os.path.isfile(file):
            return self.manda(404, {"errore": "Non trovato."})
        with open(file, "rb") as f:
            self.manda(200, f.read(), TIPI.get(os.path.splitext(file)[1], "application/octet-stream"),
                       "private, max-age=31536000, immutable" if p.startswith("/assets/") else "no-cache")

    do_HEAD = do_GET

    def do_POST(self):
        p = self.path.split("?")[0]
        if not self.locale_ok():
            return self.manda(403, {"errore": "Accesso non consentito."})
        if p == "/login":
            return self.accedi()
        u = self.utente()
        if not u:
            return self.manda(401, {"errore": "La sessione è scaduta: ricarica la pagina e accedi di nuovo."})
        # L'intestazione X-SA non può partire da un altro sito.
        if self.headers.get("X-SA") != "1":
            return self.manda(403, {"errore": "Richiesta non consentita."})
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > 5_000_000:
                raise Errore(413, "Dati troppo grandi.")
            try:
                dati = json.loads(self.rfile.read(n) or b"{}")
                assert isinstance(dati, dict)
            except (ValueError, AssertionError):
                raise Errore(400, "Richiesta non leggibile.")
            if p.startswith("/api/ai/"):
                return self.manda(200, self.ai(u, p, dati))
            with LOCK:
                return self.manda(200, self.azione(u, p, dati))
        except Errore as e:
            return self.manda(e.stato, {"errore": str(e)})
        except Exception as e:
            print("Errore interno: %s %s" % (type(e).__name__, e), flush=True)
            return self.manda(500, {"errore": "Errore del server."})

    def azione(self, u, p, d):
        cons, adm = u["ruolo"] in ("consulente", "amministratore"), u["ruolo"] == "amministratore"
        if p == "/api/processo":
            return {"processo": salva_processo(u, d)}
        if p == "/api/processo/elimina":
            x = uno("processo", testo(d.get("id"), 40))
            if not x or not vede(u, x["area"]):
                raise Errore(404, "Processo non trovato.")
            if not cons and (x["stato"] not in ("da compilare", "in compilazione") or x["creatoDa"] != u["id"]):
                raise Errore(403, "Puoi eliminare solo i processi che hai aggiunto tu e non hai ancora inviato.")
            togli("processo", x["id"])
            for v in tutti("diario"):
                if v["processo"] == x["id"]:
                    togli("diario", v["id"])
            return {"ok": True}
        if p == "/api/commento":
            x = uno("processo", testo(d.get("id"), 40))
            if not x or not vede(u, x["area"]):
                raise Errore(404, "Processo non trovato.")
            t = testo(d.get("testo"), 3000)
            nuovo = d.get("stato") if cons and d.get("stato") in STATI else None
            if not t and not nuovo:
                raise Errore(400, "Scrivi il commento.")
            if nuovo and nuovo != x["stato"]:
                x["stato"] = nuovo
                x["commenti"].append({"autore": u["id"], "nome": u["nome"], "data": adesso(), "testo": "Stato: %s." % nuovo, "evento": True})
            elif not cons and x["stato"] == "da chiarire" and t:
                x["stato"] = "inviato"
                x["commenti"].append({"autore": u["id"], "nome": u["nome"], "data": adesso(), "testo": "Risposta inviata ai consulenti.", "evento": True})
            if t:
                x["commenti"].append({"autore": u["id"], "nome": u["nome"], "data": adesso(), "testo": t})
            x["versione"] += 1
            scrivi("processo", x)
            return {"processo": x}
        if p == "/api/diario":
            x = uno("processo", testo(d.get("processo"), 40))
            if not x or not vede(u, x["area"]) or not any(a["id"] == d.get("attivita") for a in x["attivita"]):
                raise Errore(400, "Scegli un processo e un'attività esistenti.")
            minuti, quante = numero(d.get("minuti"), 10_000), numero(d.get("quantita"), 10_000)
            if not minuti or not quante:
                raise Errore(400, "Indica i minuti impiegati e quante pratiche hai lavorato.")
            data = testo(d.get("data"), 10)
            if len(data) != 10:
                raise Errore(400, "Indica la data.")
            v = {"id": nuovo_id("d"), "processo": x["id"], "attivita": d["attivita"], "autore": u["id"], "data": data,
                 "minuti": minuti, "quantita": quante, "nota": testo(d.get("nota"), 500), "creato": adesso()}
            scrivi("diario", v)
            return {"voce": v}
        if p == "/api/diario/elimina":
            v = uno("diario", testo(d.get("id"), 40))
            if not v or (v["autore"] != u["id"] and not adm):
                raise Errore(404, "Voce non trovata.")
            togli("diario", v["id"])
            return {"ok": True}
        if p == "/api/password":
            if not CLOUD:
                raise Errore(400, "Sul tuo computer non servono password.")
            if not password_giusta(u, d.get("vecchia") or ""):
                raise Errore(400, "La password attuale non è corretta.")
            nuova = d.get("nuova") or ""
            if len(nuova) < 10:
                raise Errore(400, "La nuova password deve avere almeno 10 caratteri.")
            u.update(hash_password(nuova))
            scrivi("utente", u)
            return {"ok": True, "esci": True}
        if not cons:
            raise Errore(403, "Funzione riservata ai consulenti AIR.")
        if p == "/api/usecase":
            x = uno("usecase", testo(d.get("id"), 40)) if d.get("id") else None
            nome = testo(d.get("nome"), 200)
            if not nome:
                raise Errore(400, "Il use case deve avere un nome.")
            uc = {"id": x["id"] if x else nuovo_id("uc"), "nome": nome, "area": testo(d.get("area"), 40), "leva": testo(d.get("leva"), 60),
                  "descrizione": testo(d.get("descrizione"), 4000), "riduzione": numero(d.get("riduzione"), 100) or 0,
                  "attivita": [testo(a, 40) for a in (d.get("attivita") or [])][:200], "note": testo(d.get("note"), 2000),
                  "creato": x["creato"] if x else adesso(), "aggiornato": adesso(), "autore": u["nome"]}
            scrivi("usecase", uc)
            return {"usecase": uc}
        if p == "/api/usecase/elimina":
            togli("usecase", testo(d.get("id"), 40))
            return {"ok": True}
        if not adm:
            raise Errore(403, "Funzione riservata all'amministratore.")
        if p == "/api/utente":
            email = testo(d.get("email"), 200).lower()
            if "@" not in email:
                raise Errore(400, "Indica un indirizzo email valido.")
            x = uno("utente", email) or {"id": email}
            ruolo = d.get("ruolo") if d.get("ruolo") in RUOLI else "compilatore"
            if x.get("ruolo") == "amministratore" and ruolo != "amministratore" and email == u["id"]:
                raise Errore(400, "Non puoi togliere a te stesso il ruolo di amministratore.")
            aree = [a for a in (d.get("aree") or []) if uno("area", a)]
            x.update({"nome": testo(d.get("nome"), 200) or email, "ruolo": ruolo, "aree": aree, "disattivo": bool(d.get("disattivo")) and email != u["id"]})
            password = ""
            if CLOUD and (d.get("nuovaPassword") or not x.get("hash")):
                password = "-".join(secrets.token_hex(3) for _ in range(3))
                x.update(hash_password(password))
            scrivi("utente", x)
            return {"utente": pubblico(x), "password": password}
        if p == "/api/area":
            x = uno("area", testo(d.get("id"), 40))
            if not x:
                raise Errore(404, "Area non trovata.")
            x.update({"responsabile": testo(d.get("responsabile"), 200), "referenti": testo(d.get("referenti"), 500)})
            scrivi("area", x)
            return {"area": x}
        if p == "/api/catalogo":
            with open(os.path.join(BASE, "dati", "catalogo-processi.json"), encoding="utf-8") as f:
                cat = json.load(f)
            presenti = {(x["area"], x["nome"].lower()) for x in tutti("processo")}
            n = 0
            for area, nomi in cat.items():
                for nome in nomi:
                    if (area, nome.lower()) not in presenti and uno("area", area):
                        scrivi("processo", {"id": nuovo_id("p"), "area": area, "nome": nome, "descrizione": "", "referente": "", "attivita": [], "stato": "da compilare",
                                            "versione": 1, "commenti": [], "proposto": True, "creato": adesso(), "creatoDa": u["id"], "aggiornato": adesso(), "aggiornatoDa": u["id"], "inviato": ""})
                        n += 1
            return {"aggiunti": n}
        if p == "/api/prova":
            if CLOUD:
                raise Errore(400, "I dati di prova si caricano solo sul tuo computer.")
            with open(os.path.join(BASE, "dati", "dati-prova.json"), encoding="utf-8") as f:
                prova = json.load(f)
            for x in prova["processi"]:
                scrivi("processo", x)
            for x in prova["diario"]:
                scrivi("diario", x)
            return {"aggiunti": len(prova["processi"])}
        if p == "/api/ripristina":
            if not all(isinstance(d.get(t), list) for t in ("area", "utente", "processo", "diario", "usecase")):
                raise Errore(400, "Il file non è un backup del self-assessment.")
            conn().esegui("DELETE FROM oggetti WHERE tipo IN ('area','processo','diario','usecase')")
            for t in ("area", "processo", "diario", "usecase"):
                for x in d[t]:
                    if isinstance(x, dict) and x.get("id"):
                        scrivi(t, x)
            for x in d["utente"]:
                if isinstance(x, dict) and x.get("id") and not uno("utente", x["id"]):
                    scrivi("utente", {k: v for k, v in x.items() if k not in ("hash", "sale")})
            return {"ok": True}
        if p == "/api/impostazioni":
            if CLOUD:
                raise Errore(403, "Online la chiave si imposta su Render.")
            s = carica()
            k = "".join(str(d.get("chiave") or "").split())
            if k and not k.startswith("sk-ant-"):
                raise Errore(400, "La chiave API di Claude deve iniziare con sk-ant-.")
            s["chiave"] = "" if d.get("togli") else k or s["chiave"]
            if d.get("modello") in MODELLI:
                s["modello"] = d["modello"]
            salva_impostazioni(s)
            return stato_ai(s)
        raise Errore(404, "Non trovato.")

    def ai(self, u, p, d):
        s = carica()
        if not s["chiave"]:
            raise Errore(400, "Il collegamento a Claude non è configurato.")
        if p == "/api/ai/verifica":
            chiama(s, {"model": s["modello"], "max_tokens": 1000, "output_config": {"effort": "low"}, "messages": [{"role": "user", "content": "Rispondi solo: OK"}]})
            return {"ok": True}
        if p == "/api/ai/attivita":
            t = testo(d.get("testo"), 20_000)
            if len(t) < 40:
                raise Errore(400, "Descrivi il processo con qualche frase in più.")
            return domanda(s, SISTEMA_ATTIVITA, "Processo: %s\n\n<descrizione>\n%s\n</descrizione>" % (testo(d.get("processo"), 200), t), SCHEMA_ATTIVITA)
        if p == "/api/ai/intervista":
            pr = d.get("processo") if isinstance(d.get("processo"), dict) else {}
            stato = {"nome": testo(pr.get("nome"), 200), "referente": testo(pr.get("referente"), 200), "descrizione": testo(pr.get("descrizione"), 4000),
                     "attivita": [{k: a.get(k) for k in ("id", "nome", "chi", "minuti", "volume", "frequenza", "sistemi", "automazione", "rilavorazioni", "problemi")}
                                  for a in (pulisci_attivita(x) for x in (pr.get("attivita") or [])[:60] if isinstance(x, dict))]}
            msg = pulisci_intervista(d.get("messaggi"))[-40:]
            if not msg or msg[-1]["da"] != "io":
                raise Errore(400, "Scrivi una risposta.")
            conv = "\n".join(("DIPENDENTE: " if m["da"] == "io" else "INTERVISTATORE: ") + m["testo"] for m in msg)
            return domanda(s, SISTEMA_INTERVISTA, "<processo>\n%s\n</processo>\n\n<conversazione>\n%s\n</conversazione>" % (json.dumps(stato, ensure_ascii=False), conv), SCHEMA_INTERVISTA)
        if p == "/api/ai/sintesi":
            if u["ruolo"] == "compilatore":
                raise Errore(403, "Funzione riservata ai consulenti AIR.")
            with LOCK:
                area = uno("area", testo(d.get("area"), 40))
                if not area:
                    raise Errore(404, "Area non trovata.")
                corpo = per_claude(area)
            return domanda(s, SISTEMA_SINTESI, corpo, SCHEMA_SINTESI, "medium")
        raise Errore(404, "Non trovato.")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT", 8788)))
    a = ap.parse_args()
    with LOCK:
        conn()
    srv = ThreadingHTTPServer(("0.0.0.0" if CLOUD else "127.0.0.1", a.port), H)
    if CLOUD:
        print("Self-assessment sulla porta %d, archivio %s, chiave API %s" % (a.port, "Postgres" if ARCH.pg else DB, "presente" if carica()["chiave"] else "mancante"), flush=True)
    else:
        print("Self-assessment su http://127.0.0.1:%d  (chiudi questa finestra per fermarlo)" % a.port, flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
