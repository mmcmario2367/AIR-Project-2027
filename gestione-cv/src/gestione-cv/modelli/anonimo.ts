/* CV anonimo: iniziali, oppure nome e iniziale del cognome, senza email e senza altri riferimenti alla persona nei testi. */
import { senzaContatti } from '../lettura/leggiConAi';
import { chiave, pulisci } from '../testo';
import type { DocumentoCv } from '../tipi';

const PARTICELLA = /^(d[aei]|del|della|dello|dell'|dei|degli|dal|dalla|dall'|lo|la|li|van|von|der|den|mc|mac|el|al|san|santa)$/;
const parole = (s: string) => pulisci(s).split(' ').filter(Boolean);
const iniziale = (s: string) => `${s[0].toLocaleUpperCase('it')}.`;

function dividi(nome: string): { nomi: string[]; cognome: string[] } {
  const p = parole(nome);
  if (p.length < 2) return { nomi: p, cognome: [] };
  const particella = p.findIndex((x, i) => i > 0 && i < p.length - 1 && PARTICELLA.test(chiave(x)));
  const da = particella > 0 ? particella : p.length - 1;
  return { nomi: p.slice(0, da), cognome: p.slice(da) };
}
export type Stile = 'iniziali' | 'nome';
/** «Camilla Lombardi» diventa «CL» oppure «Camilla L.»; «Anna Maria De Luca» «AMD» oppure «Anna Maria D.». Con più di due parole è una proposta, che si può correggere. */
export function nomeAnonimo(nome: string, stile: Stile = 'iniziali'): string {
  const { nomi, cognome } = dividi(nome);
  if (stile === 'iniziali') return [...nomi, ...cognome.slice(0, 1)].map(x => x[0].toLocaleUpperCase('it')).join('');
  return [...nomi, ...cognome.slice(0, 1).map(iniziale)].join(' ');
}

const sicura = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const intera = (s: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${s})(?![\\p{L}\\p{N}])`, 'gu');
/** Come è scritto, tutto maiuscolo o con le sole iniziali maiuscole: «marchi» in una frase non è il cognome Marchi. */
const forme = (s: string) => [...new Set([s, s.toLocaleUpperCase('it'), s.toLocaleLowerCase('it').replace(/(?<!\p{L})\p{L}/gu, x => x.toLocaleUpperCase('it'))])].map(f => sicura(f).replace(/ /g, '\\s+')).join('|');

/** Le parole del nome che non compaiono più in quello mostrato. */
function nascoste(nome: string, mostrato: string): string[] {
  const visibili = new Set(parole(mostrato).map(chiave));
  return parole(nome).filter(x => !visibili.has(chiave(x)));
}

export function anonimizza(cv: DocumentoCv, mostrato = nomeAnonimo(cv.nome)): DocumentoCv {
  const nome = pulisci(mostrato), via = nascoste(cv.nome, nome), { nomi, cognome } = dividi(cv.nome);
  const breve = parole(nome).at(-1)?.endsWith('.') ? parole(nome).at(-1)! : nome;
  // Prima il nome completo, in entrambi gli ordini; poi il cognome da solo.
  const regole: [RegExp, string][] = !via.length ? [] : [
    [intera([[...nomi, ...cognome], [...cognome, ...nomi]].map(x => forme(x.join(' '))).join('|')), nome],
    [intera(forme((cognome.some(x => via.includes(x)) ? cognome : via).join(' '))), breve],
    ...via.filter(x => x.length > 2 && !PARTICELLA.test(chiave(x))).map((x): [RegExp, string] => [intera(forme(x)), breve])
  ];
  const togli = (s: string, quante = regole.length) => regole.slice(0, quante).reduce((t, [r, con]) => t.replace(r, () => con), s).replace(/\.\.(?!\.)/g, '.');
  const testo = (s: string) => togli(senzaContatti(s).replace(/(?:https?:\/\/|www\.)\S+|\b(?:linkedin|github)\.com\/\S+/gi, '[link]'));
  return {
    ...cv, nome, email: '', ruolo: testo(cv.ruolo), sintesi: testo(cv.sintesi),
    // In aziende, clienti e istituti si toglie solo il nome completo: «Villa» o «Costa» possono far parte di una denominazione.
    esperienze: cv.esperienze.map(e => ({ ...e, azienda: togli(e.azienda, 1), cliente: togli(e.cliente, 1), descrizione: testo(e.descrizione) })),
    istruzione: cv.istruzione.map(t => ({ ...t, istituto: togli(t.istituto, 1) }))
  };
}

/** Aziende, clienti e istituti che contengono ancora il cognome: va deciso da chi scarica il CV. */
export function daControllare(originale: DocumentoCv, anonimo: DocumentoCv): string[] {
  const via = nascoste(originale.nome, anonimo.nome).filter(x => x.length > 2 && !PARTICELLA.test(chiave(x)));
  if (!via.length) return [];
  const cerca = new RegExp(via.map(x => intera(sicura(chiave(x))).source).join('|'), 'u');
  return [...new Set([...anonimo.esperienze.flatMap(e => [e.azienda, e.cliente]), ...anonimo.istruzione.map(t => t.istituto)])].filter(x => x && cerca.test(chiave(x)));
}
