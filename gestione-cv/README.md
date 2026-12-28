# Gestione CV

Per usare l'applicazione vedi le [istruzioni d'uso](ISTRUZIONI.md); questa pagina è per chi lavora sul codice.

Prototipo dell'applicazione per i CV, da portare poi nello Spindox Hub. Usa persone inventate; le liste validate vengono dai file Excel.

È scritto in React 18 e TypeScript e si compila con Vite. Non ha un database. Una volta compilato è un insieme di file statici; il piccolo server `server.py` serve solo per leggere i CV con Claude.

## Lettura dei CV con Claude

`server.py` (solo libreria standard di Python 3) serve la cartella `dist` e custodisce la chiave API, che non arriva mai al browser. In locale si apre `Avvia Gestione CV.command` e si inserisce la chiave in Impostazioni: resta in `dati/impostazioni.json`, esclusa dall'archivio. Il limite complessivo è di 60 letture all'ora.

Online l'app è il servizio `gestione-cv` su Render, collegato al ramo `main` di questo repository: ogni modifica salvata lì viene pubblicata. Cartella principale `gestione-cv`, comando di build `python --version`, comando di avvio `python server.py`, controllo di salute `/healthz`. Le variabili si impostano nella pagina Environment del servizio:

| Variabile | A che cosa serve |
| --- | --- |
| `GCV_CLOUD` | `1`, attiva l'accesso con password |
| `UTENTI` | chi può entrare: `email\|password\|Nome Cognome`, una persona per riga |
| `ANTHROPIC_API_KEY` | chiave API di Claude; se manca, la lettura usa solo le regole |
| `GCV_MODEL` | facoltativa, modello diverso da `claude-sonnet-5-6` |

A Claude arrivano il testo del CV, senza email, telefoni e codice fiscale riconosciuti, e i nomi delle liste validate, esclusi i clienti. Il server non conserva i CV. Nel portale la funzione `chiediAi` dell'oggetto `host` chiamerà un servizio analogo.

Render non compila nulla: dopo una modifica al codice si esegue `npm ci && npm run build:server` e si salva nell'archivio anche `dist`.

## Metterlo su un server senza Claude

Copiare il contenuto della cartella `dist` in una cartella pubblicata da un qualsiasi server web (nginx, Apache, IIS). Non servono Node, variabili d'ambiente né regole di reindirizzamento, e funziona anche in una sottocartella. Aprire `index.html` con un doppio clic invece non basta: serve l'indirizzo del server.

L'applicazione non ha un accesso con password: chi raggiunge l'indirizzo entra e può scegliere qualsiasi ruolo di prova. Va quindi pubblicata sulla rete interna o dietro un accesso, e **non va usata con CV reali**.

Per ricompilare serve Node 18 o successivo: `npm ci`, poi `npm run build:server`. Il risultato va in `dist` e contiene sempre clienti inventati. `npm run preview` lo mostra in locale.

## Sviluppo

`npm ci`, poi `npm run dev`. I test si eseguono con `npm test`. `npm run anteprima` crea `anteprima/gestione-cv.html`, una pagina unica che si apre con un doppio clic.

`dati/liste-prova.json` contiene le liste validate, con clienti inventati al posto di quelli reali. Con `node strumenti/prepara-liste.mjs <file Excel…>` si crea `dati/liste.json` dai file originali: contiene i nomi reali dei clienti e, se c'è, viene usato da tutti i comandi tranne `build:server`. Non va in un repository pubblico né fuori dall'azienda.

## Dove sta che cosa

La cartella `src/gestione-cv` è l'applicazione, l'unica da copiare nel portale. `src/guscio` è la cornice di prova, `src/prova` contiene persone inventate e soft skill provvisorie. Dentro l'applicazione, `gerarchia.ts` decide chi vede che cosa, `archivio.ts` legge e scrive i dati, `lettura` ricava le voci da un CV, `modelli` compone Word e PDF.

## Collegamento al portale

Rispetto alle linee guida cambiano due punti. Il menu dipende dal ruolo: al posto di `CV_ITEMS` si usa `useCvItems(email)`, chiamato prima di ogni uscita anticipata del componente. L'oggetto `host` riceve anche `leggiDati`, la funzione che legge persone, profili e liste: nel portale leggerà da SharePoint.

La barra in alto contiene solo funzioni di questa applicazione, nel componente `AzioniBarra`. Se l'applicazione entra nel portale, il componente va inserito nella barra del portale. La scelta del modello AI sta in `lettura/modelloAi.ts`.

## Solleciti

`solleciti.ts` trova i CV fermi o mai compilati e compone la bozza come file `.eml` con i destinatari in copia nascosta. Il mittente è l'utente corrente. Nulla viene inviato dall'applicazione.

## Convalida e rinnovo delle certificazioni

L'archivio ha due elenchi in più, `convalide` e `rinnovi`. Ogni salvataggio confronta le certificazioni prima e dopo e crea le convalide (`allineaCertificazioni` in `archivio.ts`). `conConvalidate` restituisce il profilo con gli ultimi dati approvati: va usato ovunque un CV esca dall'applicazione. Se un archivio non ha convalide, tutte le certificazioni partono in attesa.

