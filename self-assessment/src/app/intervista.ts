/* Intervista guidata: una domanda alla volta, con risposte rapide, costruisce le attività del processo.
   Funziona senza Claude; le risposte libere vengono interpretate con regole semplici (tempi, volumi, periodi). */
import { fmt } from './calcoli';
import type { Attivita, Frequenza, Processo } from './tipi';

export interface Messaggio { da: 'io' | 'sa'; testo: string }
export type Campo = 'avvio' | 'nome' | 'chi' | 'ruolo' | 'tempo' | 'volume' | 'periodo' | 'automazione' | 'sistemi' | 'problemi' | 'prossimo' | 'fine' | 'chiuso';
export interface Turno { campo: Campo; att?: string }
export interface Domanda { testo: string; scelte: string[] }

export const nuovaAttivita = (nome = ''): Attivita => ({ id: 'a-' + Math.random().toString(16).slice(2, 12), nome, descrizione: '', chi: '', minuti: null, volume: null, frequenza: '', sistemi: '', automazione: '', criticita: '', rilavorazioni: null, problemi: '', idee: '' });

const SEQUENZA: Campo[] = ['nome', 'chi', 'tempo', 'volume', 'automazione', 'sistemi', 'problemi'];
const pieno = (a: Attivita, c: Campo) => {
  switch (c) {
    case 'nome': return !!a.nome;
    case 'chi': return !!a.chi;
    case 'tempo': return a.minuti != null;
    case 'volume': return a.volume != null && !!a.frequenza;
    case 'automazione': return !!a.automazione;
    case 'sistemi': return !!a.sistemi;
    case 'problemi': return !!a.problemi || a.rilavorazioni != null;
    default: return true;
  }
};
const OBBLIGATORI: Campo[] = ['nome', 'tempo', 'volume', 'automazione'];

/** Il campo che segue `da` per l'attività, saltando quelli già compilati. */
function dopo(a: Attivita, da: Campo | null): Turno {
  const i = da ? SEQUENZA.indexOf(da) : -1;
  for (const c of SEQUENZA.slice(i + 1)) if (!pieno(a, c)) return { campo: c, att: a.id };
  return { campo: 'prossimo', att: a.id };
}

/** Da dove riprendere: la prima attività a cui manca un dato indispensabile, altrimenti il passo successivo. */
export function ripresa(p: Processo): Turno {
  if (!p.descrizione.trim()) return { campo: 'avvio' };
  if (!p.attivita.length) return { campo: 'nome' };
  for (const a of p.attivita) {
    const c = OBBLIGATORI.find(x => !pieno(a, x));
    if (c) return { campo: c, att: a.id };
  }
  return /Si chiude:/.test(p.descrizione) ? { campo: 'chiuso' } : { campo: 'prossimo', att: p.attivita[p.attivita.length - 1].id };
}

const ordinale = (n: number) => ['primo', 'secondo', 'terzo', 'quarto', 'quinto', 'sesto', 'settimo', 'ottavo', 'nono', 'decimo'][n] ?? `${n + 1}°`;

