/* Piccoli componenti comuni alle pagine. */
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Messaggio breve in basso a destra. */
export const Avviso = createContext<(testo: string) => void>(() => {});
export const useAvviso = () => useContext(Avviso);
export const messaggio = (e: unknown) => (e instanceof Error && e.message ? e.message : 'Operazione non riuscita. Riprova.');

export function Testata({ sopra, prima, parola, dopo = '', children }: { sopra: string; prima?: string; parola: string; dopo?: string; children?: ReactNode }) {
  return (
    <header className="hub-page-head">
      <div>
        <div className="hub-eyebrow">{sopra}</div>
        <h1 className="hub-title left">{prima && `${prima} `}<span className="hub-hl">{parola}</span>{dopo && ` ${dopo}`}</h1>
      </div>
      {children && <div className="hub-tools">{children}</div>}
    </header>
  );
}

export const Vuoto = ({ children }: { children: ReactNode }) => <p className="hub-hint pad cv-vuoto">{children}</p>;
export const Errore = ({ children }: { children: ReactNode }) => <div className="hub-error" role="alert">{children}</div>;

/** Finestra modale. Con modifiche non salvate chiede conferma prima di chiudersi. */
export function Finestra({ titolo, modificata = false, onChiudi, piede, children }: { titolo: string; modificata?: boolean; onChiudi: () => void; piede: (chiudi: () => void) => ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  const [conferma, setConferma] = useState(false);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal?.(); }, []);
  useEffect(() => {
    if (!modificata) return;
    const avvisa = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', avvisa);
    return () => removeEventListener('beforeunload', avvisa);
  }, [modificata]);
  const chiudi = () => (modificata ? setConferma(true) : onChiudi());
  return (
    <dialog ref={ref} className="cv-dialog" aria-labelledby={id} onCancel={e => { e.preventDefault(); chiudi(); }}>
      <h2 id={id} className="cv-dialog-titolo">{titolo}</h2>
      <div className="cv-dialog-corpo">{children}</div>
      {conferma ? (
        <div className="cv-dialog-piede" role="alert">
          <span className="hub-hint">Le modifiche non sono salvate.</span>
          <button type="button" className="hub-chip" onClick={() => setConferma(false)} autoFocus>Continua a modificare</button>
          <button type="button" className="hub-btn primary" onClick={onChiudi}>Scarta le modifiche</button>
        </div>
      ) : <div className="cv-dialog-piede">{piede(chiudi)}</div>}
    </dialog>
  );
}

/** Campo con etichetta sopra ed errore accanto. */
export function Riga({ etichetta, obbligatorio, errore, suggerimento, larga, children }: { etichetta: string; obbligatorio?: boolean; errore?: ReactNode; suggerimento?: string; larga?: boolean; children: (id: string, aria: { 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId();
  return (
    <div className={`cv-field${larga ? ' larga' : ''}${errore ? ' errata' : ''}`}>
      <label htmlFor={id}>{etichetta}{obbligatorio && ' *'}</label>
      {children(id, errore ? { 'aria-invalid': true, 'aria-describedby': `${id}-e` } : {})}
      {errore ? <div id={`${id}-e`} className="cv-errore" role="alert">{errore}</div> : suggerimento && <div className="cv-aiuto">{suggerimento}</div>}
    </div>
  );
}

/** Riquadro di una tabella: l'intestazione resta visibile mentre la pagina scorre. Se la tabella è più larga dello spazio, scorre dentro il riquadro. */
export function RiquadroTabella({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), [scorre, setScorre] = useState(false);
  useLayoutEffect(() => {
    const r = ref.current;
    if (!r || typeof ResizeObserver === 'undefined') return;
    const misura = () => { const t = r.querySelector('table'); setScorre(!!t && t.offsetWidth > r.offsetWidth); };
    const o = new ResizeObserver(misura);
    o.observe(r);
    const t = r.querySelector('table');
    if (t) o.observe(t);
    misura();
    return () => o.disconnect();
  });
  return <div ref={ref} className={`hub-table-card cv-riquadro${scorre ? ' scorre' : ''}`} {...(scorre && { tabIndex: 0, role: 'region', 'aria-label': 'Tabella, scorre in orizzontale' })}>{children}</div>;
}

/** Barra grigia della selezione: resta in alto mentre la pagina scorre, e l'intestazione della tabella le si ferma sotto. */
export function BarraFissa({ nome, children }: { nome: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = ref.current, pagina = b?.parentElement;
    if (!b || !pagina) return;
    const misura = () => pagina.style.setProperty('--cv-barra-h', `${b.offsetHeight}px`);
    misura();
    const o = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(misura);
    o?.observe(b);
    return () => { o?.disconnect(); pagina.style.removeProperty('--cv-barra-h'); };
  }, []);
  return <div ref={ref} className="cv-barra" role="group" aria-label={nome}>{children}</div>;
}

/** Da attivare quando ci sarà un archivio per i file: per ora il pulsante è solo previsto. */
export function AllegaCertificazione() {
  const nota = useId();
  return <div className="cv-allega larga"><button type="button" className="hub-chip" disabled aria-describedby={nota}>Allega certificazione</button><span id={nota} className="cv-aiuto">Non ancora disponibile.</span></div>;
}

/** Trascinamento o scelta di un file. */
export function ZonaFile({ accetta, testo, occupata, onFile, piu }: { accetta: string; testo: string; occupata?: string; onFile: (f: File[]) => void; piu?: boolean }) {
  const [sopra, setSopra] = useState(false), id = useId();
  return (
    <label htmlFor={id} className={`cv-zona${sopra ? ' sopra' : ''}`} aria-busy={!!occupata}
      onDragOver={e => { e.preventDefault(); setSopra(true); }} onDragLeave={() => setSopra(false)}
      onDrop={e => { e.preventDefault(); setSopra(false); if (!occupata && e.dataTransfer.files.length) onFile([...e.dataTransfer.files].slice(0, piu ? 20 : 1)); }}>
      <span className="cv-zona-testo" role={occupata ? 'status' : undefined}>{occupata || testo}</span>
      <span className="cv-zona-scegli" aria-hidden="true">Scegli {piu ? 'i file' : 'il file'}</span>
      <input id={id} className="hub-sr" type="file" accept={accetta} multiple={piu} disabled={!!occupata} onChange={e => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) onFile(f); }} />
    </label>
  );
}
