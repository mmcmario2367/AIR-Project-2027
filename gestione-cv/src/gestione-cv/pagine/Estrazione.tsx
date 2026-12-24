/* Scelta del modello, anteprima e file Word o PDF. Serve al proprio CV, a quello di altre persone e alla conversione. */
import { useEffect, useMemo, useState } from 'react';
import { useArchivio } from '../archivio';
import { anonimizza, daControllare, nomeAnonimo, type Stile } from '../modelli/anonimo';
import { componi } from '../modelli/contenuto';
import { LOGO_DARK } from '../modelli/logo';
import { creaCv, creaWord, nomeFile, scarica, tuttiIModelli, type Formato, type Modello, type ModelloBase } from '../modelli/modelli';
import { nuovoId, type DocumentoCv } from '../tipi';
import { CaricaModello } from './CaricaModello';
import { Errore, Riga, messaggio, useAvviso } from '../ui';

export const useModelli = () => {
  const { modelli, modelliSpenti } = useArchivio();
  return useMemo(() => tuttiIModelli(modelli).filter(m => !modelliSpenti.includes(m.id)), [modelli, modelliSpenti]);
};

/** Modelli caricati da chi estrae: valgono per questa sessione e solo per lui. */
let miei: (Modello & { note: string })[] = [];

export function EstraiCv({ cv: originale }: { cv: DocumentoCv }) {
  const { liste } = useArchivio(), comuni = useModelli(), avvisa = useAvviso();
  const [propri, setPropri] = useState(miei), modelli = [...comuni, ...propri];
  const [scelto, setScelto] = useState(''), [errore, setErrore] = useState(''), [occupato, setOccupato] = useState<Formato | null>(null);
  const [anonimo, setAnonimo] = useState(false), [stile, setStile] = useState<Stile>('iniziali'), [scritto, setScritto] = useState<string | null>(null);
  const mostrato = scritto ?? nomeAnonimo(originale.nome, stile);
  const cv = useMemo(() => (anonimo ? anonimizza(originale, mostrato) : originale), [originale, anonimo, mostrato]);
  const restano = anonimo ? daControllare(originale, cv) : [];
  const m = modelli.find(x => x.id === scelto) ?? modelli[0];
  if (!m) return <Errore>Nessun modello disponibile: HR deve renderne disponibile almeno uno.</Errore>;
  const proprio = propri.find(x => x.id === m.id);
  const estrai = async (formato: Formato) => {
    setErrore(''); setOccupato(formato);
    try {
      const nome = nomeFile(cv, m, formato);
      scarica(await creaCv(m, formato, cv, liste), nome);
      avvisa(`Ho preparato ${nome}.`);
    } catch (e) { setErrore(messaggio(e)); }
    setOccupato(null);
  };
  return (
    <div className="cv-estrai">
      <div className="cv-estrai-scelte">
        <fieldset className="cv-modelli"><legend>Modello</legend>
          {modelli.map(x => <label key={x.id} className={x === m ? 'scelto' : ''}><input type="radio" name="cv-modello" checked={x === m} onChange={() => setScelto(x.id)} /><span><strong>{x.nome}</strong>{x.descrizione}</span></label>)}
        </fieldset>
        <details className="cv-altro"><summary>Usa un altro modello, per esempio di una gara</summary>
          <CaricaModello testo="Trascina qui il modello Word" onPronto={n => {
            const nuovo = { id: nuovoId(), nome: n.nome, descrizione: n.conAi ? 'Caricato da te e adattato dall’AI. Resta fino alla chiusura della pagina.' : 'Caricato da te. Resta fino alla chiusura della pagina.', file: n.file, note: n.note };
            miei = [...miei, nuovo]; setPropri(miei); setScelto(nuovo.id); avvisa(n.conAi ? 'Modello adattato: controlla l’anteprima.' : 'Modello pronto.');
          }} />
        </details>
        {proprio?.note && <p className="cv-nota" role="status">Da completare a mano: {proprio.note}</p>}
        {proprio && <button type="button" className="cv-testo-link" onClick={() => scarica(new Blob([proprio.file as BlobPart]), `Modello_${proprio.nome.replace(/\s+/g, '_')}.docx`)}>Scarica il modello con i segnaposto</button>}
        <label className="cv-spunta"><input type="checkbox" checked={anonimo} onChange={e => setAnonimo(e.target.checked)} /> CV anonimo</label>
        {anonimo && <>
          <Riga etichetta="Al posto del nome">{id => <select id={id} value={stile} onChange={e => { setStile(e.target.value as Stile); setScritto(null); }}><option value="iniziali">Iniziali: {nomeAnonimo(originale.nome)}</option><option value="nome">Nome e iniziale: {nomeAnonimo(originale.nome, 'nome')}</option></select>}</Riga>
          <Riga etichetta="Testo mostrato" suggerimento="Correggilo se la proposta non è giusta.">{id => <input id={id} value={mostrato} onChange={e => setScritto(e.target.value)} />}</Riga>
          <p className="hub-hint">Vale nel CV e nel nome del file. Email, telefoni, link e nome vengono tolti anche dai testi. Aziende, date e titoli restano: chi conosce la persona potrebbe riconoscerla.</p>
          {restano.length > 0 && <p className="cv-nota" role="status">Il cognome compare anche in: {restano.join(', ')}. Se serve, correggi la voce prima di scaricare.</p>}
        </>}
        <div className="cv-azioni">
          <button type="button" className="hub-btn primary" disabled={!!occupato || (anonimo && !mostrato.trim())} onClick={() => estrai('docx')}>{occupato === 'docx' ? 'Preparo…' : 'Scarica Word'}</button>
          <button type="button" className="hub-chip" disabled={!!occupato || !m.base || (anonimo && !mostrato.trim())} onClick={() => estrai('pdf')}>{occupato === 'pdf' ? 'Preparo…' : 'Scarica PDF'}</button>
        </div>
        {!m.base && <p className="hub-hint">Per i modelli caricati si scarica il file Word: da lì puoi salvarlo in PDF.</p>}
        <p className="hub-hint">Il file scaricato non segue più i permessi dell’applicazione: riporta la data di estrazione.</p>
        {errore && <Errore>{errore}</Errore>}
      </div>
      <Anteprima modello={m} cv={cv} />
    </div>
  );
}

