/* Chi vede che cosa. Le stesse regole andranno applicate ai permessi di SharePoint: qui guidano le pagine, non proteggono i dati. */
import type { Persona } from './tipi';

export type RuoloApp = 'dipendente' | 'responsabile' | 'hr';

const uguale = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const trovaPersona = (persone: Persona[], email: string) => persone.find(p => uguale(p.email, email));

/** Tutte le persone sotto un responsabile, a ogni livello. Regge anche una gerarchia che torna su sé stessa. */
export function areaDi(persone: Persona[], email: string): Persona[] {
  const riporti = new Map<string, Persona[]>();
  for (const p of persone) if (p.responsabile) {
    const k = p.responsabile.toLowerCase();
    riporti.set(k, [...(riporti.get(k) ?? []), p]);
  }
  const viste = new Set([email.toLowerCase()]);
  const area: Persona[] = [], coda = [email.toLowerCase()];
  while (coda.length) for (const p of riporti.get(coda.shift()!) ?? []) {
    const k = p.email.toLowerCase();
    if (viste.has(k)) continue;
    viste.add(k);
    area.push(p);
    coda.push(k);
  }
  return area;
}

export function ruoloDi(persone: Persona[], email: string): RuoloApp {
  if (trovaPersona(persone, email)?.hr) return 'hr';
  return persone.some(p => p.responsabile && uguale(p.responsabile, email)) ? 'responsabile' : 'dipendente';
}

/** Sé stessi, più la propria area per un responsabile e tutti per HR. */
export function visibiliA(persone: Persona[], email: string): Persona[] {
  const io = trovaPersona(persone, email);
  if (!io) return [];
  return io.hr ? persone : [io, ...areaDi(persone, email)];
}
export const puoVedere = (persone: Persona[], chi: string, email: string) => visibiliA(persone, chi).some(p => uguale(p.email, email));
/** Solo l'interessato modifica il proprio profilo: né HR né il responsabile. */
export const puoModificare = (chi: string, email: string) => uguale(chi, email);
