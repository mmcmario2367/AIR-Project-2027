# Self-assessment AIR

Per usare l'applicazione vedi le [istruzioni d'uso](ISTRUZIONI.md); questa pagina è per chi lavora sul codice.

Prototipo per l'assessment AS-IS del programma AIR: gli utenti dei processi inseriscono attività, tempi, volumi e frequenze; i consulenti le analizzano senza interviste. Sette aree: Facility Management, Administration and Controlling, HR Administration, Pre-sales (Advise), Bid Management, Legal e Compliance, Acquisti e Business Travel.

È scritto in React 18 e TypeScript e si compila con Vite. Il server `server.py` serve la cartella `dist`, conserva i dati, controlla accessi e permessi e fa da tramite verso Claude. La cornice grafica in `src/guscio` è la stessa di Gestione CV.

## Dati

In locale l'archivio è `dati/archivio.sqlite` (solo libreria standard di Python), escluso dal repository insieme a `dati/impostazioni.json` con la chiave API. Online il disco dei servizi Render si azzera a ogni riavvio, quindi i dati stanno nel Postgres indicato da `DATABASE_URL`, letto con `pg8000` (`requirements.txt`).

Ogni oggetto è una riga della tabella `oggetti` (tipo, id, JSON): aree, utenti, processi con le loro attività e i commenti, voci del diario, use case. La tabella `segreti` contiene la chiave che firma le sessioni.

Le ore l'anno sono minuti × volume × occorrenze del periodo (giorno 220, settimana 46, mese 12, trimestre 4, anno 1); un FTE vale 1.650 ore. I calcoli e le segnalazioni stanno in `src/app/calcoli.ts`, con i test in `tests`.

## Permessi

Il server li applica a ogni richiesta: un compilatore legge e scrive solo i processi delle sue aree e il proprio diario, non modifica un processo validato e non vede gli use case. Consulenti e amministratori vedono tutto; solo l'amministratore gestisce persone, aree e backup. Ogni salvataggio di un processo porta il numero di versione: se nel frattempo un'altra persona lo ha modificato, il server rifiuta e chiede di ricaricare.

## Online su Render

Servizio `self-assessment`, collegato al ramo `main`: cartella principale `self-assessment`, comando di build `pip install -r requirements.txt`, comando di avvio `python server.py`, controllo di salute `/healthz`. Render non compila la pagina: dopo una modifica al codice si esegue `npm ci && npm run build` e si salva nel repository anche `dist`.

| Variabile | A che cosa serve |
| --- | --- |
| `SA_CLOUD` | `1`, attiva l'accesso con email e password |
| `SA_ADMIN` | primo amministratore, `email\|password\|Nome Cognome`; serve solo al primo avvio, poi le persone si gestiscono nell'applicazione |
| `SA_ADMIN_RESET` | recupero accesso: con un valore qualsiasi (es. `1`) la password dell'amministratore torna quella scritta in `SA_ADMIN`; vale una volta per ogni valore, poi si può togliere |
| `DATABASE_URL` | indirizzo interno del Postgres di Render |
| `ANTHROPIC_API_KEY` | chiave API di Claude; se manca, le funzioni con Claude sono spente |
| `SA_MODEL` | facoltativa, modello diverso da `claude-sonnet-5-6` |

## Claude

Due funzioni, entrambe con risposta in JSON vincolato da uno schema: `ai/attivita` propone le attività da una descrizione a parole, senza inventare tempi e volumi; `ai/sintesi` analizza un'area per i consulenti. Per la sintesi il server compone i dati da sé e non invia nomi né email delle persone. Il limite è di 60 richieste all'ora.

## Sviluppo

`npm ci`, poi in due finestre `npm start` (server sulla porta 8788) e `npm run dev`. I test si eseguono con `npm test`. `dati/catalogo-processi.json` contiene i processi proposti per Bid Management e HR Administration, `dati/dati-prova.json` quattro processi inventati per le prove in locale.

## Che cosa manca prima dell'uso esteso

L'accesso è con password gestite nell'applicazione: nello Spindox Hub andrà sostituito dall'accesso Microsoft. Il backup è manuale. Non ci sono notifiche via email: chi compila vede le domande dei consulenti solo aprendo l'applicazione.
