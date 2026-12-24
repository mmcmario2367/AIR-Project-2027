/* Impostazioni del collegamento a Claude: la chiave si inserisce solo in locale, nella Demo Area è impostata su Render. */
import { useState } from 'react';
import { Errore, Riga, Testata, messaggio } from '../gestione-cv/ui';
import { salvaImpostazioni, verificaAi, type StatoAi } from './ai';

export function Impostazioni({ stato, onStato }: { stato: StatoAi; onStato: (s: StatoAi) => void }) {
  const [chiave, setChiave] = useState(''), [modello, setModello] = useState(stato.modello);
  const [occupata, setOccupata] = useState(false), [errore, setErrore] = useState(''), [esito, setEsito] = useState('');
  const fai = async (azione: () => Promise<string>) => {
    setOccupata(true); setErrore(''); setEsito('');
    try { setEsito(await azione()); } catch (e) { setErrore(messaggio(e)); }
    setOccupata(false);
  };
  const salva = (d: Parameters<typeof salvaImpostazioni>[0], testo: string) => fai(async () => { onStato(await salvaImpostazioni(d)); setChiave(''); return testo; });
  return (
    <main className="hub-main top cv-root"><div className="hub-page">
      <Testata sopra="Gestione CV" parola="Impostazioni" />
      <section className="cv-card">
        <h2>Lettura dei CV con Claude</h2>
        <p className="hub-hint">{stato.ai ? `Chiave API ${stato.cloud ? 'impostata su Render' : 'salvata su questo computer'} (termina con ${stato.finale}). Modello: ${stato.modello}.` : stato.cloud ? 'Chiave API non impostata: va aggiunta su Render come ANTHROPIC_API_KEY.' : 'Chiave API non inserita: i CV si leggono con le sole regole.'}</p>
        {!stato.cloud && <div className="cv-modulo">
          <Riga etichetta="Chiave API di Claude" suggerimento="Resta su questo computer e non viene mai mostrata.">{id => <input id={id} type="password" autoComplete="off" placeholder="sk-ant-…" value={chiave} onChange={e => setChiave(e.target.value)} />}</Riga>
          <Riga etichetta="Modello">{id => <select id={id} value={modello} onChange={e => setModello(e.target.value)}>{stato.modelli.map(m => <option key={m}>{m}</option>)}</select>}</Riga>
        </div>}
        {errore && <Errore>{errore}</Errore>}
        {esito && <p className="hub-hint" role="status">{esito}</p>}
        <div className="cv-card-capo"><span />
          {!stato.cloud && stato.ai && <button type="button" className="hub-row-btn ghost" disabled={occupata} onClick={() => salva({ togli: true }, 'Chiave rimossa.')}>Rimuovi la chiave</button>}
          {stato.ai && <button type="button" className="hub-row-btn" disabled={occupata} onClick={() => fai(async () => { await verificaAi(); return 'Collegamento riuscito: Claude risponde.'; })}>{occupata ? 'Attendi…' : 'Verifica il collegamento'}</button>}
          {!stato.cloud && <button type="button" className="hub-row-btn" disabled={occupata || (!chiave.trim() && modello === stato.modello)} onClick={() => salva({ chiave, modello }, 'Impostazioni salvate.')}>Salva</button>}
        </div>
      </section>
    </div></main>
  );
}
