/* Caricamento di un modello Word: se ha già i segnaposto si controlla, altrimenti li inserisce l'AI. */
import { createContext, useContext, useState } from 'react';
import { useArchivio } from '../archivio';
import { leggiJson, richiestaModelloCopilot } from '../lettura/copilot';
import { valoriPer } from '../modelli/contenuto';
import type { RichiestaModello, RispostaModello } from '../modelli/prepara';
import { Errore, ZonaFile, messaggio } from '../ui';
import { useModelloAi } from '../lettura/modelloAi';
import { ConCopilot } from './ConCopilot';
import { CV_ESEMPIO } from './esempio';

export const ServizioModelli = createContext<((r: RichiestaModello) => Promise<RispostaModello>) | undefined>(undefined);
export interface ModelloPronto { nome: string; file: Uint8Array; note: string; conAi: boolean }

export function CaricaModello({ testo, onPronto }: { testo: string; onPronto: (m: ModelloPronto) => void }) {
  const { liste } = useArchivio(), chiedi = useContext(ServizioModelli), preferito = useModelloAi(!!chiedi);
  const [leggo, setLeggo] = useState(''), [errore, setErrore] = useState('');
  const [daPreparare, setDaPreparare] = useState<{ nome: string; dati: Uint8Array; richiesta: RichiestaModello } | null>(null), [copilot, setCopilot] = useState(false);
  const esempio = () => valoriPer(CV_ESEMPIO, liste);
  const finito = (m: ModelloPronto) => { setDaPreparare(null); setCopilot(false); onPronto(m); };

  const carica = async ([f]: File[]) => {
    setErrore(''); setDaPreparare(null); setCopilot(false); setLeggo(`Controllo ${f.name}…`);
    try {
      if (!/\.docx$/i.test(f.name)) throw new Error('Serve un file Word .docx. Se hai un .doc o un PDF, aprilo in Word e salvalo come .docx.');
      const p = await import('../modelli/prepara'), { controllaModello } = await import('../modelli/segnaposto');
      const dati = new Uint8Array(await f.arrayBuffer()), nome = f.name.replace(/\.docx$/i, '');
      if (await p.haSegnaposto(dati)) {
        const problemi = await controllaModello(dati, esempio());
        if (problemi.length) setErrore(`Il modello ha segnaposto da correggere. ${problemi.join(' ')}`);
        else finito({ nome, file: dati, note: '', conAi: false });
      } else setDaPreparare({ nome, dati, richiesta: { paragrafi: await p.paragrafiDi(dati) } });
    } catch (e) { setErrore(messaggio(e)); }
    setLeggo('');
  };
  const conClaude = async () => {
    const d = daPreparare!;
    setErrore(''); setLeggo('Claude adatta il modello: può servire un minuto…');
    try {
      const p = await import('../modelli/prepara');
      let richiesta = d.richiesta;
      for (let giro = 0; ; giro++) {
        const risposta = p.leggiRisposta(await chiedi!(richiesta)), { file, problemi } = await p.prova(d.dati, risposta, esempio());
        if (!problemi.length) { finito({ nome: d.nome, file, note: risposta.note, conAi: true }); break; }
        if (giro) throw new Error(`Claude non è riuscito ad adattare questo modello. ${problemi.slice(0, 3).join(' ')}`);
        richiesta = { ...d.richiesta, precedenti: p.conProblemi(risposta, problemi) };
      }
    } catch (e) { setErrore(messaggio(e)); }
    setLeggo('');
  };
  const conCopilot = async (testoRisposta: string) => {
    const p = await import('../modelli/prepara'), d = daPreparare!, risposta = p.leggiRisposta(leggiJson(testoRisposta)), { file, problemi } = await p.prova(d.dati, risposta, esempio());
    if (!problemi.length) return finito({ nome: d.nome, file, note: risposta.note, conAi: true });
    setDaPreparare({ ...d, richiesta: { ...d.richiesta, precedenti: p.conProblemi(risposta, problemi) } });
    throw new Error(`La risposta non basta ancora: ${problemi.slice(0, 3).join(' ')} Copia di nuovo la richiesta, che ora contiene la correzione, e ripeti.`);
  };
  return <>
    <ZonaFile accetta=".docx" testo={testo} occupata={leggo} onFile={carica} />
    {daPreparare && !copilot && !leggo && <section className="cv-card">
      <h2>Adatta «{daPreparare.nome}»</h2>
      <p className="hub-hint">Questo modello non ha ancora i segnaposto, cioè i punti in cui scrivere i dati. L’AI li inserisce al posto dei campi vuoti e degli esempi, senza cambiare grafica e titoli. All’AI arriva solo il testo del modello, non il CV.</p>
      <div className="cv-azioni">{chiedi && <button type="button" className={preferito === 'copilot' ? 'hub-chip' : 'hub-btn primary'} onClick={conClaude}>Adatta con Claude</button>}<button type="button" className={preferito === 'copilot' || !chiedi ? 'hub-btn primary' : 'hub-chip'} onClick={() => setCopilot(true)}>Adatta con Copilot</button></div>
    </section>}
    {daPreparare && copilot && <ConCopilot richiesta={richiestaModelloCopilot(daPreparare.richiesta)} onRisposta={conCopilot} onAnnulla={() => setCopilot(false)} />}
    {errore && <Errore>{errore}</Errore>}
  </>;
}
