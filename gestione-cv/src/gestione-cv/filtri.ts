/* Filtri concatenabili sui CV delle persone: una persona resta in elenco se soddisfa tutte le condizioni. */
import { anniDiEsperienza } from './conteggi';
import { areaDi, inNodo, trovaPersona } from './gerarchia';
import { LIVELLI_COMPETENZA, type Liste, type Persona, type Profilo } from './tipi';

export type TipoFiltro = 'area' | 'responsabile' | 'ruolo' | 'tecniche' | 'soft' | 'lingue' | 'certificazioni' | 'settore' | 'anni' | 'istruzione';
export interface Filtro { id: number; tipo: TipoFiltro; valore: string; minimo: string }
export const TIPI_FILTRO: [TipoFiltro, string][] = [
  ['area', 'Area organizzativa'], ['responsabile', 'Responsabile'], ['ruolo', 'Ruolo'], ['tecniche', 'Competenza tecnica'], ['soft', 'Soft skill'], ['lingue', 'Lingua'],
  ['certificazioni', 'Certificazione'], ['settore', 'Settore di esperienza'], ['anni', 'Anni di esperienza'], ['istruzione', 'Titolo di studio']
];
export const ANNI = ['1', '2', '3', '5', '8', '10', '15', '20'];
export const livelliFiltro = (t: TipoFiltro, liste: Liste) => (t === 'tecniche' ? LIVELLI_COMPETENZA : t === 'lingue' ? liste.livelliLingua : []);

const valoriDi = (t: TipoFiltro, p: Profilo): string[] =>
  t === 'ruolo' ? [p.ruolo, ...p.esperienze.filter(e => !e.al).map(e => e.voce)] : t === 'settore' ? p.esperienze.map(e => e.settore)
    : t === 'tecniche' || t === 'soft' || t === 'lingue' || t === 'certificazioni' || t === 'istruzione' ? p[t].map(v => v.voce) : [];
/** Solo i valori presenti nei CV visibili: un filtro non porta mai a un elenco vuoto per un valore che nessuno ha. */
export const valoriFiltro = (t: TipoFiltro, profili: Profilo[]) => [...new Set(profili.flatMap(p => valoriDi(t, p)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it'));

export function passa(f: Filtro, p: Profilo, persone: Persona[], liste: Liste): boolean {
  if (!f.valore) return true;
  if (f.tipo === 'area') return inNodo(trovaPersona(persone, p.email), f.valore);
  if (f.tipo === 'responsabile') return p.email === f.valore || areaDi(persone, f.valore).some(x => x.email === p.email);
  if (f.tipo === 'anni') return anniDiEsperienza(p.esperienze) >= Number(f.valore);
  if ((f.tipo === 'tecniche' || f.tipo === 'lingue') && f.minimo) {
    const scala = livelliFiltro(f.tipo, liste), soglia = scala.indexOf(f.minimo);
    return p[f.tipo].some(v => v.voce === f.valore && scala.indexOf(v.livello) >= soglia);
  }
  return valoriDi(f.tipo, p).includes(f.valore);
}
