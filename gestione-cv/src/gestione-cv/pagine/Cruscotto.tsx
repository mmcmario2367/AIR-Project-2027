/* Quante persone, tra quelle visibili, hanno ogni competenza, lingua, esperienza o certificazione. */
import { useMemo, useState } from 'react';
import { conConvalidate, profiliVisibili, sezioniComplete, useArchivio } from '../archivio';
import { conta, inScadenza, livelliDi, type TaglioEsperienze, type Tema } from '../conteggi';
import { SceltaArea } from '../Aree';
import { inNodo, trovaPersona } from '../gerarchia';
import { chiave, conta as quante, numero } from '../testo';
import { SEZIONI } from '../tipi';
import { Testata, Vuoto } from '../ui';
import type { CvView } from '../viste';
import type { FiltroPersone } from './Persone';
import { SchedeCruscotto } from './Solleciti';

const TEMI: [Tema, string][] = [['tecniche', 'Competenze'], ['lingue', 'Lingue'], ['esperienze', 'Esperienze'], ['certificazioni', 'Certificazioni']];
const TAGLI: [TaglioEsperienze, string][] = [['ruolo', 'Per ruolo'], ['settore', 'Per settore'], ['anni', 'Per anni di lavoro']];
const PRIME = 12;

export function CruscottoPage({ chi, hr, tutti, onView, onPersone }: { chi: string; hr: boolean; tutti: boolean; onView: (v: CvView) => void; onPersone: (f: FiltroPersone) => void }) {
  const stato = useArchivio(), { persone, liste } = stato;
  const [tema, setTema] = useState<Tema>('tecniche'), [taglio, setTaglio] = useState<TaglioEsperienze>('ruolo'), [minimo, setMinimo] = useState('');
  const [area, setArea] = useState(''), [cerca, setCerca] = useState(''), [tutte, setTutte] = useState(false);
  const visibili = useMemo(() => profiliVisibili(chi), [stato, chi]);
  const dentro = useMemo(() => persone.filter(x => visibili.some(p => p.email === x.email)), [persone, visibili]);
  const profili = useMemo(() => {
    return area ? visibili.filter(p => inNodo(trovaPersona(persone, p.email), area)) : visibili;
  }, [visibili, area, persone]);
  // I conteggi usano solo certificazioni convalidate, come i CV estratti.
  const validi = useMemo(() => profili.map(conConvalidate), [profili]);
  const righe = conta(validi, liste, tema, { minimo, taglio }).filter(r => chiave(r.nome).includes(chiave(cerca)));
  const mostrate = tutte ? righe : righe.slice(0, PRIME), massimo = Math.max(1, ...righe.map(r => r.email.length));
  const completi = profili.filter(p => sezioniComplete(p) === SEZIONI.length).map(p => p.email), scadono = inScadenza(validi);
  const apri = (etichetta: string, email: string[]) => onPersone({ etichetta, email });
  const scegli = (t: Tema) => { setTema(t); setMinimo(''); setTutte(false); setCerca(''); };
  const livelli = livelliDi(tema, liste), nomeTema = TEMI.find(t => t[0] === tema)![1];
  const tessera = (n: number, testo: string, email?: string[]) => (
    <div className="cv-tessera"><div className="cv-cifra">{numero(n)}</div><div>{testo}</div>{email && n > 0 && <button type="button" className="cv-testo-link" onClick={() => apri(testo, email)}>Mostra chi<span className="hub-sr">: {testo}</span></button>}</div>
  );
  return <>
    <Testata sopra={tutti ? 'Tutta l’azienda' : 'Io e la mia area'} parola="Cruscotto" />
    {hr && <SchedeCruscotto vista="cruscotto" onView={onView} />}
    <div className="hub-tools">
      <SceltaArea className="hub-filter" aria-label="Area organizzativa" persone={dentro} valore={area} onScegli={setArea} vuoto="Tutte le aree visibili" />
      {livelli.length > 0 && <select className="hub-filter" aria-label="Livello minimo" value={minimo} onChange={e => setMinimo(e.target.value)}><option value="">Qualsiasi livello</option>{livelli.map(l => <option key={l} value={l}>Almeno {l}</option>)}</select>}
      <input className="hub-search" type="search" aria-label={`Cerca in ${nomeTema}`} placeholder="Cerca una voce…" value={cerca} onChange={e => setCerca(e.target.value)} />
    </div>
    <div className="cv-tessere">{tessera(profili.length, 'Persone considerate')}{tessera(completi.length, 'CV completi in ogni sezione', completi)}{tessera(scadono.length, 'Persone con certificazioni in scadenza entro 90 giorni', scadono)}</div>
    <section className="cv-card">
      <div className="cv-schede" role="group" aria-label="Che cosa contare">{TEMI.map(([t, n]) => <button key={t} type="button" aria-pressed={t === tema} onClick={() => scegli(t)}>{n}</button>)}</div>
      {tema === 'esperienze' && <div className="cv-schede piccole" role="group" aria-label="Come raggruppare">{TAGLI.map(([t, n]) => <button key={t} type="button" aria-pressed={t === taglio} onClick={() => { setTaglio(t); setTutte(false); }}>{n}</button>)}</div>}
      <p className="hub-hint">Numero di persone per voce{minimo && `, almeno ${minimo}`}. Scegli una riga per vedere chi sono.</p>
      {righe.length ? <ol className="cv-barre">{mostrate.map(r => (
        <li key={r.nome}><button type="button" disabled={!r.email.length} onClick={() => apri(`${r.nome}${minimo ? `, almeno ${minimo}` : ''}`, r.email)} title={`${r.nome}: ${quante(r.email.length, 'persona', 'persone')}`}>
          <span className="cv-barra-nome">{r.nome}</span><span className="cv-barra-pista"><span style={{ width: `${(r.email.length / massimo) * 100}%` }} /></span><span className="cv-barra-n">{numero(r.email.length)}<span className="hub-sr"> persone</span></span></button></li>
      ))}</ol> : <Vuoto>Nessuna voce da contare con questi filtri. Abbassa il livello minimo o scegli un’altra area.</Vuoto>}
      {righe.length > PRIME && <button type="button" className="hub-link" onClick={() => setTutte(!tutte)}>{tutte ? `Mostra le prime ${PRIME}` : `Mostra tutte le ${numero(righe.length)} voci`}</button>}
    </section>
  </>;
}