export function domanda(p: Processo, t: Turno): Domanda {
  const a = p.attivita.find(x => x.id === t.att), n = a ? `«${a.nome}»` : '';
  const ruoli = [...new Set(p.attivita.map(x => x.chi).filter(Boolean))].slice(0, 4);
  switch (t.campo) {
    case 'avvio': return { testo: `Ciao! Ricostruiamo insieme il processo «${p.nome}», un passo alla volta. Per cominciare: da che cosa parte? Per esempio, arriva una richiesta via email, scade una data, lo chiede un cliente.`, scelte: ['Arriva una richiesta via email', 'Una scadenza fissa', 'Lo chiede il cliente'] };
    case 'nome': return { testo: `Qual è il ${ordinale(p.attivita.filter(x => x.nome).length)} passo che fai? Descrivilo in poche parole, come un titolo.`, scelte: [] };
    case 'chi': return { testo: `Chi svolge ${n}? Indica il ruolo, non il nome.`, scelte: [...ruoli, ...(ruoli.includes('Io') ? [] : ['Io'])].slice(0, 5) };
    case 'ruolo': return { testo: 'Qual è il tuo ruolo? Lo uso come corsia del flowchart per i passi che fai tu.', scelte: ['Bid manager', 'Addetto amministrativo', 'Specialista HR', 'Responsabile di funzione'] };
    case 'tempo': return { testo: `Quanto tempo ti prende ${n} ogni volta, senza contare le attese?`, scelte: ['5 minuti', '15 minuti', '30 minuti', '1 ora', '2 ore', 'Non so'] };
    case 'volume': return { testo: `Quante volte capita? Per esempio «20 al giorno» o «3 a settimana».`, scelte: ['1 al giorno', '10 al giorno', '5 a settimana', '20 al mese', '1 al mese', 'Non so'] };
    case 'periodo': return { testo: `${fmt(a?.volume ?? 0)} volte in quale periodo?`, scelte: ['Al giorno', 'Alla settimana', 'Al mese', 'Al trimestre', "All'anno"] };
    case 'automazione': return { testo: `Oggi ${n} lo fai a mano o è già in parte automatico?`, scelte: ['A mano', 'In parte automatico', 'Automatico'] };
    case 'sistemi': return { testo: 'Con quali strumenti? Puoi indicarne più di uno.', scelte: ['Excel', 'Email', 'Gestionale', 'Portale del cliente', 'Nessuno'] };
    case 'problemi': return { testo: 'C’è qualcosa che fa perdere tempo o va rifatto spesso? Se capita, dimmi anche quante pratiche su cento tornano indietro.', scelte: ['No, fila liscio', 'Mancano spesso dati', 'Aspetto risposte da altri', 'Circa 10% da rifare'] };
    case 'prossimo': return { testo: 'Qual è il passo successivo? Scrivilo, oppure dimmi se il processo finisce qui.', scelte: ['Il processo finisce qui'] };
    case 'fine': return { testo: 'Come si chiude il processo e chi riceve il risultato?', scelte: ['Invio al cliente', 'Archiviazione', 'Passa a un’altra funzione'] };
    case 'chiuso': {
      const manca = p.attivita.filter(x => OBBLIGATORI.some(c => !pieno(x, c))).length;
      return { testo: `Fatto: ${p.attivita.length} passi.${manca ? ` A ${manca} mancano ancora dei dati.` : ' Tutti i dati indispensabili ci sono.'} Controlla il flowchart: puoi cliccare su un passo per correggerlo. Quando sei soddisfatto, invialo ai consulenti AIR.`, scelte: [...(manca ? ['Completa i dati mancanti'] : []), 'Aggiungi un passo'] };
    }
  }
}

