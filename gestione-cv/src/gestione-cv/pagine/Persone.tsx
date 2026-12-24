/* Consultazione ed estrazione dei CV che l'utente può vedere: la propria area per un responsabile, tutti per HR. */
import { useMemo, useState } from 'react';
import { leggiProfilo, profiliVisibili, sezioniComplete, useArchivio } from '../archivio';
import { trovaPersona, visibiliA } from '../gerarchia';
import { anonimizza } from '../modelli/anonimo';
import { creaRaccolta, scarica, type Formato } from '../modelli/modelli';
import { chiave, conta, giorno, perNome } from '../testo';
import { SEZIONI, type Profilo, type Voce } from '../tipi';
import { Errore, Testata, Vuoto, messaggio, useAvviso } from '../ui';
import { EstraiCv, useModelli } from './Estrazione';

/** Gruppo di persone scelto nel cruscotto. */
export interface FiltroPersone { etichetta: string; email: string[] }
const testoDi = (p: Profilo) => chiave([p.nome, p.ruolo, ...SEZIONI.flatMap(s => (p[s] as unknown as Voce[]).flatMap(v => [v.voce, v.azienda ?? '', v.settore ?? '']))].join(' '));
const ultimo = (p: Profilo) => Object.values(p.aggiornato).sort().pop();

