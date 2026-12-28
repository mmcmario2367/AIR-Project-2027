/* Use case dei consulenti: attività coinvolte, ore di base e ore liberate stimate. */
import { useState } from 'react';
import { candidata, fmt, fte, oreAnnue } from './calcoli';
import { chiediSintesi, eliminaUseCase, salvaUseCase, type Sintesi } from './api';
import type { Dati, UseCase as UC } from './tipi';
import { Campo, Errore, Nota, Pagina, Riquadro, Testata, messaggio } from './ui';

const LEVE = ['orchestrazione', 'automazione dei dati', 'AI generativa', 'analisi dei dati', 'organizzazione'];
const vuoto = (area: string): Partial<UC> => ({ nome: '', area, leva: LEVE[0], descrizione: '', riduzione: 30, attivita: [], note: '' });

export function UseCase({ dati, onCambio, onTolto }: { dati: Dati; onCambio: (u: UC) => void; onTolto: (id: string) => void }) {
  const [sel, setSel] = useState<Partial<UC> | null>(null);
  const tutte = dati.processi.flatMap(p => p.attivita.map(a => ({ p, a })));
  const base = (u: Partial<UC>) => tutte.filter(x => u.attivita?.includes(x.a.id)).reduce((s, x) => s + (oreAnnue(x.a) ?? 0), 0);
  const nomeArea = (id?: string) => dati.aree.find(a => a.id === id)?.nome ?? '';
  const elenco = dati.usecase ?? [];
  if (sel) return <Scheda dati={dati} uc={sel} base={base} onChiudi={() => setSel(null)} onCambio={u => { onCambio(u); setSel(null); }} onTolto={id => { onTolto(id); setSel(null); }} />;
  return (
    <Pagina>
      <Testata sopra="Consulenti AIR" titolo="Use case"><button type="button" className="hub-btn primary" onClick={() => setSel(vuoto(dati.aree[0]?.id ?? ''))}>Nuovo use case</button></Testata>
      <Nota>Raccogli le attività che un use case cambierebbe: le ore di base si sommano dalle schede compilate, la riduzione è una tua stima.</Nota>
      <div className="hub-table-card">
        <table className="hub-table">
          <thead><tr><th>Use case</th><th>Area</th><th>Leva</th><th>Attività</th><th>Ore di base</th><th>Riduzione</th><th>Ore liberate</th><th>FTE</th><th /></tr></thead>
          <tbody>
            {elenco.map(u => { const b = base(u); return (
              <tr key={u.id}><td className="client">{u.nome}</td><td>{nomeArea(u.area)}</td><td>{u.leva}</td><td>{u.attivita.length}</td><td>{fmt(b)}</td><td>{u.riduzione}%</td><td>{fmt(b * u.riduzione / 100)}</td><td>{fte(b * u.riduzione / 100)}</td>
                <td className="act"><button type="button" className="hub-row-btn" onClick={() => setSel(u)}>Apri</button></td></tr>
            ); })}
            {!elenco.length && <tr><td colSpan={9} className="hub-empty">Nessun use case. Crealo qui o dalla sintesi con Claude.</td></tr>}
          </tbody>
        </table>
      </div>
    </Pagina>
  );
}

