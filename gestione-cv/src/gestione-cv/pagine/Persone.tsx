/* Consultazione ed estrazione dei CV che l'utente può vedere: la propria area per un responsabile, tutti per HR. */
import { useMemo, useState } from 'react';
import { conConvalidate, leggiProfilo, profiliVisibili, sezioniComplete, useArchivio } from '../archivio';
import { Tendina } from '../Tendina';
import { SceltaArea } from '../Aree';
import { ANNI, TIPI_FILTRO, livelliFiltro, passa, valoriFiltro, type Filtro, type TipoFiltro } from '../filtri';
import { trovaPersona } from '../gerarchia';
import { anonimizza, nomeAnonimo, type Stile } from '../modelli/anonimo';
import { creaRaccolta, scarica, type Formato } from '../modelli/modelli';
import { chiave, conta, giorno, perNome } from '../testo';
import { SEZIONI, type Liste, type Persona, type Profilo, type Voce } from '../tipi';
import { BarraFissa, Errore, RiquadroTabella, Testata, Vuoto, messaggio, useAvviso } from '../ui';
import { NotaConvalide } from './Convalide';
import { EstraiCv, useModelli } from './Estrazione';

/** Gruppo di persone scelto nel cruscotto. */
export interface FiltroPersone { etichetta: string; email: string[] }
const testoDi = (p: Profilo) => chiave([p.nome, p.ruolo, ...SEZIONI.flatMap(s => (p[s] as unknown as Voce[]).flatMap(v => [v.voce, v.azienda ?? '', v.settore ?? '']))].join(' '));
const ultimo = (p: Profilo) => Object.values(p.aggiornato).sort().pop();

