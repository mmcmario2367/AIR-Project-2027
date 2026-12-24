/* Lettura di un CV con Claude. Il browser parla solo con il nostro server, che custodisce la chiave API.
   La risposta non viene presa per buona: nomi, livelli e date si ricontrollano qui con le liste validate. */
import { voceInLista } from '../archivio';
import { SEZIONE, completa, erroreAnno } from '../campi';
import { chiave, pulisci } from '../testo';
import { SEZIONI, nuovoId, type Liste, type Sezione, type Voce } from '../tipi';
import { riconosci, type Estratto, type Trovata } from './estrai';

export interface RichiestaAi { righe: string[]; liste: Record<string, string[]> }
type VoceAi = Record<string, string> & { righe: number[] };
export type RispostaAi = { nome: string; ruolo: string; sintesi: string; righeIntestazione: number[] } & Record<Sezione, VoceAi[]>;

/** Email, telefoni e codice fiscale non servono a leggere il CV: si tolgono prima dell'invio. */
export const senzaContatti = (r: string) => r
  .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email]')
  .replace(/\b[A-Z]{6}\d{2}[A-EHLMPR-T]\d{2}[A-Z]\d{3}[A-Z]\b/gi, '[codice fiscale]')
  .replace(/(?:\+|\b00)\d{2}[\s./-]?\d(?:[\s./-]?\d){6,11}\b/g, '[telefono]')
  .replace(/\b(tel|telefono|cell|cellulare|mobile|phone)(\b[.:\s\t]*)\d(?:[\s./-]?\d){6,11}\b/gi, '$1$2[telefono]');

/** I nomi dei clienti non si inviano: sono riservati e il confronto si fa nel browser. */
export function richiestaAi(righe: string[], liste: Liste): RichiestaAi {
  const nomi = Object.fromEntries((['tecniche', 'soft', 'lingue', 'certificazioni', 'ruoli', 'settori', 'istruzione'] as const).map(k => [k, liste[k].map(v => v.nome)]));
  return { righe: righe.map(senzaContatti), liste: { ...nomi, livelliLingua: liste.livelliLingua, livelliIstruzione: liste.livelliIstruzione } };
}

/** Con Copilot le liste lunghe non sono state inviate: «cerca» prova a ricondurre ogni nome alla lista. */
export function daAi(risposta: RispostaAi, righe: string[], liste: Liste, cerca = false): Estratto {
  const trovate: Trovata[] = [], presenti = new Set<string>(), usate = new Set(risposta.righeIntestazione);
  for (const sezione of SEZIONI) for (const v of risposta[sezione]) {
    const note: string[] = [];
    let voce = { id: nuovoId() } as Voce;
    for (const c of SEZIONE[sezione].campi) {
      let x = c.tipo === 'lungo' ? (v[c.k] ?? '').trim() : pulisci(v[c.k]);
      if (c.tipo === 'data' && !/^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/.test(x)) x = '';
      if (c.tipo === 'anno' && erroreAnno(x)) x = '';
      if (c.tipo === 'scelta') x = c.scelte!(liste).find(s => chiave(s) === chiave(x)) ?? '';
      voce[c.k] = c.k === 'voce' ? x.slice(0, 160) : x;
    }
    if (!voce.voce) continue;
    if (cerca && !voceInLista(liste, SEZIONE[sezione].lista, voce.voce, voce.livello)) {
      const v = riconosci(voce.voce, liste, SEZIONE[sezione].lista, voce.livello);
      if (v) { note.push(`Nel CV è scritto «${voce.voce}».`); voce.voce = v.nome; }
    }
    if (sezione === 'certificazioni') voce.ente = pulisci(v.ente);
    if (sezione === 'esperienze') voce.cliente = pulisci(v.cliente);
    voce = completa(sezione, voce, liste);
    v.righe.forEach(n => usate.add(n));
    const doppia = [sezione, chiave(voce.voce), sezione === 'istruzione' ? voce.livello : sezione === 'esperienze' ? voce.dal + chiave(voce.azienda) : ''].join('|');
    if (presenti.has(doppia)) continue;
    presenti.add(doppia);
    const origine = v.righe.slice(0, 3).map(n => righe[n - 1]).filter(Boolean).join(' · ');
    if (!origine) note.push('L’AI non ha indicato la riga del documento: verifica che la voce ci sia davvero.');
    const inLista = !!voceInLista(liste, SEZIONE[sezione].lista, voce.voce, sezione === 'istruzione' ? voce.livello : undefined);
    trovate.push({ sezione, voce, inLista, origine: origine || voce.voce, ...(note.length && { nota: note.join(' ') }) });
  }
  return { nome: pulisci(risposta.nome), ruolo: pulisci(risposta.ruolo), sintesi: risposta.sintesi.trim(), trovate, righe, nonUsate: righe.filter((r, i) => !usate.has(i + 1) && r.length > 2) };
}
