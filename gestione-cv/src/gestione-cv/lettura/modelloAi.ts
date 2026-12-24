/* Modello AI scelto dall'utente: vale per la lettura dei CV e per l'adattamento dei modelli. Resta in memoria fino alla chiusura della pagina. */
import { useSyncExternalStore } from 'react';

export type ModelloAi = 'claude' | 'copilot' | 'regole';
export const MODELLI_AI: [ModelloAi, string][] = [['regole', 'Nessun modello'], ['copilot', 'Copilot 365'], ['claude', 'Claude']];

let scelto: ModelloAi | null = null;
const ascoltatori = new Set<() => void>();
export const scegliModelloAi = (m: ModelloAi) => { scelto = m; ascoltatori.forEach(f => f()); };
/** Senza una scelta si usa Claude, se è collegato. */
export function useModelloAi(claude: boolean): ModelloAi {
  const s = useSyncExternalStore(f => { ascoltatori.add(f); return () => ascoltatori.delete(f); }, () => scelto);
  return !claude && s !== 'copilot' ? 'regole' : s ?? 'claude';
}