export function PersonePage({ chi, tutti: azienda, filtro, onFiltro, aperto, onApri }: { chi: string; tutti: boolean; filtro: FiltroPersone | null; onFiltro: (f: FiltroPersone | null) => void; aperto: string | null; onApri: (email: string | null) => void }) {
  const stato = useArchivio(), { persone, liste } = stato, modelli = useModelli(), avvisa = useAvviso();
  const [cerca, setCerca] = useState(''), [filtri, setFiltri] = useState<Filtro[]>([]), [scelti, setScelti] = useState<Set<string>>(new Set());
  const [modello, setModello] = useState(''), [formato, setFormato] = useState<Formato>('docx'), [anonimo, setAnonimo] = useState<Stile | ''>(''), [occupato, setOccupato] = useState(false), [errore, setErrore] = useState('');
  const profili = useMemo(() => profiliVisibili(chi).filter(p => p.email !== chi || filtro?.email.includes(chi)).sort(perNome), [stato, chi, filtro]);
  const validi = useMemo(() => new Map(profili.map(p => [p.email, conConvalidate(p)])), [profili]);
  const testi = useMemo(() => new Map(profili.map(p => [p.email, testoDi(validi.get(p.email)!)])), [profili, validi]);
  const responsabili = persone.filter(r => (r.email === chi || profili.some(p => p.email === r.email)) && persone.some(p => p.responsabile === r.email));
  const parole = chiave(cerca).split(' ').filter(Boolean);
  const righe = profili.filter(p => (!filtro || filtro.email.includes(p.email)) && filtri.every(f => passa(f, validi.get(p.email)!, persone, liste)) && parole.every(w => testi.get(p.email)!.includes(w)));
  const attivi = righe.filter(p => scelti.has(p.email));

  if (aperto) {
    let p: Profilo;
    try { p = leggiProfilo(chi, aperto); } catch (e) { return <Errore>{messaggio(e)}</Errore>; }
    return <>
      <Testata sopra={p.ruolo || 'Ruolo non indicato'} prima="Il CV di" parola={p.nome}><button type="button" className="hub-chip" onClick={() => onApri(null)}>Torna all’elenco</button></Testata>
      <p className="hub-hint">Ultimo aggiornamento: {giorno(ultimo(p))} · {sezioniComplete(p)} di {SEZIONI.length} sezioni completate. Solo {p.nome} può modificare questi dati.</p>
      {sezioniComplete(p) ? <><NotaConvalide profilo={p} /><EstraiCv cv={conConvalidate(p)} /></> : <Vuoto>{p.nome} non ha ancora compilato il proprio CV.</Vuoto>}
    </>;
  }
  const m = modelli.find(x => x.id === modello) ?? modelli[0];
  const estrai = async () => {
    const pieni = attivi.filter(p => sezioniComplete(p)).map(conConvalidate), vuoti = attivi.length - pieni.length;
    setErrore('');
    if (!pieni.length) return setErrore('Le persone selezionate non hanno ancora compilato il CV.');
    setOccupato(true);
    try {
      scarica(await creaRaccolta(m, m.base ? formato : 'docx', anonimo ? pieni.map(p => anonimizza(p, nomeAnonimo(p.nome, anonimo))) : pieni, liste), `CV_${new Date().toISOString().slice(0, 10)}.zip`);
      avvisa(`${conta(pieni.length, 'CV raccolto', 'CV raccolti')} in un file .zip${vuoti ? `; ${vuoti} ${vuoti === 1 ? 'escluso perché vuoto' : 'esclusi perché vuoti'}` : ''}.`);
    } catch (e) { setErrore(messaggio(e)); }
    setOccupato(false);
  };
  const tutti = righe.length > 0 && attivi.length === righe.length;
  return <>
    <Testata sopra={azienda ? 'Tutta l’azienda' : 'La mia area'} prima="CV delle" parola="persone" />
    <div className="hub-tools">
      <input className="hub-search" type="search" aria-label="Cerca" placeholder="Cerca per nome, ruolo, competenza, lingua…" value={cerca} onChange={e => setCerca(e.target.value)} />
    </div>
    <Filtri filtri={filtri} onCambia={setFiltri} profili={[...validi.values()]} responsabili={responsabili} persone={persone.filter(x => testi.has(x.email))} liste={liste} />
    {filtro && <div className="hub-tools"><span className="cv-filtro">Dal cruscotto: {filtro.etichetta}</span><button type="button" className="cv-testo-link" onClick={() => onFiltro(null)}>Togli il filtro</button></div>}
    {attivi.length > 0 && <BarraFissa nome="Estrazione dei CV selezionati">
      <strong>{conta(attivi.length, 'persona selezionata', 'persone selezionate')}</strong>
      <select className="hub-filter" aria-label="Modello" value={m?.id} onChange={e => setModello(e.target.value)}>{modelli.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
      <select className="hub-filter" aria-label="Formato" value={m?.base ? formato : 'docx'} disabled={!m?.base} onChange={e => setFormato(e.target.value as Formato)}><option value="docx">Word</option><option value="pdf">PDF</option></select>
      <select className="hub-filter" aria-label="Nome nei CV" value={anonimo} onChange={e => setAnonimo(e.target.value as Stile | '')}><option value="">Con il nome</option><option value="iniziali">Anonimi: iniziali</option><option value="nome">Anonimi: nome e iniziale</option></select>
      <button type="button" className="hub-btn primary" disabled={occupato || !m} onClick={estrai}>{occupato ? 'Preparo i file…' : 'Estrai i CV'}</button>
    </BarraFissa>}
    {errore && <Errore>{errore}</Errore>}
    <RiquadroTabella>{righe.length ? <table className="hub-table">
      <thead><tr><th className="cv-usa"><input type="checkbox" aria-label="Seleziona tutti" checked={tutti} onChange={() => setScelti(tutti ? new Set() : new Set(righe.map(p => p.email)))} /></th><th>Persona</th><th>Ruolo</th><th>Area organizzativa</th><th>Responsabile</th><th>Sezioni</th><th>Aggiornato</th><th><span className="hub-sr">Azioni</span></th></tr></thead>
      <tbody>{righe.map(p => {
        const persona = trovaPersona(persone, p.email)!;
        return <tr key={p.email}><td className="cv-usa"><input type="checkbox" aria-label={`Seleziona ${p.nome}`} checked={scelti.has(p.email)} onChange={() => setScelti(s => { const n = new Set(s); if (!n.delete(p.email)) n.add(p.email); return n; })} /></td>
          <td className="client">{p.nome}</td><td>{p.ruolo || 'Non indicato'}</td><td title={persona.org.join(', ')}>{persona.org.at(-1)}</td><td>{trovaPersona(persone, persona.responsabile ?? '')?.nome ?? 'Nessuno'}</td><td className="cv-num">{sezioniComplete(p)} di {SEZIONI.length}</td><td className="date">{giorno(ultimo(p))}</td>
          <td className="act"><button type="button" className="hub-row-btn" onClick={() => onApri(p.email)}>Apri il CV<span className="hub-sr"> di {p.nome}</span></button></td></tr>;
      })}</tbody></table> : <Vuoto>Nessuna persona corrisponde alla ricerca. Prova con meno parole o togli i filtri.</Vuoto>}</RiquadroTabella>
    <p className="hub-hint" role="status">{conta(righe.length, 'persona', 'persone')} su {profili.length}.</p>
  </>;
}

let ultimoId = 0;
/** Condizioni che si sommano: resta chi le soddisfa tutte. La stessa si può ripetere, per esempio due competenze. */
function Filtri({ filtri, onCambia, profili, responsabili, persone, liste }: { filtri: Filtro[]; onCambia: (f: Filtro[]) => void; profili: Profilo[]; responsabili: Persona[]; persone: Persona[]; liste: Liste }) {
  const cambia = (id: number, parte: Partial<Filtro>) => onCambia(filtri.map(f => (f.id === id ? { ...f, ...parte } : f)));
  const campo = (f: Filtro, nome: string) => {
    if (f.tipo === 'area') return <SceltaArea aria-label={nome} persone={persone} valore={f.valore} onScegli={valore => cambia(f.id, { valore })} vuoto="Scegli…" />;
    if (f.tipo === 'responsabile') return <select aria-label={nome} value={f.valore} onChange={e => cambia(f.id, { valore: e.target.value })}><option value="">Scegli…</option>{responsabili.map(r => <option key={r.email} value={r.email}>{r.nome} e chi gli riporta</option>)}</select>;
    if (f.tipo === 'anni') return <select aria-label={nome} value={f.valore} onChange={e => cambia(f.id, { valore: e.target.value })}><option value="">Scegli…</option>{ANNI.map(a => <option key={a} value={a}>Almeno {a === '1' ? '1 anno' : `${a} anni`}</option>)}</select>;
    return <Tendina id={`cv-filtro-${f.id}`} valore={f.valore} voci={valoriFiltro(f.tipo, profili)} onScegli={valore => cambia(f.id, { valore })} />;
  };
  return (
    <section className="cv-card cv-filtri" aria-label="Filtri">
      <div className="cv-card-capo"><strong>Filtri</strong>
        <select className="cv-filtri-piu" aria-label="Aggiungi un filtro" value="" onChange={e => onCambia([...filtri, { id: ++ultimoId, tipo: e.target.value as TipoFiltro, valore: '', minimo: '' }])}><option value="">Aggiungi un filtro…</option>{TIPI_FILTRO.map(([t, n]) => <option key={t} value={t}>{n}</option>)}</select>
        {filtri.length > 0 && <button type="button" className="cv-testo-link" onClick={() => onCambia([])}>Togli tutti</button>}</div>
      {filtri.map(f => {
        const nome = TIPI_FILTRO.find(t => t[0] === f.tipo)![1], livelli = livelliFiltro(f.tipo, liste);
        return <div key={f.id} className="cv-filtri-riga"><strong>{nome}</strong>{campo(f, nome)}
          {livelli.length ? <select aria-label={`Livello minimo, ${nome}`} value={f.minimo} onChange={e => cambia(f.id, { minimo: e.target.value })}><option value="">Qualsiasi livello</option>{livelli.map(l => <option key={l} value={l}>Almeno {l}</option>)}</select> : <span />}
          <button type="button" className="hub-row-btn ghost" onClick={() => onCambia(filtri.filter(x => x.id !== f.id))}>Togli<span className="hub-sr"> il filtro {nome}</span></button></div>;
      })}
      <p className="hub-hint">{filtri.length ? 'Restano le persone che soddisfano tutte le condizioni.' : 'Puoi sommare più condizioni: per esempio una competenza, un livello di lingua e un’area.'}</p>
    </section>
  );
}
