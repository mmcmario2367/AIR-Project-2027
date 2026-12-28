/* Diario delle pratiche: tempi reali su pratiche vere, per confermare o correggere le stime. */
import { useState } from 'react';
import { fmt, misura } from './calcoli';
import { aggiungiDiario, eliminaDiario } from './api';
import type { Dati, VoceDiario } from './tipi';
import { Campo, Errore, Nota, Pagina, Riquadro, Testata, data, messaggio } from './ui';

const oggi = () => new Date().toISOString().slice(0, 10);

export function Diario({ dati, onAggiunta, onTolta }: { dati: Dati; onAggiunta: (v: VoceDiario) => void; onTolta: (id: string) => void }) {
  const processi = dati.processi.filter(p => p.attivita.length && p.stato !== 'validato').sort((a, b) => a.nome.localeCompare(b.nome));
  const [pid, setPid] = useState(processi[0]?.id ?? ''), [aid, setAid] = useState(''), [giorno, setGiorno] = useState(oggi());
  const [minuti, setMinuti] = useState(''), [quante, setQuante] = useState('1'), [nota, setNota] = useState(''), [errore, setErrore] = useState(''), [occupato, setOccupato] = useState(false);
  const proc = processi.find(p => p.id === pid);
  const att = proc?.attivita.find(a => a.id === aid) ?? proc?.attivita[0];
  const mie = dati.diario.filter(d => d.autore === dati.utente.id).sort((a, b) => b.data.localeCompare(a.data) || b.creato.localeCompare(a.creato));
  const trova = (v: VoceDiario) => { const p = dati.processi.find(x => x.id === v.processo); return [p?.nome ?? '', p?.attivita.find(a => a.id === v.attivita)?.nome ?? ''] as const; };
  const registra = async () => {
    if (!proc || !att) return;
    setOccupato(true); setErrore('');
    try {
      onAggiunta(await aggiungiDiario({ processo: proc.id, attivita: att.id, data: giorno, minuti: Number(minuti.replace(',', '.')), quantita: Number(quante.replace(',', '.')), nota }));
      setMinuti(''); setQuante('1'); setNota('');
    } catch (e) { setErrore(messaggio(e)); }
    setOccupato(false);
  };
  const m = att && misura(att, dati.diario.filter(d => d.autore === dati.utente.id));
  return (
    <Pagina>
      <Testata sopra="Self-assessment AIR" titolo="Diario delle pratiche" />
      <Nota>Per qualche giorno, ogni volta che finisci una pratica registra quanto ci hai messo. Bastano 30 secondi. Servono a confermare le stime: di solito i tempi reali sono diversi da quelli che ricordiamo.</Nota>
      {!processi.length ? <Nota>Prima inserisci almeno un processo con le sue attività.</Nota> : (
        <Riquadro titolo="Registra una pratica">
          <div className="sa-griglia">
            <Campo etichetta="Processo">{id => <select id={id} value={pid} onChange={e => { setPid(e.target.value); setAid(''); }}>{processi.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>}</Campo>
            <Campo etichetta="Attività">{id => <select id={id} value={att?.id ?? ''} onChange={e => setAid(e.target.value)}>{proc?.attivita.map(a => <option key={a.id} value={a.id}>{a.nome || 'Attività senza nome'}</option>)}</select>}</Campo>
            <Campo etichetta="Giorno">{id => <input id={id} type="date" value={giorno} max={oggi()} onChange={e => setGiorno(e.target.value)} />}</Campo>
            <Campo etichetta="Minuti impiegati" aiuto="Lavoro effettivo, senza le attese.">{id => <input id={id} type="number" min="1" inputMode="decimal" value={minuti} onChange={e => setMinuti(e.target.value)} />}</Campo>
            <Campo etichetta="Quante pratiche" aiuto="Se ne hai lavorate più insieme, il totale.">{id => <input id={id} type="number" min="1" value={quante} onChange={e => setQuante(e.target.value)} />}</Campo>
            <Campo etichetta="Nota" aiuto="Facoltativa: per esempio «pratica complessa».">{id => <input id={id} value={nota} onChange={e => setNota(e.target.value)} />}</Campo>
          </div>
          {att && <p className="sa-calcolo">Stima nella scheda: {att.minuti != null ? `${fmt(att.minuti)} minuti` : 'non indicata'}.{m && ` Le tue registrazioni: ${fmt(m.minutiMedi, 1)} minuti a pratica su ${fmt(m.pratiche)} pratiche.`}</p>}
          <Errore>{errore}</Errore>
          <div className="sa-card-capo"><span /><button type="button" className="hub-row-btn" disabled={occupato || !minuti || !quante || !att} onClick={registra}>Registra</button></div>
        </Riquadro>
      )}
      <div className="hub-table-card">
        <table className="hub-table">
          <thead><tr><th>Giorno</th><th>Processo</th><th>Attività</th><th>Minuti</th><th>Pratiche</th><th>Nota</th><th /></tr></thead>
          <tbody>
            {mie.map(v => { const [pn, an] = trova(v); return (
              <tr key={v.id}><td className="date">{data(v.data)}</td><td>{pn}</td><td>{an}</td><td>{fmt(v.minuti)}</td><td>{fmt(v.quantita)}</td><td>{v.nota}</td>
                <td className="act"><button type="button" className="hub-row-btn ghost" onClick={async () => { try { await eliminaDiario(v.id); onTolta(v.id); } catch (e) { setErrore(messaggio(e)); } }}>Elimina</button></td></tr>
            ); })}
            {!mie.length && <tr><td colSpan={7} className="hub-empty">Nessuna pratica registrata.</td></tr>}
          </tbody>
        </table>
      </div>
    </Pagina>
  );
}