function Scheda({ dati, uc, base, onChiudi, onCambio, onTolto }: { dati: Dati; uc: Partial<UC>; base: (u: Partial<UC>) => number; onChiudi: () => void; onCambio: (u: UC) => void; onTolto: (id: string) => void }) {
  const [u, setU] = useState(uc), [errore, setErrore] = useState(''), [soloCandidate, setSoloCandidate] = useState(true);
  const processi = dati.processi.filter(p => p.area === u.area && p.attivita.length);
  const b = base(u);
  const cambia = (x: Partial<UC>) => setU({ ...u, ...x });
  const salva = async () => { try { onCambio(await salvaUseCase(u)); } catch (e) { setErrore(messaggio(e)); } };
  return (
    <Pagina>
      <button type="button" className="hub-link" onClick={onChiudi}>Torna agli use case</button>
      <Testata sopra="Use case" titolo={u.nome || 'Nuovo use case'} />
      <Riquadro>
        <div className="sa-griglia">
          <Campo etichetta="Nome">{id => <input id={id} value={u.nome} onChange={e => cambia({ nome: e.target.value })} />}</Campo>
          <Campo etichetta="Area">{id => <select id={id} value={u.area} onChange={e => cambia({ area: e.target.value, attivita: [] })}>{dati.aree.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>}</Campo>
          <Campo etichetta="Leva principale">{id => <select id={id} value={u.leva} onChange={e => cambia({ leva: e.target.value })}>{LEVE.map(l => <option key={l}>{l}</option>)}</select>}</Campo>
          <Campo etichetta="Riduzione stimata del tempo, %" aiuto="Quota delle ore di base che l’use case toglierebbe.">{id => <input id={id} type="number" min="0" max="100" value={u.riduzione} onChange={e => cambia({ riduzione: Number(e.target.value) })} />}</Campo>
          <Campo etichetta="Descrizione" largo>{id => <textarea id={id} rows={3} value={u.descrizione} onChange={e => cambia({ descrizione: e.target.value })} />}</Campo>
          <Campo etichetta="Note e ipotesi" largo>{id => <textarea id={id} rows={2} value={u.note} onChange={e => cambia({ note: e.target.value })} />}</Campo>
        </div>
        <p className="sa-calcolo">Ore di base {fmt(b)} l’anno; con il {u.riduzione}% di riduzione si liberano {fmt(b * (u.riduzione ?? 0) / 100)} ore, {fte(b * (u.riduzione ?? 0) / 100)} FTE.</p>
      </Riquadro>
      <Riquadro titolo="Attività coinvolte" azioni={<label className="hub-count"><input type="checkbox" checked={soloCandidate} onChange={e => setSoloCandidate(e.target.checked)} /> solo le candidate</label>}>
        {processi.map(p => {
          const att = p.attivita.filter(a => !soloCandidate || candidata(a) || u.attivita?.includes(a.id));
          return att.length ? (
            <fieldset key={p.id} className="sa-scelte"><legend>{p.nome}</legend>
              {att.map(a => <label key={a.id}><input type="checkbox" checked={!!u.attivita?.includes(a.id)} onChange={e => cambia({ attivita: e.target.checked ? [...(u.attivita ?? []), a.id] : (u.attivita ?? []).filter(x => x !== a.id) })} /> {a.nome} <small>{fmt(oreAnnue(a) ?? 0)} ore, {a.automazione || 'automazione non indicata'}</small></label>)}
            </fieldset>
          ) : null;
        })}
        {!processi.length && <Nota>Nell’area non ci sono ancora attività compilate.</Nota>}
      </Riquadro>
      <Errore>{errore}</Errore>
      <div className="sa-azioni">
        {u.id && <button type="button" className="hub-row-btn ghost" onClick={async () => { if (confirm('Eliminare questo use case?')) { try { await eliminaUseCase(u.id!); onTolto(u.id!); } catch (e) { setErrore(messaggio(e)); } } }}>Elimina</button>}
        <button type="button" className="hub-btn primary" disabled={!u.nome?.trim()} onClick={salva}>Salva</button>
      </div>
    </Pagina>
  );
}

export function SintesiAi({ dati, onUseCase }: { dati: Dati; onUseCase: (u: UC) => void }) {
  const [area, setArea] = useState(dati.aree[0]?.id ?? ''), [esito, setEsito] = useState<Sintesi | null>(null), [occupato, setOccupato] = useState(false), [errore, setErrore] = useState(''), [creati, setCreati] = useState<string[]>([]);
  const n = dati.processi.filter(p => p.area === area && p.attivita.length).length;
  const chiedi = async () => { setOccupato(true); setErrore(''); setEsito(null); setCreati([]); try { setEsito(await chiediSintesi(area)); } catch (e) { setErrore(messaggio(e)); } setOccupato(false); };
  const crea = async (s: Sintesi['usecase'][number]) => {
    const att = dati.processi.filter(p => p.area === area).flatMap(p => p.attivita).filter(a => s.attivita.some(x => x.trim().toLowerCase() === a.nome.trim().toLowerCase())).map(a => a.id);
    try { onUseCase(await salvaUseCase({ nome: s.nome, area, leva: s.leva, descrizione: s.perche, riduzione: 30, attivita: att, note: 'Proposto da Claude: riduzione da stimare.' })); setCreati([...creati, s.nome]); }
    catch (e) { setErrore(messaggio(e)); }
  };
  if (!dati.ai.ai) return <Pagina><Testata sopra="Consulenti AIR" titolo="Sintesi con Claude" /><Nota>Il collegamento a Claude non è configurato{dati.ai.cloud ? ': va impostata la variabile ANTHROPIC_API_KEY su Render.' : ': inserisci la chiave in Impostazioni.'}</Nota></Pagina>;
  return (
    <Pagina>
      <Testata sopra="Consulenti AIR" titolo="Sintesi con Claude">
        <select className="hub-filter" value={area} onChange={e => { setArea(e.target.value); setEsito(null); }} aria-label="Area">{dati.aree.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>
        <button type="button" className="hub-btn primary" disabled={occupato || !n} onClick={chiedi}>{occupato ? 'Claude sta analizzando…' : 'Analizza l’area'}</button>
      </Testata>
      <Nota>Claude riceve processi, attività, tempi, volumi, problemi e diario dell’area, senza nomi né email delle persone. Propone il so what, gli hotspot, gli use case e le domande da fare ai compilatori: è una base da verificare.</Nota>
      {!n && <Nota>Nell’area non ci sono ancora attività compilate.</Nota>}
      <Errore>{errore}</Errore>
      {esito && <>
        <Riquadro titolo="So what"><p className="hub-hint">{esito.sintesi}</p></Riquadro>
        <Riquadro titolo="Hotspot"><ul className="sa-elenco">{esito.hotspot.map((h, i) => <li key={i}><strong>{h.attivita}</strong>: {h.motivo}</li>)}</ul></Riquadro>
        <Riquadro titolo="Use case proposti">
          <ul className="sa-elenco">{esito.usecase.map((s, i) => <li key={i}><strong>{s.nome}</strong> ({s.leva}): {s.perche} <small>Attività: {s.attivita.join('; ')}</small>
            {creati.includes(s.nome) ? <span className="hub-tag">creato</span> : <button type="button" className="hub-row-btn ghost" onClick={() => crea(s)}>Crea l’use case</button>}</li>)}</ul>
        </Riquadro>
        <Riquadro titolo="Dati da verificare"><ul className="sa-elenco">{esito.incoerenze.map((t, i) => <li key={i}>{t}</li>)}{!esito.incoerenze.length && <li>Nessuna.</li>}</ul></Riquadro>
        <Riquadro titolo="Domande per i compilatori"><ul className="sa-elenco">{esito.domande.map((t, i) => <li key={i}>{t}</li>)}</ul></Riquadro>
      </>}
    </Pagina>
  );
}
