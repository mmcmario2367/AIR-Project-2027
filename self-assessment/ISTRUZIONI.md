# Self-assessment AIR: istruzioni d'uso

Il self-assessment sostituisce le interviste dell'assessment AIR. Chi lavora nei processi descrive da sé le attività, i tempi, i volumi e le frequenze; i consulenti AIR leggono le schede, chiedono chiarimenti nella pagina del processo e preparano gli use case.

## Accesso

- **Online:** all'indirizzo del servizio `self-assessment` su Render, con email e password ricevute dall'amministratore. Dopo 15 minuti senza visite il servizio si ferma: alla prima apertura può servire circa un minuto. I dati restano nel database.
- **Sul proprio computer:** doppio clic su `Avvia Self-assessment.command`, poi scegli una delle persone di prova. I dati restano nella cartella `dati` del computer.

## Tre ruoli

| Ruolo | Che cosa fa |
| --- | --- |
| Compilatore | Compila i processi delle sue aree e il diario delle pratiche, risponde alle domande dei consulenti |
| Consulente AIR | Vede tutte le aree, chiede chiarimenti, valida i processi, crea gli use case, esporta in Excel, usa la sintesi con Claude |
| Amministratore | Come il consulente, in più gestisce persone, aree, catalogo dei processi e backup |

## Per chi compila

1. Apri **I miei processi**. Trovi i processi proposti per la tua area; se ne manca uno, premi **Aggiungi un processo**.
2. Apri il processo e premi **Aggiungi un'attività** per ogni passo. Per ciascuno indica minuti ogni volta, quante volte e il periodo (al giorno, alla settimana, al mese, al trimestre, all'anno), come si svolge oggi e i problemi. Le ore l'anno si calcolano da sole.
3. Se preferisci raccontare il processo a parole, usa **Descrivi il processo a parole**: Claude propone l'elenco delle attività, tempi e volumi li inserisci tu.
4. Premi **Salva la bozza** quando vuoi, e **Invia ai consulenti** quando hai finito.
5. Per qualche giorno, nel **Diario delle pratiche** registra quanto impieghi su pratiche reali: serve a verificare le stime.
6. Se lo stato diventa **da chiarire**, trovi la domanda in fondo alla pagina del processo: rispondi lì.

La pagina **Come compilare** spiega le definizioni con un esempio.

## Per i consulenti

- **Cruscotto:** avanzamento per area, ore l'anno e FTE censiti, quota del tempo a mano, attività che pesano di più e segnalazioni. Le segnalazioni sostituiscono le domande di verifica di un'intervista: attività da più di un FTE, tempi oltre la giornata, campi mancanti, scarti di almeno il 30% tra diario e stima, rilavorazioni oltre il 30%, attività ripetute.
- **Pagina del processo:** in fondo scrivi al compilatore, chiedi un chiarimento (lo stato diventa «da chiarire») oppure valida. Se modifichi tu la scheda, salva prima di cambiare lo stato.
- **Use case:** scegli le attività coinvolte e la riduzione stimata; ore di base, ore liberate e FTE si calcolano dalle schede.
- **Sintesi con Claude:** per un'area propone so what, hotspot, use case, dati da verificare e domande. Claude riceve le schede senza nomi né email delle persone. Un use case proposto si crea con un clic, con riduzione da stimare.
- **Esporta in Excel:** fogli Processi, Attività, Segnalazioni e Use case, per tutte le aree o per quella scelta.

## Per l'amministratore

- **Persone:** aggiungi una persona con email aziendale, nome, ruolo e, per i compilatori, le aree. Online la password viene mostrata una sola volta: copiala e mandala alla persona con l'indirizzo del servizio. Con **Nuova password** se ne genera un'altra; con Accesso «disattivato» la persona non entra più.
- **Aree:** responsabile e referenti di ogni area.
- **Dati e backup:** scarica il backup in JSON e conservalo nella cartella AIR Project dello shared drive; con **Ripristina** si ricarica. **Carica il catalogo** aggiunge come «proposti» i processi già emersi a dicembre (le dieci fasi di Bid Management e i 33 processi di HR Administration). Sul proprio computer c'è anche **Carica i dati di prova**, con quattro processi inventati.

## Prova guidata sul proprio computer

1. Avvia con `Avvia Self-assessment.command` ed entra come Andrea Conti (amministratore).
2. In Amministrazione > Dati e backup premi **Carica i dati di prova**, poi **Carica il catalogo**.
3. Apri il **Cruscotto**: in cima alle segnalazioni c'è il controllo delle note spese da 3.600 ore l'anno.
4. Premi **Cambia persona** in basso a sinistra ed entra come Laura Ferri (compilatrice di Bid Management): il processo «Raccolta dei contributi per l'offerta» ha una domanda dei consulenti a cui rispondere.
5. Registra una pratica nel **Diario** e torna come Chiara Neri (consulente) per vedere lo scarto rispetto alla stima.
