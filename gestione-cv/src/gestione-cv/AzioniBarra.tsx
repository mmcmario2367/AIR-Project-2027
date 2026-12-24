/* Funzioni principali nella barra a scomparsa: scorciatoie alle pagine e scelta del modello AI. */
import { useState, type KeyboardEvent } from 'react';
import { MODELLI_AI, scegliModelloAi, useModelloAi, type ModelloAi } from './lettura/modelloAi';
import { useCvItems, type CvView } from './viste';

const SCORCIATOIE: [CvView, string][] = [['persone', 'Cerca CV'], ['solleciti', 'Solleciti'], ['carica', 'Aggiorna'], ['estrazione', 'Estrai'], ['converti', 'Converti']];
const AI = 'M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9zM19 16.5v4M17 18.5h4';
const Icona = ({ d }: { d: string }) => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

export function AzioniBarra({ email, view, claude, onView, onFatto }: { email: string; view: CvView | null; claude: boolean; onView: (v: CvView) => void; /** chiude la barra dopo una scelta */ onFatto: () => void }) {
  const voci = useCvItems(email), modello = useModelloAi(claude), [menu, setMenu] = useState(false);
  const stato: Record<ModelloAi, string> = { regole: 'L’applicazione lavora con regole fisse', copilot: 'Copi e incolli, con l’account aziendale', claude: claude ? 'Collegato, lettura automatica' : 'Non ancora collegato' };
  const tasti = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.stopPropagation(); setMenu(false); return; }
    const passo = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    const b = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    b[(b.indexOf(document.activeElement as HTMLButtonElement) + passo + b.length) % b.length]?.focus();
  };
  return (
    <div className="cv-azioni-barra" role="group" aria-label="Funzioni principali di Gestione CV">
      {SCORCIATOIE.map(([k, nome]) => {
        const v = voci.find(x => x.key === k);
        return v && <button key={k} type="button" className="portal-item" title={v.label} aria-current={view === k ? 'page' : undefined} onClick={() => { setMenu(false); onView(k); onFatto(); }}><Icona d={v.icon} /><span>{nome}{v.count && ` (${v.count})`}</span></button>;
      })}
      <button type="button" className="portal-item" aria-haspopup="menu" aria-expanded={menu} title={`Modello AI: ${MODELLI_AI.find(m => m[0] === modello)![1]}`} onClick={() => setMenu(!menu)}><Icona d={AI} /><span>Modello AI</span></button>
      {menu && <div className="cv-menu-ai" role="menu" aria-label="Modello AI" onKeyDown={tasti}>{MODELLI_AI.map(([k, nome]) => (
        <button key={k} type="button" role="menuitemradio" aria-checked={k === modello} disabled={k === 'claude' && !claude} autoFocus={k === modello} onClick={() => { scegliModelloAi(k); setMenu(false); }}><strong>{nome}</strong><span>{stato[k]}</span></button>
      ))}</div>}
    </div>
  );
}
