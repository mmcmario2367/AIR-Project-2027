/* Calcoli sul self-assessment: ore annue, completezza, confronto con il diario e segnalazioni per i consulenti. */
import type { Attivita, Frequenza, Processo, VoceDiario } from './tipi';

/** Occorrenze l'anno per ogni periodo: 220 giorni lavorativi, 46 settimane lavorative. */
export const PER_ANNO: Record<Exclude<Frequenza, ''>, number> = { giorno: 220, settimana: 46, mese: 12, trimestre: 4, anno: 1 };
export const ORE_FTE = 1650;
export const FREQUENZE: [Exclude<Frequenza, ''>, string][] = [['giorno', 'al giorno'], ['settimana', 'alla settimana'], ['mese', 'al mese'], ['trimestre', 'al trimestre'], ['anno', "all'anno"]];

export const occorrenzeAnno = (a: Attivita) => (a.volume == null || !a.frequenza ? null : a.volume * PER_ANNO[a.frequenza]);
export const oreAnnue = (a: Attivita) => {
  const n = occorrenzeAnno(a);
  return n == null || a.minuti == null ? null : (a.minuti * n) / 60;
};
export const oreProcesso = (p: Processo) => p.attivita.reduce((s, a) => s + (oreAnnue(a) ?? 0), 0);

/** Campi indispensabili per calcolare il tempo; gli altri migliorano l'analisi ma non bloccano. */
export const mancanti = (a: Attivita) => [
  !a.nome && 'nome', a.minuti == null && 'tempo', a.volume == null && 'volume', !a.frequenza && 'frequenza', !a.automazione && 'automazione'
].filter(Boolean) as string[];
export const completezza = (p: Processo) => {
  if (!p.attivita.length) return 0;
  const campi = p.attivita.length * 5;
  return Math.round(100 * (campi - p.attivita.reduce((s, a) => s + mancanti(a).length, 0)) / campi);
};

export interface Misura { pratiche: number; minutiMedi: number; scarto: number | null }
/** Tempo medio per pratica registrato nel diario e scarto rispetto alla stima. */
export function misura(a: Attivita, diario: VoceDiario[]): Misura | null {
  const voci = diario.filter(d => d.attivita === a.id);
  const pratiche = voci.reduce((s, d) => s + d.quantita, 0);
  if (!pratiche) return null;
  const minutiMedi = voci.reduce((s, d) => s + d.minuti, 0) / pratiche;
  return { pratiche, minutiMedi, scarto: a.minuti ? (minutiMedi - a.minuti) / a.minuti : null };
}

export type Gravita = 'alta' | 'media';
export interface Segnalazione { processo: Processo; attivita?: Attivita; gravita: Gravita; testo: string }

/** Controlli che sostituiscono le domande di verifica di un'intervista. */
export function segnalazioni(processi: Processo[], diario: VoceDiario[]): Segnalazione[] {
  const out: Segnalazione[] = [];
  for (const p of processi) {
    if (p.stato === 'da chiarire') out.push({ processo: p, gravita: 'media', testo: 'In attesa di risposta del compilatore.' });
    const visti = new Map<string, number>();
    for (const a of p.attivita) {
      const ore = oreAnnue(a), m = misura(a, diario), manca = mancanti(a);
      if (ore != null && ore > ORE_FTE) out.push({ processo: p, attivita: a, gravita: 'alta', testo: `${fmt(ore)} ore l'anno su una sola attività, più di un FTE: controlla tempo, volume e frequenza.` });
      if (a.minuti != null && a.minuti > 480 && a.frequenza === 'giorno') out.push({ processo: p, attivita: a, gravita: 'alta', testo: `${fmt(a.minuti)} minuti per occorrenza su un'attività giornaliera: più di una giornata di lavoro.` });
      if (a.minuti === 0 || a.volume === 0) out.push({ processo: p, attivita: a, gravita: 'media', testo: 'Tempo o volume uguale a zero.' });
      if (manca.length && p.stato !== 'in compilazione' && p.stato !== 'da compilare') out.push({ processo: p, attivita: a, gravita: 'media', testo: `Inviato senza: ${manca.join(', ')}.` });
      if (m?.scarto != null && Math.abs(m.scarto) >= 0.3) out.push({ processo: p, attivita: a, gravita: 'media', testo: `Il diario dà ${fmt(m.minutiMedi)} minuti a pratica su ${fmt(m.pratiche)} pratiche, contro i ${fmt(a.minuti ?? 0)} stimati (${m.scarto > 0 ? '+' : ''}${Math.round(m.scarto * 100)}%).` });
      if ((a.rilavorazioni ?? 0) >= 30) out.push({ processo: p, attivita: a, gravita: 'media', testo: `Rilavorazioni al ${fmt(a.rilavorazioni ?? 0)}%: possibile problema di qualità a monte.` });
      const k = a.nome.trim().toLowerCase();
      if (k) visti.set(k, (visti.get(k) ?? 0) + 1);
    }
    for (const [k, n] of visti) if (n > 1) out.push({ processo: p, gravita: 'media', testo: `Attività ripetuta ${n} volte: «${k}».` });
  }
  return out.sort((a, b) => (a.gravita === b.gravita ? 0 : a.gravita === 'alta' ? -1 : 1));
}

/** Attività che si prestano a un use case: manuali o parziali, con tempo rilevante o molte rilavorazioni. */
export const candidata = (a: Attivita) => a.automazione !== 'automatica' && ((oreAnnue(a) ?? 0) >= 50 || (a.rilavorazioni ?? 0) >= 20);

/** Numero all'italiana con il punto delle migliaia anche sotto 10.000, uguale in tutti i browser. */
export function fmt(n: number, dec = 0) {
  const f = 10 ** dec, v = Math.round(Math.abs(n) * f) / f;
  const [int, frac] = v.toFixed(dec).split('.');
  const conDec = frac && Number(frac) ? ',' + frac.replace(/0+$/, '') : '';
  return (n < 0 && v ? '-' : '') + int.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + conDec;
}
export const fte = (ore: number) => (Math.round((ore / ORE_FTE) * 100) / 100).toFixed(2).replace('.', ',');
