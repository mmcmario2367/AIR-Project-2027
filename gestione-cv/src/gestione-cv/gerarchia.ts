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

/** HR e le figure apicali con visibilità completa (es. CEO e Director). */
export function vedeTutti(persone: Persona[], email: string): boolean {
  const io = trovaPersona(persone, email);
  return !!io && (!!io.hr || io.visibilita === 'completa');
}

export function ruoloDi(persone: Persona[], email: string): RuoloApp {
  if (trovaPersona(persone, email)?.hr) return 'hr';
  return vedeTutti(persone, email) || persone.some(p => p.responsabile && uguale(p.responsabile, email)) ? 'responsabile' : 'dipendente';
}

/** Cono di visibilità: sé stessi, più tutti i livelli sotto di sé per un responsabile e l'intera azienda per chi ha visibilità completa. */
export function visibiliA(persone: Persona[], email: string): Persona[] {
  const io = trovaPersona(persone, email);
  if (!io) return [];
  return vedeTutti(persone, email) ? persone : [io, ...areaDi(persone, email)];
}
export const puoVedere = (persone: Persona[], chi: string, email: string) => visibiliA(persone, chi).some(p => uguale(p.email, email));
/** Solo l'interessato modifica il proprio profilo: né HR né il responsabile. */
export const puoModificare = (chi: string, email: string) => uguale(chi, email);

/* Organigramma */

export interface Nodo { chiave: string; nome: string; livello: number }
const percorso = (p: Persona, fino: number) => p.org.slice(0, fino).join(' > ');
/** Nodi in cui c'è almeno una delle persone indicate, in ordine di albero. */
export function nodiOrg(persone: Persona[]): Nodo[] {
  const nodi = new Map<string, Nodo>();
  for (const p of persone) p.org.forEach((nome, livello) => nodi.set(percorso(p, livello + 1), { chiave: percorso(p, livello + 1), nome, livello }));
  return [...nodi.values()].sort((a, b) => a.chiave.localeCompare(b.chiave, 'it'));
}
export const inNodo = (p: Persona | undefined, chiave: string) => !!p && p.org.some((_, i) => percorso(p, i + 1) === chiave);
