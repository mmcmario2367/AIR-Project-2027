/* Per HR: chi non aggiorna il CV da tempo o non l'ha mai compilato, e la bozza di un sollecito unico. */
import { useMemo, useState } from 'react';
import { profiliVisibili, sezioniComplete, useArchivio } from '../archivio';
import { SceltaArea } from '../Aree';
import { inNodo, trovaPersona } from '../gerarchia';
import { scarica } from '../modelli/modelli';
import { SOGLIE, bozzaSollecito, collegamentoPosta, daSollecitare, fermoDa, fileEml, ultimoAggiornamento } from '../solleciti';
import { chiave, conta, giorno, numero } from '../testo';
import { SEZIONI, type Profilo } from '../tipi';
import { Finestra, Riga, Testata, Vuoto, useAvviso } from '../ui';
import type { CvView } from '../viste';

export const SchedeCruscotto = ({ vista, onView }: { vista: CvView; onView: (v: CvView) => void }) => (
  <div className="cv-schede" role="group" aria-label="Parti del cruscotto">{([['cruscotto', 'Conteggi'], ['solleciti', 'CV da aggiornare']] as [CvView, string][]).map(([v, n]) => <button key={v} type="button" aria-pressed={v === vista} onClick={() => onView(v)}>{n}</button>)}</div>
);
const PAGINA = 50;

export function SollecitiPage({ chi, onView }: { chi: string; onView: (v: CvView) => void }) {
  const stato = useArchivio(), { persone } = stato;
  const [soglia, setSoglia] = useState(SOGLIE[0]), [quali, setQuali] = useState<'' | 'fermi' | 'mai'>(''), [area, setArea] = useState(''), [cerca, setCerca] = useState('');
  const [scelti, setScelti] = useState<Set<string>>(new Set()), [mostrate, setMostrate] = useState(PAGINA), [sollecito, setSollecito] = useState(false);
  const tutti = useMemo(() => profiliVisibili(chi), [stato, chi]);
  // Prima chi non ha mai compilato, poi dal CV fermo da più tempo.
  const elenco = useMemo(() => tutti.filter(p => daSollecitare(p, soglia)).sort((a, b) => (fermoDa(b) ?? Infinity) - (fermoDa(a) ?? Infinity) || a.nome.localeCompare(b.nome, 'it')), [tutti, soglia]);
  const mai = elenco.filter(p => fermoDa(p) === null).length;
  const righe = elenco.filter(p => (!quali || (fermoDa(p) === null) === (quali === 'mai')) && (!area || inNodo(trovaPersona(persone, p.email), area)) && chiave(`${p.nome} ${p.ruolo}`).includes(chiave(cerca)));
  // Cambiando filtro la raccolta resta; esce solo chi non rientra più nella soglia.
  const raccolti = elenco.filter(p => scelti.has(p.email)), tutte = righe.length > 0 && righe.every(p => scelti.has(p.email));
  const segna = (email: string[], si: boolean) => setScelti(s => { const n = new Set(s); email.forEach(e => (si ? n.add(e) : n.delete(e))); return n; });
  return <>
    <Testata sopra="Tutta l’azienda" prima="CV da" parola="aggiornare" />
    <SchedeCruscotto vista="solleciti" onView={onView} />
    <div className="cv-tessere">{([[elenco.length, `Persone da sollecitare su ${numero(tutti.length)}`], [elenco.length - mai, `CV fermi da più di ${soglia} giorni`], [mai, 'CV mai compilati']] as [number, string][]).map(([n, t]) => <div key={t} className="cv-tessera"><div className="cv-cifra">{numero(n)}</div><div>{t}</div></div>)}</div>
    <div className="hub-tools">
      <select className="hub-filter" aria-label="Fermi da" value={soglia} onChange={e => setSoglia(Number(e.target.value))}>{SOGLIE.map(s => <option key={s} value={s}>Oltre {s} giorni</option>)}</select>
      <select className="hub-filter" aria-label="Quali CV" value={quali} onChange={e => setQuali(e.target.value as typeof quali)}><option value="">Fermi e mai compilati</option><option value="fermi">Solo fermi</option><option value="mai">Solo mai compilati</option></select>
      <SceltaArea className="hub-filter" aria-label="Area organizzativa" persone={persone} valore={area} onScegli={setArea} vuoto="Tutte le aree" />
      <input className="hub-search" type="search" aria-label="Cerca" placeholder="Cerca per nome o ruolo…" value={cerca} onChange={e => setCerca(e.target.value)} />
    </div>
    {raccolti.length > 0 && <div className="cv-barra" role="group" aria-label="Sollecito">
      <strong>{conta(raccolti.length, 'persona raccolta', 'persone raccolte')} per il sollecito</strong>
      <button type="button" className="cv-testo-link" onClick={() => setScelti(new Set())}>Svuota la raccolta</button>
      <button type="button" className="hub-btn primary" onClick={() => setSollecito(true)}>Prepara il sollecito</button>
    </div>}
    <div className="hub-table-card">{righe.length ? <table className="hub-table">
      <thead><tr><th className="cv-usa"><input type="checkbox" aria-label={`Seleziona tutte le ${righe.length} persone in elenco`} checked={tutte} onChange={() => segna(righe.map(p => p.email), !tutte)} /></th><th>Persona</th><th>Ruolo</th><th>Responsabile</th><th>Sezioni</th><th>Ultimo aggiornamento</th><th>Fermo da</th></tr></thead>
      <tbody>{righe.slice(0, mostrate).map(p => {
        const g = fermoDa(p);
        return <tr key={p.email}><td className="cv-usa"><input type="checkbox" aria-label={`Seleziona ${p.nome}`} checked={scelti.has(p.email)} onChange={e => segna([p.email], e.target.checked)} /></td>
          <td className="client">{p.nome}</td><td>{p.ruolo || 'Non indicato'}</td><td>{trovaPersona(persone, trovaPersona(persone, p.email)?.responsabile ?? '')?.nome ?? 'Nessuno'}</td>
          <td className="cv-num">{sezioniComplete(p)} di {SEZIONI.length}</td><td className="date">{giorno(ultimoAggiornamento(p))}</td><td className="cv-num">{g === null ? 'Mai compilato' : conta(g, 'giorno', 'giorni')}</td></tr>;
      })}</tbody></table> : <Vuoto>{elenco.length ? 'Nessuna persona corrisponde a questi filtri.' : 'Tutti i CV sono aggiornati: non c’è nessuno da sollecitare.'}</Vuoto>}</div>
    {righe.length > mostrate && <button type="button" className="hub-link" onClick={() => setMostrate(mostrate + PAGINA)}>Mostra altre {Math.min(PAGINA, righe.length - mostrate)} persone su {numero(righe.length)}</button>}
    {sollecito && <FinestraSollecito chi={chi} soglia={soglia} profili={raccolti} onChiudi={() => setSollecito(false)} />}
  </>;
}

