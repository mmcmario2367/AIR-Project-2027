/* Passaggio da Microsoft 365 Copilot senza collegamento diretto: l'applicazione prepara la richiesta, la persona la incolla in Copilot e riporta la risposta.
   Il collegamento automatico richiede licenza Copilot per ogni utente e un'applicazione autorizzata dall'IT: quando ci sarà, basterà fornire «chiediAi». */
import { SEZIONI, type Liste, type Sezione } from '../tipi';
import type { RichiestaModello } from '../modelli/prepara';
import type { RispostaAi } from './leggiConAi';
import { senzaContatti } from './leggiConAi';
import istruzioni from './istruzioni.json';

export const COPILOT = 'https://m365.cloud.microsoft/chat';
const CHIUSA = 'Rispondi solo con il JSON, in un blocco di codice, senza commenti prima o dopo e senza abbreviare.';

const CAMPI: Record<Sezione, string[]> = {
  tecniche: ['voce', 'livello'], soft: ['voce'], lingue: ['voce', 'livello'], certificazioni: ['voce', 'ente', 'conseguita', 'scadenza'],
  esperienze: ['voce', 'azienda', 'settore', 'cliente', 'dal', 'al', 'descrizione'], istruzione: ['voce', 'livello', 'istituto', 'anno']
};
const FORMA = JSON.stringify({ nome: '', ruolo: '', sintesi: '', righeIntestazione: [1], ...Object.fromEntries(SEZIONI.map(s => [s, [{ ...Object.fromEntries(CAMPI[s].map(c => [c, ''])), righe: [1] }]])) });

/** Le liste lunghe non si allegano: supererebbero lo spazio di un messaggio. Il confronto si fa poi nell'applicazione. */
export function richiestaCopilot(righe: string[], liste: Liste): string {
  return [
    istruzioni.cv,
    'In questa richiesta trovi solo le liste brevi. Per competenze, soft skill, certificazioni, ruoli e titoli di studio usa le parole del CV.',
    `Settori: ${liste.settori.map(s => s.nome).join('; ')}`, `Livelli di lingua: ${liste.livelliLingua.join('; ')}`, `Livelli di istruzione: ${liste.livelliIstruzione.join('; ')}`,
    `${CHIUSA} Forma da rispettare, con un elemento per ogni voce trovata ed elenchi vuoti dove non c'è nulla:\n${FORMA}`,
    `<cv>\n${righe.map((r, i) => `${i + 1}. ${senzaContatti(r)}`).join('\n')}\n</cv>`
  ].join('\n\n');
}
export const richiestaModelloCopilot = (r: RichiestaModello): string => [
  istruzioni.modello, `${CHIUSA} Forma da rispettare:\n{"modifiche":[{"id":"","azione":"scrivi","testo":""}],"note":""}`,
  `<documento>\n${r.paragrafi.join('\n')}\n</documento>`, ...(r.precedenti ? [`Il tentativo precedente aveva questi problemi, correggilo e riscrivi l'elenco completo:\n${r.precedenti}`] : [])
].join('\n\n');

/** Legge il JSON anche se è accompagnato da altro testo. */
export function leggiJson(testo: string): Record<string, unknown> {
  const da = testo.indexOf('{'), a = testo.lastIndexOf('}');
  if (da < 0 || a < da) throw new Error('Nella risposta non trovo i dati attesi: copia tutta la risposta di Copilot, compreso il blocco di codice.');
  for (const t of [testo.slice(da, a + 1), testo.slice(da, a + 1).replace(/[“”]/g, '"').replace(/\u00a0/g, ' ')]) try { const v = JSON.parse(t); if (v && typeof v === 'object') return v; } catch { /* si prova la forma successiva */ }
  throw new Error('La risposta è incompleta o modificata: chiedi a Copilot di riscrivere il JSON per intero, poi copiala di nuovo.');
}
const stringa = (x: unknown) => (typeof x === 'string' || typeof x === 'number' ? String(x) : '');
const numeri = (x: unknown) => (Array.isArray(x) ? x.map(Number).filter(Number.isInteger) : []);
export function rispostaDaTesto(testo: string): RispostaAi {
  const v = leggiJson(testo);
  if (!SEZIONI.some(s => Array.isArray(v[s]))) throw new Error('La risposta non contiene le sezioni di un CV: controlla di aver copiato quella giusta.');
  const voci = (s: Sezione) => (Array.isArray(v[s]) ? v[s] as unknown[] : []).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map(x => ({ ...Object.fromEntries(CAMPI[s].map(c => [c, stringa(x[c])])), righe: numeri(x.righe) }));
  return { nome: stringa(v.nome), ruolo: stringa(v.ruolo), sintesi: stringa(v.sintesi), righeIntestazione: numeri(v.righeIntestazione), ...Object.fromEntries(SEZIONI.map(s => [s, voci(s)])) } as unknown as RispostaAi;
}
