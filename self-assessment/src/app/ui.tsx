/* Elementi comuni delle pagine. */
import { useId, type ReactNode } from 'react';
import type { Stato } from './tipi';

export const messaggio = (e: unknown) => (e instanceof Error ? e.message : 'Si è verificato un errore: riprova.');

export function Testata({ sopra, titolo, children }: { sopra: string; titolo: string; children?: ReactNode }) {
  return (
    <div className="hub-page-head">
      <div><div className="hub-eyebrow">{sopra}</div><h1 className="hub-title left">{titolo}</h1></div>
      {children && <div className="hub-tools">{children}</div>}
    </div>
  );
}
export const Pagina = ({ children }: { children: ReactNode }) => <main className="hub-main top sa-root"><div className="hub-page">{children}</div></main>;
export const Errore = ({ children }: { children: ReactNode }) => (children ? <div className="hub-error" role="alert">{children}</div> : null);
export const Nota = ({ children }: { children: ReactNode }) => <p className="hub-hint">{children}</p>;

export function Campo({ etichetta, aiuto, largo, children }: { etichetta: string; aiuto?: string; largo?: boolean; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={'sa-campo' + (largo ? ' largo' : '')}>
      <label htmlFor={id}>{etichetta}</label>
      {children(id)}
      {aiuto && <small>{aiuto}</small>}
    </div>
  );
}

const COLORI: Record<Stato, string> = { 'da compilare': 'grigio', 'in compilazione': 'chiaro', inviato: 'acqua', 'da chiarire': 'giallo', validato: 'verde' };
export const Badge = ({ stato }: { stato: Stato }) => <span className={`sa-badge ${COLORI[stato]}`}>{stato}</span>;
export const Barra = ({ valore }: { valore: number }) => (
  <span className="sa-barra" role="img" aria-label={`${valore}% completo`}><span style={{ width: `${Math.max(0, Math.min(100, valore))}%` }} /></span>
);
export const Riquadro = ({ titolo, children, azioni }: { titolo?: string; children: ReactNode; azioni?: ReactNode }) => (
  <section className="sa-card">
    {(titolo || azioni) && <div className="sa-card-capo">{titolo ? <h2>{titolo}</h2> : <span />}{azioni && <div className="hub-tools">{azioni}</div>}</div>}
    {children}
  </section>
);
export const Numero = ({ valore, etichetta }: { valore: string; etichetta: string }) => (
  <div className="sa-numero"><strong>{valore}</strong><span>{etichetta}</span></div>
);
export const data = (iso: string) => (iso ? new Date(iso).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