// ---------------- interpretazione delle risposte ----------------
const PAROLE: Record<string, number> = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, venti: 20, trenta: 30, cento: 100 };
const numero = (s: string) => {
  const m = s.match(/(\d+(?:[.,]\d+)?)/);
  if (m) return Number(m[1].replace(',', '.'));
  for (const w of s.split(/[^a-zàèéìòù']+/)) if (w.replace(/'$/, '') in PAROLE) return PAROLE[w.replace(/'$/, '')];
  return null;
};
const nonSo = (s: string) => /^(non so|boh|salta|non saprei|passa)\b/.test(s);

export function leggiMinuti(t: string): number | null {
  const s = t.toLowerCase().replace(/’/g, "'");
  if (/mezz'?\s?ora/.test(s)) return 30 + (/(\d+)\s?or/.test(s) ? Number(s.match(/(\d+)\s?or/)![1]) * 60 : 0);
  if (/quarto d'?ora/.test(s)) return 15;
  const hm = s.match(/(\d+(?:[.,]\d+)?)\s*(?:h|ore|ora)\b\s*(?:e\s*)?(\d+)?/);
  if (hm) return Math.round(Number(hm[1].replace(',', '.')) * 60 + (hm[2] ? Number(hm[2]) : 0));
  if (/\bun'?\s?ora\b/.test(s)) return 60;
  if (/giornat/.test(s)) return 480;
  const n = numero(s);
  return n == null ? null : n;
}

export function leggiPeriodo(t: string): Exclude<Frequenza, ''> | null {
  const s = t.toLowerCase();
  if (/giorn|al d[iì]\b|quotidian/.test(s)) return 'giorno';
  if (/settiman/.test(s)) return 'settimana';
  if (/trimestr/.test(s)) return 'trimestre';
  if (/mes|mensil/.test(s)) return 'mese';
  if (/anno|annu/.test(s)) return 'anno';
  return null;
}

export function leggiVolume(t: string): { volume: number | null; frequenza: Exclude<Frequenza, ''> | null } {
  const s = t.toLowerCase();
  const frequenza = leggiPeriodo(s);
  let volume = numero(s.replace(/\b(ogni|tutti i|tutte le)\b/g, ' '));
  if (volume == null && frequenza && /\b(ogni|tutti|tutte|una volta|al|alla|all')/.test(s)) volume = 1;
  return { volume, frequenza };
}

export function leggiAutomazione(t: string): Attivita['automazione'] {
  const s = t.toLowerCase();
  if (/parte|parzial|semi|metà/.test(s)) return 'parziale';
  if (/^(automatic|sì,? automatic|tutto automatic)|^automatico|^automatica/.test(s)) return 'automatica';
  if (/mano|manual|io\b|tutto io/.test(s)) return 'manuale';
  return /automat/.test(s) ? 'automatica' : '';
}

const fine = (s: string) => /^(no\b|nient|finisce|fine|ho finito|basta|nessun|è tutto|e' tutto|stop|il processo finisce)/.test(s);
const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Applica la risposta al processo e restituisce il processo aggiornato, la conferma e il turno successivo. */
export function rispondi(p: Processo, t: Turno, risposta: string): { p: Processo; conferma: string; turno: Turno } {
  const r = risposta.trim(), s = r.toLowerCase();
  const att = (x: Partial<Attivita>, id = t.att) => ({ ...p, attivita: p.attivita.map(a => (a.id === id ? { ...a, ...x } : a)) });
  const a = p.attivita.find(x => x.id === t.att);
  const avanti = (q: Processo, campo: Campo, conferma = '') => {
    const b = q.attivita.find(x => x.id === t.att)!;
    return { p: q, conferma, turno: dopo(b, campo) };
  };
  switch (t.campo) {
    case 'avvio': {
      const q = { ...p, descrizione: `Parte quando: ${r}` };
      return { p: q, conferma: 'Bene.', turno: q.attivita.length ? ripresa(q) : { campo: 'nome' } };
    }
    case 'nome': {
      if (!r) return { p, conferma: '', turno: t };
      if (a) return avanti(att({ nome: maiuscola(r) }), 'nome');
      const nuova = nuovaAttivita(maiuscola(r));
      const q = { ...p, attivita: [...p.attivita, nuova] };
      return { p: q, conferma: '', turno: dopo(nuova, 'nome') };
    }
    case 'chi': {
      if (nonSo(s)) return avanti(p, 'chi');
      if (/^io\b/.test(s) && !p.referente) return { p, conferma: '', turno: { campo: 'ruolo', att: t.att } };
      const chi = /^io\b/.test(s) ? p.referente : maiuscola(r);
      return avanti(att({ chi }), 'chi');
    }
    case 'ruolo': {
      if (!r) return { p, conferma: '', turno: t };
      const ruolo = maiuscola(r);
      return avanti({ ...att({ chi: ruolo }), referente: ruolo }, 'chi', 'Grazie, lo ricordo per i prossimi passi.');
    }
    case 'tempo': {
      if (nonSo(s)) return avanti(p, 'tempo', 'Va bene, lo potrai stimare dopo con il diario delle pratiche.');
      const m = leggiMinuti(s);
      if (m == null) return { p, conferma: 'Non ho capito il tempo: scrivilo così, «20 minuti» o «1 ora e mezza».', turno: t };
      return avanti(att({ minuti: m }), 'tempo', `${m >= 60 && m % 60 === 0 ? `${m / 60} ${m === 60 ? 'ora' : 'ore'}` : `${fmt(m)} minuti`}, segnato.`);
    }
    case 'volume': {
      if (nonSo(s)) return avanti(p, 'volume', 'Ok, lo lasciamo da completare.');
      const v = leggiVolume(s);
      if (v.volume == null) return { p, conferma: 'Mi serve un numero: per esempio «15 al giorno» o «2 al mese».', turno: t };
      const q = att({ volume: v.volume, frequenza: v.frequenza ?? '' });
      if (!v.frequenza) return { p: q, conferma: '', turno: { campo: 'periodo', att: t.att } };
      return avanti(q, 'volume');
    }
    case 'periodo': {
      const f = leggiPeriodo(s);
      if (!f) return { p, conferma: 'Scegli uno dei periodi qui sotto.', turno: t };
      return avanti(att({ frequenza: f }), 'volume');
    }
    case 'automazione': {
      if (nonSo(s)) return avanti(p, 'automazione');
      const v = leggiAutomazione(s);
      if (!v) return { p, conferma: 'Scegli una delle tre risposte qui sotto.', turno: t };
      return avanti(att({ automazione: v }), 'automazione');
    }
    case 'sistemi': {
      const v = /^(nessun|niente|no\b|carta)/.test(s) ? (s.startsWith('carta') ? 'Carta' : '') : r;
      const q = v ? att({ sistemi: v }) : p;
      return { p: q, conferma: '', turno: { campo: 'problemi', att: t.att } };
    }
    case 'problemi': {
      const perc = s.match(/(\d+(?:[.,]\d+)?)\s*(%|per ?cento|su cento)/);
      const ok = /^(no\b|nulla|niente|fila liscio|nessun)/.test(s);
      const q = ok ? att({ rilavorazioni: perc ? Number(perc[1].replace(',', '.')) : 0 }) : att({ problemi: maiuscola(r), ...(perc ? { rilavorazioni: Number(perc[1].replace(',', '.')) } : {}) });
      return { p: q, conferma: ok ? 'Ottimo.' : 'Segnato, è utile per i consulenti.', turno: { campo: 'prossimo', att: t.att } };
    }
    case 'prossimo': {
      if (fine(s)) return { p, conferma: '', turno: /Si chiude:/.test(p.descrizione) ? { campo: 'chiuso' } : { campo: 'fine' } };
      const nuova = nuovaAttivita(maiuscola(r));
      const i = p.attivita.findIndex(x => x.id === t.att);
      const l = [...p.attivita];
      l.splice(i < 0 ? l.length : i + 1, 0, nuova);
      return { p: { ...p, attivita: l }, conferma: '', turno: dopo(nuova, 'nome') };
    }
    case 'fine': {
      const q = nonSo(s) ? p : { ...p, descrizione: `${p.descrizione.trim()}${p.descrizione.trim() ? '\n' : ''}Si chiude: ${r}` };
      return { p: q, conferma: '', turno: { campo: 'chiuso' } };
    }
    case 'chiuso': {
      if (/complet/.test(s)) return { p, conferma: '', turno: ripresa(p) };
      if (/aggiung|altro passo|nuovo passo/.test(s)) return { p, conferma: '', turno: { campo: 'prossimo', att: p.attivita[p.attivita.length - 1]?.id } };
      const nuova = nuovaAttivita(maiuscola(r));
      return { p: { ...p, attivita: [...p.attivita, nuova] }, conferma: 'Aggiungo un passo in fondo.', turno: dopo(nuova, 'nome') };
    }
  }
}
