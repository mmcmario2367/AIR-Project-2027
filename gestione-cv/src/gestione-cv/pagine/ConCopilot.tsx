/* I tre passi per usare Microsoft 365 Copilot con il proprio account aziendale. */
import { useRef, useState } from 'react';
import { COPILOT } from '../lettura/copilot';
import { Errore, Riga, messaggio } from '../ui';

export function ConCopilot({ richiesta, onRisposta, onAnnulla }: { richiesta: string; onRisposta: (testo: string) => void | Promise<void>; onAnnulla: () => void }) {
  const [risposta, setRisposta] = useState(''), [copiata, setCopiata] = useState(false), [errore, setErrore] = useState(''), [occupata, setOccupata] = useState(false);
  const testo = useRef<HTMLTextAreaElement>(null);
  const copia = async () => {
    try { await navigator.clipboard.writeText(richiesta); setCopiata(true); }
    catch { testo.current?.select(); setErrore('Il browser non permette la copia automatica: il testo è selezionato, copialo con la tastiera.'); }
  };
  const usa = async () => {
    setErrore(''); setOccupata(true);
    try { await onRisposta(risposta); } catch (e) { setErrore(messaggio(e)); }
    setOccupata(false);
  };
  return (
    <section className="cv-card cv-copilot">
      <h2>Continua con Copilot</h2>
      <ol>
        <li><strong>Copia la richiesta.</strong><div className="cv-azioni"><button type="button" className="hub-btn primary" onClick={copia}>{copiata ? 'Copiata' : 'Copia la richiesta'}</button></div>
          <details><summary>Vedi che cosa viene inviato</summary><textarea ref={testo} readOnly rows={8} value={richiesta} aria-label="Richiesta per Copilot" /></details></li>
        <li><strong>Incollala in Copilot</strong> con il tuo account aziendale e aspetta la risposta completa.<div className="cv-azioni"><a className="hub-chip" href={COPILOT} target="_blank" rel="noreferrer">Apri Copilot</a></div></li>
        <li><strong>Copia la risposta e incollala qui.</strong>
          <Riga etichetta="Risposta di Copilot">{id => <textarea id={id} rows={6} value={risposta} onChange={e => setRisposta(e.target.value)} />}</Riga></li>
      </ol>
      {errore && <Errore>{errore}</Errore>}
      <div className="cv-azioni"><button type="button" className="hub-btn primary" disabled={!risposta.trim() || occupata} onClick={usa}>{occupata ? 'Controllo…' : 'Usa questa risposta'}</button><button type="button" className="hub-chip" onClick={onAnnulla}>Annulla</button></div>
    </section>
  );
}
