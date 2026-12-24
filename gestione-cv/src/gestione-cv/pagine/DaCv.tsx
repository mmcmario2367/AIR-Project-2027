/* Lettura di un CV esistente: per aggiornare il proprio profilo oppure per riportarlo in un modello dell'applicazione. */
import { useMemo, useState } from 'react';
import { leggiProfilo, leggiStato, modificaProfilo, useArchivio, voceInLista } from '../archivio';
import { ETICHETTA_LISTA, SEZIONE, completa, controlla, dettaglio, nuovaVoce, stessaVoce } from '../campi';
import { FormProposta, FormVoce } from '../FormVoce';
import { FORMATI, leggiFile } from '../lettura/leggiFile';
import { richiestaCopilot, rispostaDaTesto } from '../lettura/copilot';
import { daAi, richiestaAi } from '../lettura/leggiConAi';
import { ConCopilot } from './ConCopilot';
import { estrai, type Estratto, type Trovata } from '../lettura/estrai';
import { conta } from '../testo';
import { SEZIONI, vociVuote, type DocumentoCv, type NomeLista, type Profilo, type Sezione, type Voce } from '../tipi';
import { Errore, Riga, Testata, ZonaFile, messaggio, useAvviso } from '../ui';
import type { CvHost } from '../CvPage';
import type { CvView } from '../viste';
import { EstraiCv } from './Estrazione';

type Modo = 'carica' | 'converti';
type Lettore = 'claude' | 'copilot' | 'regole';
interface Proposta extends Trovata { scelta: boolean }
export interface Lavoro { file: string; estratto: Estratto; voci: Proposta[]; nome: string; ruolo: string; sintesi: string; usaSintesi: boolean; lettore: Lettore }

/** Lavori aperti: restano in memoria se si cambia pagina e spariscono chiudendo il portale. */
const LAVORI = new Map<string, Lavoro>();
export const lavoriAperti = () => LAVORI.size;

type Esito = { tipo: 'nuova' | 'uguale' | 'diversa' | 'incompleta' | 'fuori'; testo: string; gia?: Voce };
/** Confronta una voce trovata con le liste e con il profilo. */
export function valuta(t: Trovata, profilo: Profilo): Esito {
  const errori = controlla(t.sezione, t.voce, leggiStato().liste);
  if (errori.voce) return { tipo: 'fuori', testo: 'Fuori lista' };
  const mancano = SEZIONE[t.sezione].campi.filter(c => errori[c.k]).map(c => c.etichetta.toLowerCase());
  if (mancano.length) return { tipo: 'incompleta', testo: `Da completare: ${mancano.join(', ')}` };
  const gia = (profilo[t.sezione] as unknown as Voce[]).find(v => stessaVoce(t.sezione, v, t.voce));
  if (!gia) return { tipo: 'nuova', testo: 'Nuova' };
  const cambi = SEZIONE[t.sezione].campi.filter(c => c.k !== 'voce' && t.voce[c.k] && t.voce[c.k] !== gia[c.k]);
  return cambi.length ? { tipo: 'diversa', testo: `Già presente, cambia: ${cambi.map(c => c.etichetta.toLowerCase()).join(', ')}`, gia } : { tipo: 'uguale', testo: 'Già presente', gia };
}

/** Le voci scelte diventano parte del profilo; quelle già presenti si completano senza perdere ciò che c'era. */
export function applica(chi: string, voci: Trovata[], sintesi?: string) {
  const toccate = [...new Set<Sezione | 'dati'>([...voci.map(v => v.sezione), ...(sintesi ? ['dati' as const] : [])])];
  modificaProfilo(chi, chi, toccate, p => {
    const nuovo: Record<string, Voce[]> = {};
    for (const t of voci) {
      const attuali = (nuovo[t.sezione] ??= [...(p[t.sezione] as unknown as Voce[])]);
      const i = attuali.findIndex(v => stessaVoce(t.sezione, v, t.voce));
      const { id: _, ...campi } = completa(t.sezione, t.voce, leggiStato().liste);
      if (i < 0) attuali.push({ ...campi, id: t.voce.id } as Voce);
      else attuali[i] = { ...attuali[i], ...Object.fromEntries(Object.entries(campi).filter(([, x]) => x)), ...(campi.scadenza && { perpetua: '' }) };
    }
    return { ...(nuovo as Partial<Profilo>), ...(sintesi && { sintesi }) };
  });
}

