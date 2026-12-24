/* Conteggi del cruscotto: quante persone hanno una competenza, una lingua, un'esperienza. */
import { LIVELLI_COMPETENZA, type Esperienza, type Liste, type Profilo } from './tipi';

export type Tema = 'tecniche' | 'lingue' | 'esperienze' | 'certificazioni';
export type TaglioEsperienze = 'ruolo' | 'settore' | 'anni';
export interface Conteggio { nome: string; email: string[] }

export const livelliDi = (tema: Tema, liste: Liste) => (tema === 'tecniche' ? LIVELLI_COMPETENZA : tema === 'lingue' ? liste.livelliLingua : []);

const mese = (d: string, fine: boolean) => { const [a, m] = d.split('-').map(Number); return a * 12 + (m ? m - 1 : fine ? 11 : 0); };
/** Anni di lavoro complessivi: i periodi sovrapposti si contano una volta sola. */
export function anniDiEsperienza(esperienze: Esperienza[], adesso = new Date()): number {
  const ora = adesso.getFullYear() * 12 + adesso.getMonth();
  const tratti = esperienze.filter(e => e.dal).map(e => [mese(e.dal, false), Math.min(e.al ? mese(e.al, true) : ora, ora) + 1]).sort((a, b) => a[0] - b[0]);
  let totale = 0, fino = -Infinity;
  for (const [da, a] of tratti) { totale += Math.max(0, a - Math.max(da, fino)); fino = Math.max(fino, a); }
  return totale / 12;
}
export const FASCE: [nome: string, da: number][] = [['Oltre 10 anni', 10], ['Da 5 a 10 anni', 5], ['Da 2 a 5 anni', 2], ['Meno di 2 anni', 0]];

/** Ogni persona conta una volta per voce. Con un livello minimo restano fuori le voci senza livello. */
export function conta(profili: Profilo[], liste: Liste, tema: Tema, { minimo = '', taglio = 'ruolo' as TaglioEsperienze } = {}): Conteggio[] {
  const gruppi = new Map<string, Set<string>>();
  const metti = (nome: string, p: Profilo) => { if (nome) gruppi.set(nome, (gruppi.get(nome) ?? new Set()).add(p.email)); };
  const scala = livelliDi(tema, liste), soglia = scala.indexOf(minimo);
  for (const p of profili) {
    if (tema === 'esperienze') {
      if (taglio === 'anni') { if (p.esperienze.length) { const a = anniDiEsperienza(p.esperienze); metti(FASCE.find(f => a >= f[1])![0], p); } }
      else p.esperienze.forEach(e => metti(taglio === 'ruolo' ? e.voce : e.settore, p));
    } else if (tema === 'certificazioni') p.certificazioni.forEach(c => metti(c.voce, p));
    else p[tema].forEach(v => { if (soglia < 0 || scala.indexOf(v.livello) >= soglia) metti(v.voce, p); });
  }
  const righe = [...gruppi].map(([nome, email]) => ({ nome, email: [...email] }));
  if (tema === 'esperienze' && taglio === 'anni') return FASCE.map(([nome]) => righe.find(r => r.nome === nome) ?? { nome, email: [] });
  return righe.sort((a, b) => b.email.length - a.email.length || a.nome.localeCompare(b.nome, 'it'));
}

/** Persone con una certificazione che scade entro i giorni indicati. */
export function inScadenza(profili: Profilo[], giorni = 90, adesso = new Date()): string[] {
  const chiaveMese = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const da = chiaveMese(adesso), a = chiaveMese(new Date(adesso.getTime() + giorni * 864e5));
  return profili.filter(p => p.certificazioni.some(c => { const s = c.scadenza.length === 4 ? `${c.scadenza}-12` : c.scadenza; return s && s >= da && s <= a; })).map(p => p.email);
}
