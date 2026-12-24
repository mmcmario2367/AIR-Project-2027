/* Avanzamento salvato nel browser e attività da riprendere. */
export const CV_STORAGE_KEY = 'composer-cv-v1';

/** Solo avanzamento e riferimento interno: niente nomi, contatti o contenuti del CV. */
export interface CvProgress { version: 1; ref: string; done: number; total: number; updated: string }

export function readProgress(): CvProgress | null {
  try {
    const v = JSON.parse(localStorage.getItem(CV_STORAGE_KEY) || 'null') as CvProgress | null;
    return v && v.version === 1 && typeof v.ref === 'string' ? v : null;
  } catch {
    return null;
  }
}
/** Restituisce false se il browser non ha potuto salvare. */
export function saveProgress(p: Omit<CvProgress, 'version' | 'updated'>): boolean {
  try {
    localStorage.setItem(CV_STORAGE_KEY, JSON.stringify({ ref: p.ref, done: p.done, total: p.total, version: 1, updated: new Date().toISOString() }));
    return true;
  } catch {
    return false;
  }
}

/** CV iniziati e non conclusi, per «Riprendi da…» della Home. Vuoto se non c'è nulla o se è tutto completato. */
export function cvPending(): { id: string; title: string; detail: string; when?: string; target?: string }[] {
  const p = readProgress();
  if (!p || p.done >= p.total) return [];
  return [{ id: 'cv', title: 'CV da completare', detail: `${p.done} di ${p.total} sezioni completate`, when: p.updated, target: p.ref }];
}
