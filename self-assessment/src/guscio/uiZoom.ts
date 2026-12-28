/* Zoom della pagina centrale: di default 80%, regolabile dal menu a sinistra (che resta sempre al 90%); la scelta resta salvata nel browser. */
import { useSyncExternalStore } from 'react';

export const ZOOM_KEY = 'composer-ui-zoom-v4';
export const ZOOM_DEFAULT = 80;
export const ZOOM_MIN = 60;
export const ZOOM_MAX = 150;
export const ZOOM_STEP = 5;

const clamp = (n: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(n / ZOOM_STEP) * ZOOM_STEP));

function read(): number {
  try {
    const v = Number(localStorage.getItem(ZOOM_KEY));
    return v ? clamp(v) : ZOOM_DEFAULT;
  } catch {
    return ZOOM_DEFAULT;
  }
}

let current = read();
const listeners = new Set<() => void>();

/** Imposta --central-zoom: i CSS (hub.css) lo applicano solo al frame centrale; il menu a sinistra ha uno zoom fisso del 90%. */
function apply(pct: number) {
  const root = document.documentElement;
  root.style.removeProperty('zoom'); // eredità della versione precedente, che zoomava tutta la pagina
  root.style.removeProperty('--ui-zoom');
  root.style.setProperty('--central-zoom', String(pct / 100));
}

/** Da chiamare una volta all'avvio, prima del primo disegno, per evitare lo “scatto” di dimensione. */
export function initUiZoom() {
  apply(current);
}

export function setUiZoom(pct: number) {
  current = clamp(pct);
  apply(current);
  try {
    localStorage.setItem(ZOOM_KEY, String(current));
  } catch {
    /* storage non disponibile */
  }
  listeners.forEach(l => l());
}

export function useUiZoom(): [number, (pct: number) => void] {
  const pct = useSyncExternalStore(
    cb => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current
  );
  return [pct, setUiZoom];
}
