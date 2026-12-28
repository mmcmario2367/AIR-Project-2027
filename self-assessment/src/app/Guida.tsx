/* Come compilare: le definizioni che in un'intervista spiegherebbe il consulente. */
import { Pagina, Riquadro, Testata } from './ui';

export function Guida() {
  return (
    <Pagina>
      <Testata sopra="Self-assessment AIR" titolo="Come compilare" />
      <Riquadro titolo="Perché ti chiediamo questi dati">
        <p className="hub-hint">Il programma AIR cerca dove l’automazione e l’intelligenza artificiale possono togliere lavoro ripetitivo. Per capirlo servono i passi dei processi, quanto tempo richiedono e quante volte capitano. Nessun dato serve a valutare le persone: interessano le attività, non chi le svolge.</p>
      </Riquadro>
      <Riquadro titolo="Come si compila">
        <p className="hub-hint">Apri il processo e rispondi alle domande nella scheda «Racconta»: una domanda alla volta, con risposte rapide da toccare. Il flowchart si disegna mentre rispondi; se qualcosa non torna, clicca sul passo e correggilo. Le risposte si salvano da sole.</p>
      </Riquadro>
      <Riquadro titolo="Le quattro informazioni che contano">
        <dl className="sa-def">
          <dt>Attività</dt><dd>Un passo con un risultato riconoscibile, per esempio «Compilazione del DGUE» o «Controllo delle presenze del mese». Né un clic né un intero processo: di solito un processo ha da 3 a 15 attività.</dd>
          <dt>Minuti ogni volta</dt><dd>Il tempo di lavoro effettivo per una pratica, senza le attese. Se varia molto, indica il valore tipico e scrivi nei problemi che cosa lo fa variare.</dd>
          <dt>Quante volte e periodo</dt><dd>Il numero di pratiche in un periodo: 10 al mese, 3 al giorno, 1 all’anno. Il sistema calcola le ore l’anno con 220 giorni e 46 settimane lavorative.</dd>
          <dt>Come si svolge oggi</dt><dd>A mano, in parte automatica (per esempio un foglio Excel con formule) o automatica.</dd>
        </dl>
      </Riquadro>
      <Riquadro titolo="Un esempio">
        <p className="hub-hint">«Compilazione del DGUE»: 120 minuti ogni volta, 10 volte al mese, a mano, criticità alta, 10% da rifare. Problema: i dati societari si ricopiano ogni volta da file diversi. Idea: un modulo precompilato da un archivio unico. Risultato: 10 × 12 × 120 minuti = 240 ore l’anno.</p>
      </Riquadro>
      <Riquadro titolo="Dopo l’invio">
        <p className="hub-hint">I consulenti AIR leggono la scheda e, se serve, ti fanno una domanda in fondo alla pagina del processo: lo stato diventa «da chiarire». Rispondi lì. Quando la scheda è completa, la validano. Nel frattempo il diario delle pratiche aiuta a confermare i tempi.</p>
      </Riquadro>
    </Pagina>
  );
}