export function DaCvPage({ chi, hr, modo, onView, chiediAi }: { chi: string; hr: boolean; modo: Modo; onView: (v: CvView) => void; chiediAi?: CvHost['chiediAi'] }) {
  const { liste } = useArchivio(), avvisa = useAvviso(), chiave = `${modo}|${chi}`;
  const [lavoro, setLavoroGrezzo] = useState<Lavoro | null>(() => LAVORI.get(chiave) ?? null);
  const [leggo, setLeggo] = useState(''), [errore, setErrore] = useState(''), [passo, setPasso] = useState<'voci' | 'modello'>('voci'), [scelta, setScelta] = useState<Lettore>('claude'), [passaggio, setPassaggio] = useState<{ file: string; righe: string[] } | null>(null);
  const lettore: Lettore = scelta === 'claude' && !chiediAi ? 'regole' : scelta;
  const setLavoro = (l: Lavoro | null) => { if (l) LAVORI.set(chiave, l); else LAVORI.delete(chiave); setLavoroGrezzo(l); };
  const profilo = leggiProfilo(chi, chi), converti = modo === 'converti';

  const leggi = async ([file]: File[]) => {
    setErrore(''); setLeggo(lettore === 'claude' ? `Claude legge ${file.name}: può servire un minuto…` : `Leggo ${file.name}…`);
    try {
      const righe = await leggiFile(file);
      if (lettore === 'copilot') setPassaggio({ file: file.name, righe });
      else apri(file.name, lettore === 'claude' ? daAi(await chiediAi!(richiestaAi(righe, liste)), righe, liste) : estrai(righe, liste));
    } catch (e) { setErrore(messaggio(e)); }
    setLeggo('');
  };
  const apri = (file: string, estratto: Estratto) => {
    const voci = estratto.trovate.map(t => ({ ...t, scelta: converti ? t.inLista || t.sezione !== 'tecniche' : valuta(t, profilo).tipo === 'nuova' }));
    setLavoro({ file, estratto, voci, nome: estratto.nome, ruolo: estratto.ruolo, sintesi: estratto.sintesi, usaSintesi: converti || !profilo.sintesi, lettore });
    setPassaggio(null); setPasso('voci');
  };
  const documento = useMemo((): DocumentoCv | null => {
    if (!lavoro) return null;
    const v = vociVuote() as unknown as Record<Sezione, Voce[]>;
    for (const t of lavoro.voci) if (t.scelta) v[t.sezione].push(t.voce);
    return { ...(v as unknown as DocumentoCv), nome: lavoro.nome, ruolo: lavoro.ruolo, sintesi: lavoro.sintesi, email: '' };
  }, [lavoro]);

  const testata = <Testata sopra={converti ? 'Documenti' : profilo.nome} prima={converti ? 'Converti un' : 'Aggiorna da un'} parola="CV">
    {lavoro && passo === 'voci' && <><button type="button" className="hub-chip" onClick={() => setLavoro(null)}>Scegli un altro file</button>
      {converti ? <button type="button" className="hub-btn primary" disabled={!lavoro.nome.trim()} onClick={() => setPasso('modello')}>Scegli il modello</button>
        : <button type="button" className="hub-btn primary" disabled={!lavoro.voci.some(v => v.scelta) && !(lavoro.usaSintesi && lavoro.sintesi)} onClick={() => {
            const scelte = lavoro.voci.filter(v => v.scelta);
            try { applica(chi, scelte, lavoro.usaSintesi ? lavoro.sintesi : undefined); } catch (e) { return setErrore(messaggio(e)); }
            setLavoro(null); avvisa(`Profilo aggiornato: ${conta(scelte.length, 'voce salvata', 'voci salvate')}.`); onView('profilo');
          }}>Salva nel mio profilo</button>}</>}
    {lavoro && passo === 'modello' && <button type="button" className="hub-chip" onClick={() => setPasso('voci')}>Torna alle voci</button>}
  </Testata>;

  if (!lavoro && passaggio) return <>{testata}<p className="hub-hint">File: {passaggio.file}</p><ConCopilot richiesta={richiestaCopilot(passaggio.righe, liste)} onAnnulla={() => setPassaggio(null)} onRisposta={t => apri(passaggio.file, daAi(rispostaDaTesto(t), passaggio.righe, liste, true))} /></>;
  if (!lavoro) return <>
    {testata}
    <p className="hub-hint">{converti
      ? `Carica un CV in qualsiasi impaginazione: l’applicazione ne ricava i contenuti, tu li controlli e scegli il modello in cui riscriverli. ${hr ? 'Puoi convertire anche il CV di un candidato. ' : ''}Nessun profilo viene modificato e il file non viene conservato.`
      : 'Carica il tuo CV: l’applicazione lo confronta con le liste validate e ti mostra che cosa ha trovato. Nel profilo entra solo ciò che confermi.'}</p>
    <ZonaFile accetta={FORMATI} testo="Trascina qui un file Word, PDF o di testo" occupata={leggo} onFile={leggi} />
    {errore && <Errore>{errore}</Errore>}
    <fieldset className="cv-modelli cv-lettori" disabled={!!leggo}><legend>Come leggere il CV</legend>
      {([['claude', 'Analizza con Claude', 'L’AI di Anthropic legge il CV in automatico, in circa un minuto.'], ['copilot', 'Analizza con Copilot 365', 'Usi il tuo account aziendale: copi una richiesta in Copilot e riporti qui la risposta.'], ['regole', 'Senza AI', 'Regole fisse nel browser: immediato, ma meno preciso.']] as [Lettore, string, string][]).filter(([k]) => k !== 'claude' || chiediAi).map(([k, nome, che]) =>
        <label key={k} className={k === lettore ? 'scelto' : ''}><input type="radio" name="cv-lettore" checked={k === lettore} onChange={() => setScelta(k)} /><span><strong>{nome}</strong>{che}</span></label>)}
    </fieldset>
    <p className="hub-hint">{lettore === 'regole' ? 'Il documento non viene inviato ad altri servizi. ' : `Il testo del CV viene inviato a ${lettore === 'claude' ? 'Claude, il servizio AI di Anthropic' : 'Microsoft 365 Copilot'}. Email, numeri di telefono e codice fiscale riconosciuti vengono tolti prima; il nome e il resto del testo no. `}Le scansioni, cioè le pagine salvate come immagine, non si possono leggere.</p>
  </>;
  if (passo === 'modello') return <>{testata}<EstraiCv cv={documento!} /></>;
  return <>{testata}{errore && <Errore>{errore}</Errore>}<Revisione lavoro={lavoro} onCambia={setLavoro} libera={converti} chi={chi} profilo={profilo} /></>;
}

