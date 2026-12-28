/* Voci del menu, gruppi e ruoli che le vedono. */
import { archivioAvviato, convalideInAttesa, inAttesa, leggiStato, profiliVisibili, rinnoviInCoda, useArchivio } from './archivio';
import { daSollecitare } from './solleciti';
import { ruoloDi, type RuoloApp } from './gerarchia';

export type CvView = 'profilo' | 'competenze' | 'lingue' | 'certificazioni' | 'esperienze' | 'istruzione' | 'carica' | 'converti' | 'estrazione' | 'persone' | 'cruscotto' | 'solleciti' | 'richieste' | 'rinnovi' | 'liste' | 'modelli' | 'accessi';
export interface CvItem { key: CvView; label: string; icon: string; ruoli?: RuoloApp[]; count?: string }

export const CV_LABEL = 'Gestione CV';
export const CV_ICON = 'M6 3h9l4 4v14H6zM15 3v4h4M10.5 10a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6zM8.5 17.5c.4-1.3 1.1-1.9 2-1.9s1.6.6 2 1.9M15 12h1.5M15 16h1.5';
const ALTRI: RuoloApp[] = ['responsabile', 'hr'], HR: RuoloApp[] = ['hr'];
export const CV_ITEMS: CvItem[] = [
  { key: 'profilo', label: 'Il mio profilo', icon: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4.5 20.5c.8-3.8 3.6-6 7.5-6s6.7 2.2 7.5 6' },
  { key: 'competenze', label: 'Competenze', icon: 'M12 3l8.5 4.5L12 12 3.5 7.5zM3.5 12l8.5 4.5 8.5-4.5M3.5 16.5L12 21l8.5-4.5' },
  { key: 'esperienze', label: 'Esperienze', icon: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18' },
  { key: 'istruzione', label: 'Istruzione', icon: 'M12 4.5L22 9.5l-10 5-10-5zM6 11.8V17c3 2.6 9 2.6 12 0v-5.2' },
  { key: 'lingue', label: 'Lingue', icon: 'M4 5h16v11h-8l-5 4v-4H4zM8 9h8M8 12h5' },
  { key: 'certificazioni', label: 'Certificazioni', icon: 'M12 2.5l8 4.6v9.8l-8 4.6-8-4.6V7.1zM8.5 12l2.5 2.5 4.5-5' },
  { key: 'carica', label: 'Aggiorna da un CV', icon: 'M12 15V4M7.5 8.5L12 4l4.5 4.5M4 20h16' },
  { key: 'converti', label: 'Converti un CV', icon: 'M4 8h13M13.5 4.5L17 8l-3.5 3.5M20 16H7M10.5 12.5L7 16l3.5 3.5' },
  { key: 'estrazione', label: 'Estrai il mio CV', icon: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M4 20h16' },
  { key: 'persone', label: 'CV delle persone', icon: 'M9 5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM2.5 19.5c.6-3.2 3-5 6.5-5s5.9 1.8 6.5 5M16 5.5a3.2 3.2 0 010 6M18 14.8c2 .7 3.2 2.3 3.5 4.7', ruoli: ALTRI },
  { key: 'cruscotto', label: 'Cruscotto', icon: 'M4 20V10M10 20V4M16 20v-7M21 20H3', ruoli: ALTRI },
  { key: 'solleciti', label: 'CV da aggiornare', icon: 'M6 9.5a6 6 0 0112 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5M10 19.5a2.2 2.2 0 004 0', ruoli: HR },
  { key: 'richieste', label: 'Richieste in attesa', icon: 'M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17zM12 7.5V12l3 2', ruoli: HR },
  { key: 'rinnovi', label: 'Rinnovi da gestire', icon: 'M19.5 12a7.5 7.5 0 01-13.4 4.6M4.5 12a7.5 7.5 0 0113.4-4.6M18.5 3.5v4.2h-4.2M5.5 20.5v-4.2h4.2', ruoli: HR },
  { key: 'liste', label: 'Liste validate', icon: 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1', ruoli: HR },
  { key: 'modelli', label: 'Modelli di CV', icon: 'M4 4h16v16H4zM4 9h16M9 9v11', ruoli: HR },
  { key: 'accessi', label: 'Visibilità dei CV', icon: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 100 6 3 3 0 000-6z', ruoli: HR }
];
export const CV_GROUPS: [title: string, keys: string[]][] = [
  ['Il mio CV', ['profilo', 'competenze', 'esperienze', 'istruzione', 'lingue', 'certificazioni']],
  ['Documenti', ['carica', 'converti', 'estrazione']],
  ['Persone', ['persone', 'cruscotto', 'solleciti']],
  ['Gestione HR', ['richieste', 'rinnovi', 'liste', 'modelli', 'accessi']]
];

/** Voci visibili a un utente. Finché l'archivio non è letto, il ruolo non è noto e restano solo quelle di tutti. */
export function vociPer(email: string): CvItem[] {
  const ruolo = archivioAvviato() ? ruoloDi(leggiStato().persone, email) : 'dipendente';
  return CV_ITEMS.filter(i => !i.ruoli || i.ruoli.includes(ruolo)).map(i => {
    const n = i.key === 'richieste' ? inAttesa() + convalideInAttesa() : i.key === 'rinnovi' ? rinnoviInCoda() : i.key === 'solleciti' ? profiliVisibili(email).filter(p => daSollecitare(p)).length : 0;
    return n ? { ...i, count: String(n) } : i;
  });
}
/** Da usare nel portale al posto di CV_ITEMS: si aggiorna quando cambiano ruolo e richieste. */
export function useCvItems(email: string): CvItem[] {
  useArchivio();
  return vociPer(email);
}