function FinestraSollecito({ chi, soglia, profili, onChiudi }: { chi: string; soglia: number; profili: Profilo[]; onChiudi: () => void }) {
  const avvisa = useAvviso(), iniziale = useMemo(() => bozzaSollecito(profili, soglia, /^https:/.test(location.protocol) ? location.origin + location.pathname : ''), []);
  const [b, setB] = useState(iniziale), indirizzi = profili.map(p => p.email), vuota = !b.oggetto.trim() || !b.testo.trim(), posta = collegamentoPosta(b, chi, indirizzi);
  const copia = (testo: string, fatto: string) => { navigator.clipboard?.writeText(testo).then(() => avvisa(fatto), () => avvisa('Il browser non permette la copia: usa «Scarica la bozza».')); };
  return (
    <Finestra titolo="Sollecito di aggiornamento" modificata={b !== iniziale} onChiudi={onChiudi} piede={chiudi => <>
      <button type="button" className="hub-chip" onClick={chiudi}>Annulla</button>
      <button type="button" className="hub-chip" disabled={vuota} onClick={() => copia(`${b.oggetto}\n\n${b.testo}`, 'Testo copiato.')}>Copia il testo</button>
      {posta && !vuota && <a className="hub-chip cv-chip-link" href={posta}>Apri nella posta</a>}
      <button type="button" className="hub-btn primary" disabled={vuota} onClick={() => { scarica(new Blob([fileEml(b, chi, indirizzi)], { type: 'message/rfc822' }), `Sollecito_CV_${new Date().toISOString().slice(0, 10)}.eml`); avvisa(`Bozza pronta per ${conta(profili.length, 'persona', 'persone')}. Non è stata inviata.`); }}>Scarica la bozza</button>
    </>}>
      <div className="cv-modulo">
        <div className="cv-field larga"><div className="cv-etichetta">Destinatari in copia nascosta</div>
          <details className="cv-destinatari"><summary>{conta(profili.length, 'persona', 'persone')}</summary><ul>{profili.map(p => <li key={p.email}>{p.nome}, {p.email}</li>)}</ul></details>
          <div className="cv-aiuto">Ognuno riceve la stessa mail e non vede gli altri. <button type="button" className="cv-testo-link" onClick={() => copia(indirizzi.join('; '), 'Indirizzi copiati: incollali in Ccn.')}>Copia gli indirizzi</button></div></div>
        <Riga etichetta="Oggetto" obbligatorio larga>{id => <input id={id} value={b.oggetto} onChange={e => setB({ ...b, oggetto: e.target.value })} />}</Riga>
        <Riga etichetta="Testo" obbligatorio larga>{id => <textarea id={id} rows={14} value={b.testo} onChange={e => setB({ ...b, testo: e.target.value })} />}</Riga>
        <p className="hub-hint larga">L’applicazione non invia nulla: apri la bozza nel programma di posta, rileggila e spediscila da lì.</p>
      </div>
    </Finestra>
  );
}
