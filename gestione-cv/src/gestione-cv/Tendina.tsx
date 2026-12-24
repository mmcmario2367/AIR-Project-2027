/* Menu a tendina per le liste lunghe. Chiuso è uguale agli altri menu; aperto ha in cima una ricerca, perché alcune liste superano le mille voci. */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { usePannello } from './pannello';
import { chiave, pulisci } from './testo';

export function Tendina({ id, valore, voci, vuoto = 'Scegli…', facoltativo, onScegli, onProponi, onScritto, ...aria }: {
  id: string; valore: string; voci: string[]; vuoto?: string;
  /** aggiunge in cima la voce che svuota il campo */
  facoltativo?: boolean;
  onScegli: (v: string) => void;
  /** riceve il testo cercato, per proporre a HR una voce che manca */
  onProponi?: (testo: string) => void;
  /** ammette un valore fuori lista, usato così come è scritto */
  onScritto?: (testo: string) => void;
  'aria-invalid'?: boolean; 'aria-describedby'?: string;
}) {
  const [aperta, setAperta] = useState(false), [cerca, setCerca] = useState(''), [attiva, setAttiva] = useState(0);
  const bottone = useRef<HTMLButtonElement>(null), pannello = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null), idLista = useId();
  const opzioni = useMemo(() => {
    const parole = chiave(cerca).split(' ').filter(Boolean), inizio = chiave(cerca);
    if (!parole.length) return facoltativo ? ['', ...voci] : voci;
    const trovate = voci.filter(v => { const k = chiave(v); return parole.every(p => k.includes(p)); });
    // Prima le voci che cominciano con ciò che si è scritto.
    return [...trovate.filter(v => chiave(v).startsWith(inizio)), ...trovate.filter(v => !chiave(v).startsWith(inizio))];
  }, [voci, cerca, facoltativo]);
  const testo = pulisci(cerca), manca = !!testo && !voci.some(v => chiave(v) === chiave(testo));

  const apri = (iniziale = '') => { setCerca(iniziale); setAttiva(iniziale ? 0 : Math.max(0, (facoltativo ? ['', ...voci] : voci).indexOf(valore))); setAperta(true); };
  const chiudi = (fuoco = true) => { setAperta(false); if (fuoco) bottone.current?.focus(); };
  const scegli = (v: string) => { onScegli(v); chiudi(); };

  usePannello(aperta, () => setAperta(false), pannello, bottone, undefined, () => campo.current?.focus({ preventScroll: true }));
  useEffect(() => { if (aperta) document.getElementById(`${idLista}-${attiva}`)?.scrollIntoView?.({ block: 'nearest' }); }, [aperta, attiva, idLista]);

  /** Premendo su una voce il fuoco passerebbe alla finestra e il pannello si chiuderebbe prima di registrare la scelta. */
  const tieniFuoco = (e: MouseEvent) => { if (e.target !== campo.current) e.preventDefault(); };
  const tasti = (e: KeyboardEvent) => {
    const passo = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key];
    if (passo) setAttiva(a => Math.min(opzioni.length - 1, Math.max(0, a + passo)));
    else if (e.key === 'Enter') { if (e.target !== campo.current) return; if (opzioni[attiva] !== undefined) scegli(opzioni[attiva]); }
    else if (e.key === 'Escape') { e.stopPropagation(); chiudi(); }
    else return;
    e.preventDefault();
  };
  return (
    <div className="cv-tendina">
      <button ref={bottone} id={id} type="button" className={`cv-tendina-campo${valore ? '' : ' vuoto'}`} aria-haspopup="listbox" aria-expanded={aperta} {...aria}
        onClick={() => (aperta ? chiudi() : apri())}
        onKeyDown={e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); apri(); }
          else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); apri(e.key); }
        }}>
        <span>{valore || vuoto}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
      </button>
      {aperta && (
        <div ref={pannello} className="cv-tendina-pannello" {...{ popover: 'manual' }} onKeyDown={tasti} onMouseDown={tieniFuoco} onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && e.relatedTarget !== bottone.current) setAperta(false); }}>
          <input ref={campo} className="cv-tendina-cerca" type="text" role="combobox" aria-label="Cerca nell’elenco" aria-expanded aria-controls={idLista} aria-activedescendant={opzioni.length ? `${idLista}-${attiva}` : undefined}
            placeholder="Cerca nell’elenco…" autoComplete="off" value={cerca} onChange={e => { setCerca(e.target.value); setAttiva(0); }} />
          <ul id={idLista} role="listbox" className="cv-tendina-lista">
            {opzioni.map((v, i) => (
              <li key={v} id={`${idLista}-${i}`} role="option" aria-selected={v === valore} className={i === attiva ? 'attiva' : ''} onPointerMove={() => { if (i !== attiva) setAttiva(i); }} onClick={() => scegli(v)}>{v || vuoto}</li>
            ))}
          </ul>
          {!opzioni.length && <p className="cv-tendina-nulla" role="status">{testo ? `Nessuna voce corrisponde a «${testo}».` : 'Elenco vuoto: scrivi il valore qui sopra.'}</p>}
          {manca && onScritto && <button type="button" className="cv-tendina-azione" onClick={() => { onScritto(testo); chiudi(); }}>Usa «{testo}» così come è scritto</button>}
          {onProponi && <button type="button" className="cv-tendina-azione" onClick={() => { setAperta(false); onProponi(manca ? testo : ''); }}>{manca ? `Proponi «${testo}» a HR` : 'La voce non c’è? Proponila a HR'}</button>}
        </div>
      )}
    </div>
  );
}
