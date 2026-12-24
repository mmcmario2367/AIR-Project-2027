/* Riquadri che si aprono sotto un campo: elenco di voci e calendario. */
import { useEffect, useLayoutEffect, type RefObject } from 'react';

/** Apre il pannello sopra a tutto, anche alla finestra, e lo chiude quando si preme o si scorre altrove. */
export function usePannello(aperta: boolean, chiudi: () => void, pannello: RefObject<HTMLElement>, campo: RefObject<HTMLElement>, larghezza?: number, dopo?: () => void) {
  useLayoutEffect(() => {
    const p = pannello.current, b = campo.current;
    if (!aperta || !p || !b) return;
    p.showPopover?.();
    // La pagina può essere ingrandita: si misura la scala per allineare il pannello al campo.
    p.style.width = '100px';
    const scala = p.getBoundingClientRect().width / 100 || 1, r = b.getBoundingClientRect();
    const sotto = innerHeight - r.bottom - 8, sopra = r.top - 8, su = sotto < 260 * scala && sopra > sotto;
    p.style.width = `${larghezza ?? r.width / scala}px`;
    p.style.left = `${Math.max(8, Math.min(r.left, innerWidth - (larghezza ?? 0) * scala - 8)) / scala}px`;
    p.style.maxHeight = `${Math.min(380, (su ? sopra : sotto) / scala)}px`;
    p.style.top = su ? 'auto' : `${r.bottom / scala}px`;
    p.style.bottom = su ? `${(innerHeight - r.top) / scala}px` : 'auto';
    dopo?.();
  }, [aperta]);
  useEffect(() => {
    if (!aperta) return;
    const dentro = (e: Event) => e.target instanceof Node && (pannello.current?.contains(e.target) || campo.current?.contains(e.target));
    const fuori = (e: Event) => { if (!dentro(e)) chiudi(); };
    document.addEventListener('pointerdown', fuori, true);
    document.addEventListener('scroll', fuori, true);
    addEventListener('resize', chiudi);
    return () => { document.removeEventListener('pointerdown', fuori, true); document.removeEventListener('scroll', fuori, true); removeEventListener('resize', chiudi); };
  }, [aperta]);
}