function Revisione({ lavoro, onCambia, libera, chi, profilo }: { lavoro: Lavoro; onCambia: (l: Lavoro) => void; libera: boolean; chi: string; profilo: Profilo }) {
  const { liste } = useArchivio(), avvisa = useAvviso();
  const [aperta, setAperta] = useState<{ sezione: Sezione; voce: Voce; nuova: boolean } | null>(null);
  const [proposta, setProposta] = useState<{ lista: NomeLista; nome: string; gruppo?: string } | null>(null);
  const { voci, estratto } = lavoro;
  const cambia = (id: string, parte: Partial<Proposta>) => onCambia({ ...lavoro, voci: voci.map(v => (v.voce.id === id ? { ...v, ...parte } : v)) });
  const salva = (v: Voce) => {
    const s = aperta!.sezione, inLista = !!voceInLista(liste, SEZIONE[s].lista, v.voce, s === 'istruzione' ? v.livello : undefined);
    if (aperta!.nuova) onCambia({ ...lavoro, voci: [...voci, { sezione: s, voce: v, origine: 'Aggiunta a mano', inLista, scelta: true }] });
    else cambia(v.id, { voce: v, inLista, nota: undefined, scelta: true });
    setAperta(null);
  };
  return <>
    <p className="hub-hint">Da «{lavoro.file}» ho ricavato {conta(voci.length, 'voce', 'voci')}. Controllale prima di proseguire: {lavoro.lettore !== 'regole' ? `le ha lette ${lavoro.lettore === 'claude' ? 'Claude' : 'Copilot'}, che può sbagliare o tralasciare qualcosa.` : 'il riconoscimento segue regole fisse e può sbagliare, soprattutto nelle esperienze.'}</p>
    <section className="cv-card">
      <h2>{libera ? 'Intestazione' : 'Profilo'}</h2>
      <div className="cv-modulo">
        {libera && <><Riga etichetta="Nome e cognome" obbligatorio errore={!lavoro.nome.trim() && 'Non l’ho trovato nel documento: scrivilo qui.'}>{(id, aria) => <input id={id} {...aria} value={lavoro.nome} onChange={e => onCambia({ ...lavoro, nome: e.target.value })} />}</Riga>
          <Riga etichetta="Ruolo">{id => <input id={id} value={lavoro.ruolo} onChange={e => onCambia({ ...lavoro, ruolo: e.target.value })} />}</Riga></>}
        <Riga etichetta="Sintesi" larga suggerimento={estratto.sintesi ? undefined : 'Nel documento non c’è una parte di presentazione riconoscibile.'}>{id => <textarea id={id} rows={3} value={lavoro.sintesi} onChange={e => onCambia({ ...lavoro, sintesi: e.target.value })} />}</Riga>
        {!libera && lavoro.sintesi && <label className="cv-spunta larga"><input type="checkbox" checked={lavoro.usaSintesi} onChange={e => onCambia({ ...lavoro, usaSintesi: e.target.checked })} /> {profilo.sintesi ? 'Sostituisci la sintesi del mio profilo con questa' : 'Usa questa sintesi nel mio profilo'}</label>}
      </div>
    </section>
    {SEZIONI.map(s => {
      const qui = voci.filter(v => v.sezione === s);
      return (
        <section key={s}>
          <div className="cv-card-capo"><h2 className="cv-titolo">{SEZIONE[s].titolo}</h2><span className="hub-hint">{qui.filter(v => v.scelta).length} di {qui.length} selezionate</span>
            <button type="button" className="hub-row-btn" onClick={() => setAperta({ sezione: s, voce: nuovaVoce(s), nuova: true })}>Aggiungi {SEZIONE[s].una}</button></div>
          <div className="hub-table-card">{qui.length ? <table className="hub-table cv-revisione"><thead className="hub-sr"><tr><th>Usa</th><th>Voce</th><th>Esito</th><th>Azioni</th></tr></thead><tbody>
            {qui.map(t => {
              const e = valuta(t, profilo), bloccata = !libera && (e.tipo === 'fuori' || e.tipo === 'incompleta' || e.tipo === 'uguale');
              const testo = libera ? (t.inLista ? 'In lista' : 'Come nel documento') : e.testo;
              return (
                <tr key={t.voce.id} className={t.scelta && !bloccata ? '' : 'spenta'}>
                  <td className="cv-usa"><input type="checkbox" aria-label={`Usa ${t.voce.voce}`} checked={t.scelta && !bloccata} disabled={bloccata} onChange={x => cambia(t.voce.id, { scelta: x.target.checked })} /></td>
                  <td><div className="cv-voce">{t.voce.voce}</div><div className="cv-dettaglio">{dettaglio(s, t.voce)}</div>{t.voce.descrizione && <p className="cv-testo cv-corto">{t.voce.descrizione}</p>}{t.nota && <div className="cv-nota">{t.nota}</div>}{t.origine !== t.voce.voce && <div className="cv-origine" title={t.origine}>Dal documento: {t.origine}</div>}</td>
                  <td><span className={`cv-esito ${libera ? '' : e.tipo}`}>{testo}</span></td>
                  <td className="act">{!libera && e.tipo === 'fuori' && <button type="button" className="hub-row-btn ghost" onClick={() => setProposta({ lista: SEZIONE[s].lista, nome: t.voce.voce, gruppo: t.voce.livello && s === 'istruzione' ? t.voce.livello : '' })}>Proponi a HR</button>}<button type="button" className="hub-row-btn" onClick={() => setAperta({ sezione: s, voce: t.voce, nuova: false })}>Correggi<span className="hub-sr"> {t.voce.voce}</span></button></td>
                </tr>
              );
            })}</tbody></table> : <p className="hub-hint pad">Nulla di riconosciuto in questa sezione.</p>}</div>
        </section>
      );
    })}
    <section className="cv-card"><h2>Righe non utilizzate</h2>
      {estratto.nonUsate.length ? <><p className="hub-hint">Queste righe del documento non sono finite in nessuna voce. Se contengono qualcosa di utile, aggiungilo a mano.</p><ul className="cv-righe">{estratto.nonUsate.map((r, i) => <li key={i}>{r}</li>)}</ul></> : <p className="hub-hint">Tutte le righe del documento sono state utilizzate.</p>}
    </section>
    {aperta && <FormVoce key={aperta.voce.id} sezione={aperta.sezione} iniziale={aperta.voce} nuova={aperta.nuova} libera={libera} chi={chi} onSalva={salva} onChiudi={() => setAperta(null)} />}
    {proposta && <FormProposta chi={chi} {...proposta} onChiudi={() => setProposta(null)} onFatto={n => { setProposta(null); avvisa(`«${n}» è stata inviata a HR (${ETICHETTA_LISTA[proposta.lista]}).`); }} />}
  </>;
}