export function PersonePage({ chi, hr, filtro, onFiltro, aperto, onApri }: { chi: string; hr: boolean; filtro: FiltroPersone | null; onFiltro: (f: FiltroPersone | null) => void; aperto: string | null; onApri: (email: string | null) => void }) {
  const stato = useArchivio(), { persone, liste } = stato, modelli = useModelli(), avvisa = useAvviso();
  const [cerca, setCerca] = useState(''), [resp, setResp] = useState(''), [scelti, setScelti] = useState<Set<string>>(new Set());
  const [modello, setModello] = useState(''), [formato, setFormato] = useState<Formato>('docx'), [anonimo, setAnonimo] = useState(false), [occupato, setOccupato] = useState(false), [errore, setErrore] = useState('');
  const profili = useMemo(() => profiliVisibili(chi).filter(p => p.email !== chi || filtro?.email.includes(chi)).sort(perNome), [stato, chi, filtro]);
  const testi = useMemo(() => new Map(profili.map(p => [p.email, testoDi(p)])), [profili]);
  const responsabili = persone.filter(r => (r.email === chi || profili.some(p => p.email === r.email)) && persone.some(p => p.responsabile === r.email));
  const parole = chiave(cerca).split(' ').filter(Boolean);
  const area = resp && new Set(visibiliA(persone.map(p => ({ ...p, hr: false })), resp).map(p => p.email));
  const righe = profili.filter(p => (!filtro || filtro.email.includes(p.email)) && (!area || area.has(p.email)) && parole.every(w => testi.get(p.email)!.includes(w)));
  const attivi = righe.filter(p => scelti.has(p.email));

  if (aperto) {
    let p: Profilo;
    try { p = leggiProfilo(chi, aperto); } catch (e) { return <Errore>{messaggio(e)}</Errore>; }
    return <>
      <Testata sopra={p.ruolo || 'Ruolo non indicato'} prima="Il CV di" parola={p.nome}><button type="button" className="hub-chip" onClick={() => onApri(null)}>Torna all’elenco</button></Testata>
      <p className="hub-hint">Ultimo aggiornamento: {giorno(ultimo(p))} · {sezioniComplete(p)} di {SEZIONI.length} sezioni completate. Solo {p.nome} può modificare questi dati.</p>
      {sezioniComplete(p) ? <EstraiCv cv={p} /> : <Vuoto>{p.nome} non ha ancora compilato il proprio CV.</Vuoto>}
    </>;
  }
  const m = modelli.find(x => x.id === modello) ?? modelli[0];
  const estrai = async () => {
    const pieni = attivi.filter(p => sezioniComplete(p)), vuoti = attivi.length - pieni.length;
    setErrore('');
    if (!pieni.length) return setErrore('Le persone selezionate non hanno ancora compilato il CV.');
    setOccupato(true);
    try {
      scarica(await creaRaccolta(m, m.base ? formato : 'docx', anonimo ? pieni.map(p => anonimizza(p)) : pieni, liste), `CV_${new Date().toISOString().slice(0, 10)}.zip`);
      avvisa(`${conta(pieni.length, 'CV raccolto', 'CV raccolti')} in un file .zip${vuoti ? `; ${vuoti} ${vuoti === 1 ? 'escluso perché vuoto' : 'esclusi perché vuoti'}` : ''}.`);
    } catch (e) { setErrore(messaggio(e)); }
    setOccupato(false);
  };
  const tutti = righe.length > 0 && attivi.length === righe.length;
  return <>
    <Testata sopra={hr ? 'Tutta l’azienda' : 'La mia area'} prima="CV delle" parola="persone" />
    <div className="hub-tools">
      <input className="hub-search" type="search" aria-label="Cerca" placeholder="Cerca per nome, ruolo, competenza, lingua…" value={cerca} onChange={e => setCerca(e.target.value)} />
      <select className="hub-filter" aria-label="Area" value={resp} onChange={e => setResp(e.target.value)}><option value="">Tutte le aree</option>{responsabili.map(r => <option key={r.email} value={r.email}>Area di {r.nome}</option>)}</select>
    </div>
    {filtro && <div className="hub-tools"><span className="cv-filtro">Dal cruscotto: {filtro.etichetta}</span><button type="button" className="cv-testo-link" onClick={() => onFiltro(null)}>Togli il filtro</button></div>}
    {attivi.length > 0 && <div className="cv-barra" role="group" aria-label="Estrazione dei CV selezionati">
      <strong>{conta(attivi.length, 'persona selezionata', 'persone selezionate')}</strong>
      <select className="hub-filter" aria-label="Modello" value={m?.id} onChange={e => setModello(e.target.value)}>{modelli.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
      <select className="hub-filter" aria-label="Formato" value={m?.base ? formato : 'docx'} disabled={!m?.base} onChange={e => setFormato(e.target.value as Formato)}><option value="docx">Word</option><option value="pdf">PDF</option></select>
      <label className="cv-spunta" title="Nome e iniziale del cognome, senza email"><input type="checkbox" checked={anonimo} onChange={e => setAnonimo(e.target.checked)} /> Anonimizza</label>
      <button type="button" className="hub-btn primary" disabled={occupato || !m} onClick={estrai}>{occupato ? 'Preparo i file…' : 'Estrai i CV'}</button>
    </div>}
    {errore && <Errore>{errore}</Errore>}
    <div className="hub-table-card">{righe.length ? <table className="hub-table">
      <thead><tr><th className="cv-usa"><input type="checkbox" aria-label="Seleziona tutti" checked={tutti} onChange={() => setScelti(tutti ? new Set() : new Set(righe.map(p => p.email)))} /></th><th>Persona</th><th>Ruolo</th><th>Responsabile</th><th>Sezioni</th><th>Aggiornato</th><th><span className="hub-sr">Azioni</span></th></tr></thead>
      <tbody>{righe.map(p => {
        const persona = trovaPersona(persone, p.email)!;
        return <tr key={p.email}><td className="cv-usa"><input type="checkbox" aria-label={`Seleziona ${p.nome}`} checked={scelti.has(p.email)} onChange={() => setScelti(s => { const n = new Set(s); if (!n.delete(p.email)) n.add(p.email); return n; })} /></td>
          <td className="client">{p.nome}</td><td>{p.ruolo || 'Non indicato'}</td><td>{trovaPersona(persone, persona.responsabile ?? '')?.nome ?? 'Nessuno'}</td><td className="cv-num">{sezioniComplete(p)} di {SEZIONI.length}</td><td className="date">{giorno(ultimo(p))}</td>
          <td className="act"><button type="button" className="hub-row-btn" onClick={() => onApri(p.email)}>Apri il CV<span className="hub-sr"> di {p.nome}</span></button></td></tr>;
      })}</tbody></table> : <Vuoto>Nessuna persona corrisponde alla ricerca. Prova con meno parole o togli i filtri.</Vuoto>}</div>
    <p className="hub-hint" role="status">{conta(righe.length, 'persona', 'persone')} su {profili.length}.</p>
  </>;
}