export function Anteprima({ modello, cv }: { modello: Modello; cv: DocumentoCv }) {
  return modello.base ? <AnteprimaBase base={modello.base} cv={cv} /> : <AnteprimaCaricato modello={modello} cv={cv} />;
}

function AnteprimaBase({ base, cv }: { base: ModelloBase; cv: DocumentoCv }) {
  const { liste } = useArchivio();
  return (
    <article className={`cv-foglio${base === 'standard' ? ' cv-foglio-europeo' : ''} cv-foglio-${base}`} aria-label="Anteprima del CV">
      <header>{base === 'europeo' && <div className="cv-f-sx">Curriculum vitae</div>}{base === 'standard' && <img src={LOGO_DARK} alt="Spindox" />}<div>{base === 'standard' && <div className="cv-f-sotto">Curriculum vitae</div>}<div className="cv-f-nome">{cv.nome || 'Nome da indicare'}</div>{base !== 'standard' && <div>{cv.ruolo}</div>}{base === 'europeo' && cv.email && <small>{cv.email}</small>}</div></header>
      {componi(base, cv, liste).map((b, i) => b.t === 'sezione' ? <h3 key={i}><span>{b.titolo}</span></h3>
        : b.t === 'tabella' ? <table key={i}><thead><tr>{b.testata.map(t => <th key={t}>{t}</th>)}</tr></thead><tbody>{b.righe.map((r, n) => <tr key={n}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table>
        : <div key={i} className={`cv-f-voce${b.sinistra || b.titolo ? '' : ' piena'}`}><div className="cv-f-sx">{b.sinistra}</div><div>{b.titolo && <strong>{b.titolo}</strong>}{b.sotto && <small>{b.sotto}</small>}{b.testo && <p>{b.testo}</p>}</div></div>)}
    </article>
  );
}

function AnteprimaCaricato({ modello, cv }: { modello: Modello; cv: DocumentoCv }) {
  const { liste } = useArchivio(), [html, setHtml] = useState(''), [errore, setErrore] = useState('');
  useEffect(() => {
    let attiva = true;
    setErrore('');
    (async () => {
      const mammoth = await import('mammoth');
      const { value } = await mammoth.convertToHtml({ arrayBuffer: await (await creaWord(modello, cv, liste)).arrayBuffer() });
      if (attiva) setHtml(value);
    })().catch(e => attiva && setErrore(messaggio(e)));
    return () => { attiva = false; };
  }, [modello, cv, liste]);
  if (errore) return <Errore>{errore}</Errore>;
  // Riquadro isolato: il contenuto di un file caricato non può eseguire nulla nella pagina.
  return <div><iframe className="cv-foglio cv-foglio-word" sandbox="" title="Anteprima del CV" srcDoc={`<meta charset="utf-8"><style>body{font:14px/1.5 sans-serif;margin:32px}table{width:100%;border-collapse:collapse}td{vertical-align:top;padding:4px 8px}img{max-width:180px}</style>${html}`} /><p className="hub-hint">Anteprima semplificata: colori e impaginazione esatti si vedono nel file Word.</p></div>;
}
