# Gestione CV: istruzioni d'uso

Gestione CV legge un curriculum in Word, PDF o testo, ne ricava le voci e lo riscrive nel modello Standard Spindox. È un prototipo: le persone sono inventate e le modifiche si perdono ricaricando la pagina.

## Accesso

- **Online:** https://gestione-cv.onrender.com, con le credenziali ricevute da Mario Calcagnini. Dopo 15 minuti senza visite il servizio si ferma: alla prima apertura può servire circa un minuto.
- **Sul proprio computer:** vedi «Avvio sul proprio computer».

## Prova guidata

1. In basso a sinistra, in «Prova come», scegli Valentina Longo (HR).
2. Apri Documenti > Converti un CV.
3. Lascia attiva la casella «Leggi il CV con Claude» e carica uno dei file della cartella `CV fittizi`. Se la casella non c'è, manca la chiave API e la lettura segue le regole.
4. Controlla le voci trovate. Con Correggi le modifichi, con la spunta scegli quali tenere. In fondo ci sono le righe del CV non utilizzate.
5. Premi Scegli il modello, lascia Standard Spindox e scarica il file Word o PDF.

Per un CV anonimo, prima di scaricare attiva «Anonimizza il CV»: restano il nome e l'iniziale del cognome, per esempio «Martina C.». Aziende, date e titoli non cambiano, quindi chi conosce la persona potrebbe riconoscerla.

Per il confronto, ripeti con lo stesso CV togliendo la spunta a «Leggi il CV con Claude».

## I CV fittizi

Persone, aziende e dati sono inventati. La lettura con le sole regole è stata provata su tutti e cinque; quella con Claude è da verificare.

| File | Impaginazione | Che cosa succede con le sole regole |
| --- | --- | --- |
| 1 Giorgio Valenti | Vecchio formato europeo, in tabella | Lettura buona |
| 2 Martina Colombo | PDF a due colonne | Nome sbagliato: «Design Thinking» |
| 3 Adrian Novak | In inglese | Manca il croato, sua madrelingua |
| 4 Federico Lodi | Tradizionale, due pagine | Lettura buona |
| 5 Sofia Marchi | Testo libero, senza sezioni | Inglese e spagnolo risultano madrelingua |

## Altre funzioni

| Voce del menu | A che cosa serve | Chi la vede |
| --- | --- | --- |
| Il mio CV | Compilare il proprio profilo scegliendo dalle liste validate | Tutti |
| Aggiorna da un CV | Aggiungere al proprio profilo le voci lette da un CV | Tutti |
| Estrai il mio CV | Scaricare il proprio CV in Word o PDF | Tutti |
| CV delle persone, Cruscotto | Consultare i profili della propria area | Responsabili e HR |
| Richieste, Liste validate, Modelli di CV | Approvare voci nuove, aggiornare le liste, caricare modelli Word | HR |

## Avvio sul proprio computer

Serve Python 3, senza altre installazioni.

1. Estrai lo zip ricevuto, oppure scaricalo dal repository con Code > Download ZIP.
2. Su Mac apri `gestione-cv/Avvia Gestione CV.command`. Se macOS lo blocca: Impostazioni di Sistema > Privacy e sicurezza > Apri comunque. Su Windows apri il terminale nella cartella `gestione-cv`, esegui `py server.py` e vai su http://127.0.0.1:8787 (avvio non ancora provato su Windows).
3. Per la lettura con Claude inserisci una chiave API in Impostazioni > Collegamento a Claude. Resta sul computer. Senza chiave si usano le sole regole.

## Regole sui dati

- Usa solo CV inventati. Per quelli reali servono prima il via libera privacy e i permessi di accesso, che il prototipo non ha.
- Con Claude il testo del CV viene inviato ad Anthropic. Email, telefoni e codice fiscale riconosciuti vengono tolti; nome e resto del testo no.
- Le scansioni non si leggono: serve un file con testo selezionabile.
- Chiunque usi l'app può scegliere qualsiasi ruolo di prova: i ruoli mostrano le viste, non proteggono i dati.
- Il modello Standard Spindox è una proposta, da far approvare a HR.
- Non mandare la chiave API per email o chat e non salvarla nel repository.
