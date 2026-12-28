/* Cruscotto dei consulenti: avanzamento per area, dove si concentra il tempo, segnalazioni. */
import { useState } from 'react';
import { candidata, completezza, fmt, fte, oreAnnue, oreProcesso, segnalazioni } from './calcoli';
import { esportaExcel } from './esporta';
import type { Dati } from './tipi';
import { Errore, Numero, Pagina, Riquadro, Testata, messaggio } from './ui';

export function Cruscotto({ dati, onApri }: { dati: Dati; onApri: (id: string) => void }) {
  const [area, setArea] = useState(''), [errore, setErrore] = useState('');
  const processi = dati.processi.filter(p => !area || p.area === area);
  const ore = processi.reduce((s, p) => s + oreProcesso(p), 0);
  const att = processi.flatMap(p => p.attivita.map(a => ({ p, a, ore: oreAnnue(a) ?? 0 })));
  const manuali = att.filter(x => x.a.automazione === 'manuale').reduce((s, x) => s + x.ore, 0);
  const top = [...att].sort((x, y) => y.ore - x.ore).slice(0, 12);
  const alert = segnalazioni(processi, dati.diario);
  const conta = (s: string) => processi.filter(p => p.stato === s).length;
  const aree = dati.aree.map(a => {
    const ps = dati.processi.filter(p => p.area === a.id);
    return { a, n: ps.length, inviati: ps.filter(p => ['inviato', 'da chiarire', 'validato'].includes(p.stato)).length, validati: ps.filter(p => p.stato === 'validato').length, ore: ps.reduce((s, p) => s + oreProcesso(p), 0), compl: ps.length ? Math.round(ps.reduce((s, p) => s + completezza(p), 0) / ps.length) : 0 };
  });
  return (
    <Pagina>
      <Testata sopra="Consulenti AIR" titolo="Cruscotto">
        <select className="hub-filter" value={area} onChange={e => setArea(e.target.value)} aria-label="Area"><option value="">Tutte le aree</option>{dati.aree.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>
        <button type="button" className="hub-btn primary" onClick={() => esportaExcel(dati, area || undefined).catch(e => setErrore(messaggio(e)))}>Esporta in Excel</button>
      </Testata>
      <Errore>{errore}</Errore>
      <div className="sa-numeri">
        <Numero valore={fmt(processi.length)} etichetta="processi" />
        <Numero valore={`${fmt(conta('inviato') + conta('da chiarire') + conta('validato'))}`} etichetta="inviati dai compilatori" />
        <Numero valore={fmt(conta('validato'))} etichetta="validati" />
        <Numero valore={fmt(ore)} etichetta="ore l’anno censite" />
        <Numero valore={fte(ore)} etichetta="FTE" />
        <Numero valore={ore ? `${Math.round((100 * manuali) / ore)}%` : '0%'} etichetta="del tempo a mano" />
      </div>
      {!area && (
        <div className="hub-table-card">
          <table className="hub-table">
            <thead><tr><th>Area</th><th>Processi</th><th>Inviati</th><th>Validati</th><th>Completezza media</th><th>Ore l’anno</th><th>FTE</th></tr></thead>
            <tbody>{aree.map(x => <tr key={x.a.id}><td className="client"><button type="button" className="sa-link" onClick={() => setArea(x.a.id)}>{x.a.nome}</button></td><td>{x.n}</td><td>{x.inviati}</td><td>{x.validati}</td><td>{x.n ? `${x.compl}%` : ''}</td><td>{fmt(x.ore)}</td><td>{fte(x.ore)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      <Riquadro titolo="Dove va il tempo">
        <div className="hub-table-card">
          <table className="hub-table">
            <thead><tr><th>Attività</th><th>Processo</th><th>Ore l’anno</th><th>Come oggi</th><th>Rilavorazioni</th><th /></tr></thead>
            <tbody>
              {top.map(({ p, a, ore }) => <tr key={a.id}><td className="client">{a.nome}{candidata(a) && <span className="hub-tag">candidata</span>}</td><td>{p.nome}</td><td>{fmt(ore)}</td><td>{a.automazione}</td><td>{a.rilavorazioni != null ? `${fmt(a.rilavorazioni)}%` : ''}</td><td className="act"><button type="button" className="hub-row-btn" onClick={() => onApri(p.id)}>Apri</button></td></tr>)}
              {!top.length && <tr><td colSpan={6} className="hub-empty">Ancora nessuna attività compilata.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="hub-hint">«Candidata»: attività a mano o in parte automatica con almeno 50 ore l’anno o il 20% di pratiche da rifare.</p>
      </Riquadro>
      <Riquadro titolo={`Segnalazioni (${alert.length})`}>
        <ul className="sa-alert">
          {alert.slice(0, 40).map((s, i) => <li key={i} className={s.gravita}><button type="button" className="sa-link" onClick={() => onApri(s.processo.id)}>{s.processo.nome}{s.attivita && `, ${s.attivita.nome}`}</button> {s.testo}</li>)}
          {!alert.length && <li>Nessuna segnalazione.</li>}
        </ul>
        {alert.length > 40 && <p className="hub-hint">Le altre {alert.length - 40} sono nel file Excel, foglio Segnalazioni.</p>}
      </Riquadro>
    </Pagina>
  );
}
