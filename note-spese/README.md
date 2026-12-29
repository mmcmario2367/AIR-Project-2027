# Gestione note spese

Prototipo del processo Nota spese di HR Administration, con persone, clienti e importi inventati. Il dipendente inserisce la nota, il responsabile approva, HR controlla solo le eccezioni e chiude il mese con i file per ADP, Edenred e Bandi.

I dati restano nel browser: ogni persona lavora su una propria copia e Impostazioni, Ripristina i dati iniziali riporta tutto all'inizio. Massimali, tariffe, codici voce e tracciati sono dimostrativi. **Non va usato con note spese reali.**

## Lettura con Claude

Il dipendente può caricare un PDF con nota e scontrini: ne nasce una spesa per riga, confrontata con il suo giustificativo. In Impostazioni si caricano policy e regolamenti (PDF, Word, testo, immagine): i valori proposti riportano il passaggio di origine e si applicano solo dopo conferma. I documenti non vengono conservati. In `documenti di prova` ci sono due PDF inventati.

## Online su Render

Servizio `note-spese`, collegato al ramo `main`: cartella principale `note-spese`, comando di build `python --version`, comando di avvio `python server.py`, controllo di salute `/healthz`.

| Variabile | A che cosa serve |
| --- | --- |
| `NS_CLOUD` | `1`, attiva l'accesso con password |
| `UTENTI` | chi può entrare: `email\|password\|Nome Cognome`, una persona per riga; finché manca nessuno entra |
| `ANTHROPIC_API_KEY` | facoltativa, chiave API di Claude per lettura dei giustificativi, messaggi e domande libere |
| `NS_MODEL` | facoltativa, modello diverso da `claude-sonnet-5-6` |

## Sviluppo

`src/dati-e-controlli.js` genera i dati e contiene le regole, `src/pagina.js` l'interfaccia. Dopo una modifica si esegue `python3 compila.py` e si salva nel repository anche `dist`. Il server si prova con `python3 tests/prova_server.py`.