Stati di un rinnovo: `coda`, `carico`, `ente`, poi `rinnovata` o `chiusa`. Solo chi ha preso in carico la richiesta la porta avanti; chiunque in HR può rimetterla in coda finché non è avviata con l'ente.

## Accessibilità

Verifica del 28 dicembre 2026 sui criteri WCAG 2.2 A e AA, con axe-core su tutte le pagine del ruolo HR, in Chromium: nessuna violazione automatica a 1280 px, con zoom del browser al 200% e al 400%, e con zoom della pagina al 200%. Provati anche fuoco da tastiera, spaziatura del testo e chiusura della barra con Esc. Mancano la prova con un lettore di schermo e quella su Safari e Firefox: il risultato non equivale a una dichiarazione di conformità.

Alcune correzioni riguardano la cornice e vanno riportate nel portale: `guscio.css` (menu raccolto sotto 860 px, fuoco della linguetta), `AppSidebar.tsx`, `useHiddenBar.ts` (Esc), `uiZoom.ts` (massimo 200%) e `PortalFrame.tsx` (nome della linguetta).

Intestazioni delle tabelle e barra della selezione restano fisse durante lo scorrimento: `RiquadroTabella` e `BarraFissa` in `ui.tsx`.

## Che cosa manca prima dell'uso reale

I dati stanno in memoria e si perdono ricaricando la pagina. Le regole di visibilità sono applicate solo nel browser: la protezione vera richiede i permessi sulle cartelle di SharePoint. Vanno aggiunti il salvataggio, l'avviso se un CV cambia da due finestre, la lettura dell'organigramma e il primo caricamento.

Il pacchetto `xlsx` è alla versione usata dal portale, la 0.18.5, che ha vulnerabilità note nella lettura di file malevoli: qui lo usa solo HR per caricare le liste, ma conviene valutarne l'aggiornamento in entrambi i progetti.

## CV di prova

`CV fittizi` contiene cinque CV di persone inventate, con impaginazioni diverse: vecchio formato europeo in tabella, PDF a due colonne, inglese, tradizionale su due pagine e testo libero senza sezioni. I più difficili per la lettura a regole sono il 2 e il 5.

## CV anonimi

`modelli/anonimo.ts` prepara il CV con le iniziali, oppure con nome e iniziale del cognome, prima di passarlo ai modelli: vale per anteprima, Word, PDF, modelli caricati e raccolte .zip. Toglie email, telefoni, link e nome dai testi; in aziende, clienti e istituti toglie solo il nome completo e segnala il cognome se resta. È una pseudonimizzazione: il percorso professionale può ancora far riconoscere la persona.

## Copilot 365 e modelli di gara

Le istruzioni per l'AI stanno in `lettura/istruzioni.json`, usato dal server per Claude e dalla pagina per Copilot. Con Copilot non c'è collegamento diretto: `lettura/copilot.ts` prepara la richiesta e legge la risposta incollata. Il collegamento automatico richiede una licenza Microsoft 365 Copilot per ogni utente e un'applicazione Entra con autorizzazioni delegate approvate dall'IT; basterà allora fornire `chiediAi` e `chiediModello` nell'oggetto `host`.

`modelli/prepara.ts` adatta un file Word senza segnaposto: l'AI riceve i paragrafi numerati e restituisce un elenco di modifiche, che il codice applica al file e controlla con `controllaModello`. Se trova problemi, Claude riceve la correzione una seconda volta.

## Visibilità e organigramma

`gerarchia.ts` calcola il cono di visibilità dai riporti (`responsabile`). `visibilita: 'completa'` apre tutti i CV in consultazione alle figure apicali e la assegna solo HR. `org` contiene area, direzione, divisione e unit: i valori in `src/prova/dati.ts` sono inventati.

## Modelli Word

I segnaposto semplici sono `{{nome}}`, `{{ruolo}}`, `{{email}}`, `{{sintesi}}`, `{{data_estrazione}}`, `{{elenco_tecniche}}`, `{{elenco_soft}}`, `{{elenco_lingue}}`, `{{madrelingua}}`. Gli elenchi si aprono e si chiudono, per esempio `{{#esperienze}} … {{/esperienze}}`:

| Elenco | Campi |
| --- | --- |
| `esperienze` | `periodo`, `ruolo`, `azienda`, `cliente`, `settore`, `contesto`, `descrizione` |
| `istruzione` | `anno`, `titolo`, `livello`, `istituto`, `contesto` |
| `lingue` | `lingua`, `livello` |
| `altre_lingue` | come `lingue`, senza la madrelingua e con il livello QCER per esteso |
| `certificazioni` | `certificazione`, `ente`, `conseguita`, `scadenza`, `contesto` |
| `tecniche` | `competenza`, `livello` |
| `domini` | `dominio`, `elenco` |
| `soft` | `competenza` |

In `esperienze`, `istruzione` e `certificazioni` il campo `contesto_esteso` riporta gli stessi dati di `contesto`, separati da virgole. Il modello proposto a chi non sceglie è Standard Spindox.

`{{#ha_esperienze}} … {{/ha_esperienze}}`, e lo stesso per le altre sezioni, mostra una parte solo se contiene dati.
