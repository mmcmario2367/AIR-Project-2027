/* Data con mese e anno: si scrive oppure si sceglie dal calendario. Il campo nativo dei browser non c'è in Safari e Firefox e non ammette il solo anno. */
import { useRef, useState } from 'react';
import { usePannello } from './pannello';
import { leggiData, mostraData } from './testo';

const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const NOMI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

export function CampoMese({ id, valore, onCambia, disabled, vuoto, ...aria }: {
  id: string; valore: string; onCambia: (v: string) => void; disabled?: boolean;
  /** testo del pulsante che svuota il campo, es. «In corso» */
  vuoto?: string;
  'aria-invalid'?: boolean; 'aria-describedby'?: string;
}) {
  const adesso = new Date().getFullYear(), letta = leggiData(valore) || '';
  const [aperta, setAperta] = useState(false), [anno, setAnno] = useState(adesso);
  const riga = useRef<HTMLDivElement>(null), pannello = useRef<HTMLDivElement>(null), bottone = useRef<HTMLButtonElement>(null);
  usePannello(aperta, () => setAperta(false), pannello, riga, 268);
  const apri = () => { setAnno(Number(letta.slice(0, 4)) || adesso); setAperta(true); };
  const scegli = (v: string) => { onCambia(mostraData(v)); setAperta(false); bottone.current?.focus(); };
  const anni = Array.from({ length: adesso + 15 - 1950 }, (_, i) => adesso + 14 - i);
  return (
    <div className="cv-mese" ref={riga}>
      <input id={id} {...aria} value={disabled ? '' : valore} disabled={disabled} inputMode="numeric" placeholder="MM/AAAA" autoComplete="off" onChange={e => onCambia(e.target.value)} />
      <button ref={bottone} type="button" disabled={disabled} aria-label="Apri il calendario" aria-expanded={aperta} onClick={() => (aperta ? setAperta(false) : apri())}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 5h16v15H4zM4 10h16M8 3v4M16 3v4" /></svg>
      </button>
      {aperta && (
        <div ref={pannello} className="cv-tendina-pannello cv-calendario" role="group" aria-label="Calendario" {...{ popover: 'manual' }}
          onMouseDown={e => { if (!(e.target instanceof HTMLSelectElement)) e.preventDefault(); }}
          onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setAperta(false); bottone.current?.focus(); } }}>
          <div className="cv-calendario-anno">
            <button type="button" aria-label="Anno precedente" disabled={anno <= 1950} onClick={() => setAnno(anno - 1)}>‹</button>
            <select aria-label="Anno" value={anno} onChange={e => setAnno(Number(e.target.value))}>{anni.map(a => <option key={a}>{a}</option>)}</select>
            <button type="button" aria-label="Anno successivo" disabled={anno >= anni[0]} onClick={() => setAnno(anno + 1)}>›</button>
          </div>
          <div className="cv-calendario-mesi">{MESI.map((m, i) => {
            const v = `${anno}-${String(i + 1).padStart(2, '0')}`;
            return <button key={m} type="button" aria-label={`${NOMI[i]} ${anno}`} aria-pressed={v === letta} onClick={() => scegli(v)}>{m}</button>;
          })}</div>
          <div className="cv-calendario-piede"><button type="button" onClick={() => scegli(String(anno))}>Solo {anno}</button><button type="button" onClick={() => scegli('')}>{vuoto ?? 'Svuota'}</button></div>
        </div>
      )}
    </div>
  );
}
