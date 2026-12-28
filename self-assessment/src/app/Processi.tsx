/* Elenco dei processi: per chi compila quelli delle sue aree, per i consulenti tutti. */
import { useState } from 'react';
import { completezza, fmt, oreProcesso } from './calcoli';
import { salvaProcesso } from './api';
import type { Dati, Processo, Stato } from './tipi';
import { Badge, Barra, Campo, Errore, Nota, Pagina, Testata, data, messaggio } from './ui';

const STATI: Stato[] = ['da compilare', 'in compilazione', 'inviato', 'da chiarire', 'validato'];
/** Prima ciò che chiede un’azione: i chiarimenti, poi le bozze. */
const ORDINE: Stato[] = ['da chiarire', 'in compilazione', 'da compilare', 'inviato', 'validato'];

export function Processi({ dati, onApri, onCambio }: { dati: Dati; onApri: (id: string) => void; onCambio: (p: Processo) => void }) {
  const cons = dati.utente.ruolo !== 'compilatore';
  const [area, setArea] = useState(''), [stato, setStato] = useState(''), [cerca, setCerca] = useState('');
  const [nuovo, setNuovo] = useState(false), [nome, setNome] = useState(''), [areaNuovo, setAreaNuovo] = useState(dati.aree[0]?.id ?? ''), [errore, setErrore] = useState('');
  const nomeArea = (id: string) => dati.aree.find(a => a.id === id)?.nome ?? id;
  const elenco = dati.processi
    .filter(p => (!area || p.area === area) && (!stato || p.stato === stato) && (!cerca || p.nome.toLowerCase().includes(cerca.toLowerCase())))
    .sort((a, b) => nomeArea(a.area).localeCompare(nomeArea(b.area)) || ORDINE.indexOf(a.stato) - ORDINE.indexOf(b.stato) || a.nome.localeCompare(b.nome));
  const crea = async () => {
    setErrore('');
    try { const p = await salvaProcesso({ area: areaNuovo, nome: nome.trim(), attivita: [] }); onCambio(p); onApri(p.id); }
    catch (e) { setErrore(messaggio(e)); }
  };
  return (
    <Pagina>
      <Testata sopra="Self-assessment AIR" titolo={cons ? 'Tutti i processi' : 'I miei processi'}>
        <button type="button" className="hub-btn primary" onClick={() => setNuovo(!nuovo)}>Aggiungi un processo</button>
      </Testata>
      {!cons && <Nota>Per ogni processo descrivi le attività che svolgi, quanto tempo richiedono e quante volte capitano. Quando hai finito premi «Invia ai consulenti»: ti scriveranno qui se serve un chiarimento, senza bisogno di un’intervista.</Nota>}
      {nuovo && (
        <section className="sa-card">
          <div className="sa-griglia">
            <Campo etichetta="Nome del processo" aiuto="Come lo chiamate nel vostro ufficio, per esempio «Rimborso delle note spese».">{id => <input id={id} value={nome} onChange={e => setNome(e.target.value)} autoFocus />}</Campo>
            {dati.aree.length > 1 && <Campo etichetta="Area">{id => <select id={id} value={areaNuovo} onChange={e => setAreaNuovo(e.target.value)}>{dati.aree.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>}</Campo>}
          </div>
          <Errore>{errore}</Errore>
          <div className="sa-card-capo"><span /><button type="button" className="hub-row-btn" disabled={!nome.trim() || !areaNuovo} onClick={crea}>Crea e compila</button></div>
        </section>
      )}
      <div className="hub-tools">
        <input className="hub-search" placeholder="Cerca un processo" value={cerca} onChange={e => setCerca(e.target.value)} aria-label="Cerca un processo" />
        {dati.aree.length > 1 && <select className="hub-filter" value={area} onChange={e => setArea(e.target.value)} aria-label="Area"><option value="">Tutte le aree</option>{dati.aree.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>}
        <select className="hub-filter" value={stato} onChange={e => setStato(e.target.value)} aria-label="Stato"><option value="">Tutti gli stati</option>{STATI.map(s => <option key={s}>{s}</option>)}</select>
        <span className="hub-count">{elenco.length} processi</span>
      </div>
      <div className="hub-table-card">
        <table className="hub-table">
          <thead><tr><th>Processo</th>{dati.aree.length > 1 && <th>Area</th>}<th>Stato</th><th>Attività</th><th>Completezza</th><th>Ore l’anno</th><th>Aggiornato</th><th /></tr></thead>
          <tbody>
            {elenco.map(p => (
              <tr key={p.id}>
                <td className="client">{p.nome}{p.proposto && !p.attivita.length && <span className="hub-tag">proposto</span>}</td>
                {dati.aree.length > 1 && <td>{nomeArea(p.area)}</td>}
                <td><Badge stato={p.stato} /></td>
                <td>{p.attivita.length}</td>
                <td className="sa-nowrap"><Barra valore={completezza(p)} /> {completezza(p)}%</td>
                <td>{p.attivita.length ? fmt(oreProcesso(p)) : ''}</td>
                <td className="date">{data(p.aggiornato)}</td>
                <td className="act"><button type="button" className="hub-row-btn" onClick={() => onApri(p.id)}>{p.stato === 'validato' || (cons && p.stato !== 'da chiarire' && p.stato !== 'inviato') ? 'Apri' : cons ? 'Rivedi' : 'Compila'}</button></td>
              </tr>
            ))}
            {!elenco.length && <tr><td colSpan={8} className="hub-empty">{dati.processi.length ? 'Nessun processo con questi filtri.' : 'Non ci sono ancora processi: aggiungi il primo.'}</td></tr>}
          </tbody>
        </table>
      </div>
    </Pagina>
  );
}
