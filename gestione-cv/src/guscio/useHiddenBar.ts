// Barra a scomparsa sul bordo superiore di un riquadro, con una linguetta sempre visibile.
// Usata dal menu dell'Architecture Designer e dal riepilogo del Business Case.
import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';

/** Con il mouse compare avvicinandosi al bordo e sparisce poco dopo essersene allontanati ('mouse');
 *  da tocco e tastiera si apre e si chiude con la linguetta ('click'). */
export function useHiddenBar<R extends HTMLElement, B extends HTMLElement>(focusSelector = 'button') {
  const [open, setOpen] = useState<false | 'mouse' | 'click'>(false);
  const root = useRef<R>(null), bar = useRef<B>(null), tab = useRef<HTMLButtonElement>(null);
  const timer = useRef(0), openedAt = useRef(0);
  useEffect(() => { if (open) openedAt.current = Date.now(); }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Aperta con il mouse, il fuoco è altrove: Esc la chiude comunque (WCAG 1.4.13).
  useEffect(() => {
    if (open !== 'mouse') return;
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { clearTimeout(timer.current); timer.current = 0; setOpen(false); } };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open]);

  const keep = () => { clearTimeout(timer.current); timer.current = 0; };
  const hide = () => { keep(); setOpen(false); };
  // Se si sta scrivendo in un campo della barra, resta aperta finché non si esce dal campo.
  const typing = () => document.activeElement instanceof HTMLInputElement && !!bar.current?.contains(document.activeElement);
  const hideSoon = () => { if (!timer.current) timer.current = window.setTimeout(() => { if (typing()) { keep(); setOpen('click'); } else hide(); }, 350); };
  const top = () => root.current!.getBoundingClientRect().top;

  return {
    open, hide,
    /** Vero se la barra è stata aperta con la linguetta: dopo una scelta va richiusa a mano. */
    byClick: open === 'click',
    rootProps: {
      ref: root,
      onPointerMove: (e: PointerEvent) => {
        // Mai durante un trascinamento, né per eventi che arrivano da finestre sovrapposte.
        const t = e.target as Node;
        if (e.pointerType !== 'mouse' || e.buttons || !root.current?.contains(t)) return;
        if (e.clientY - top() < 12 || bar.current?.contains(t) || (open !== 'click' && tab.current?.contains(t))) { keep(); setOpen('mouse'); } else if (open === 'mouse') hideSoon();
      },
      // Uscendo in alto dalla finestra la barra resta aperta: è lì che si stava andando. Se invece sopra c'è altro (la barra del portale), si chiude.
      onPointerLeave: (e: PointerEvent) => { if (open === 'mouse' && (e.relatedTarget || e.clientY > top() + 2)) hideSoon(); },
      onPointerDownCapture: (e: PointerEvent) => { const t = e.target as Node; if (open && !bar.current?.contains(t) && !tab.current?.contains(t)) hide(); },
    },
    barProps: {
      ref: bar,
      onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Escape') { hide(); tab.current?.focus(); } },
      onBlur: (e: FocusEvent) => { if (open === 'click' && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) hide(); },
    },
    tabProps: {
      ref: tab,
      type: 'button' as const,
      'aria-expanded': !!open,
      onClick: (e: MouseEvent) => {
        const byMouse = (e.nativeEvent as globalThis.PointerEvent).pointerType === 'mouse';
        // Il passaggio del mouse l'ha appena aperta: il clic che segue non deve richiuderla.
        if (open) { if (!byMouse || Date.now() - openedAt.current > 500) hide(); return; }
        keep();
        if (byMouse) { setOpen('mouse'); return; }
        setOpen('click');
        requestAnimationFrame(() => bar.current?.querySelector<HTMLElement>(focusSelector)?.focus());
      },
    },
  };
}
