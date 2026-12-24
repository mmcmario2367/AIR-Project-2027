/* Ricava le voci di un CV dal suo testo, confrontandolo con le liste validate. Nessun servizio esterno e nessuna AI:
   regole leggibili, che possono sbagliare. Per questo ogni voce va confermata prima di essere usata. */
import { nuovoId, type Liste, type NomeLista, type Sezione, type Voce, type VoceLista } from '../tipi';
import { chiave, leggiData, pulisci } from '../testo';
import { SINONIMI } from './sinonimi';

export interface Trovata {
  sezione: Sezione;
  voce: Voce;
  /** riga del documento da cui viene */
  origine: string;
  /** falso se il valore non è nella lista validata */
  inLista: boolean;
  /** avvertenza per chi controlla, es. un livello dedotto da un aggettivo */
  nota?: string;
}
export interface Estratto { nome: string; ruolo: string; sintesi: string; trovate: Trovata[]; nonUsate: string[]; righe: string[] }

/* Titoli delle sezioni */

type Parte = Sezione | 'sintesi' | 'altro';
const TITOLI: Record<Parte, string> = {
  esperienze: 'esperienza professionale|esperienze professionali|esperienza lavorativa|esperienze lavorative|esperienze|esperienza|storia lavorativa|carriera|work experience|professional experience|employment history|experience',
  istruzione: 'istruzione e formazione|istruzione|formazione|formazione accademica|titoli di studio|percorso di studi|studi|education and training|education',
  lingue: 'lingue|lingue straniere|altre lingue|competenze linguistiche|competenza linguistica|conoscenze linguistiche|capacita e competenze linguistiche|languages|language skills|other languages',
  certificazioni: 'certificazioni|corsi e certificazioni|certificazioni e corsi|attestati|certifications|licenses & certifications|certificates',
  tecniche: 'competenze tecniche|competenze digitali|competenza digitale|competenze informatiche|conoscenze informatiche|conoscenze tecniche|capacita e competenze tecniche|competenze professionali|competenze|tecnologie|technical skills|digital skills|hard skills|skills',
  soft: 'soft skill|soft skills|competenze trasversali|competenze personali|competenze comunicative|competenze relazionali|competenze organizzative|competenze organizzative e gestionali|competenze comunicative e interpersonali|capacita e competenze personali|capacita e competenze relazionali|capacita e competenze organizzative|personal skills',
  sintesi: 'profilo|profilo professionale|sommario|sintesi|presentazione|chi sono|dichiarazioni personali|obiettivo professionale|summary|profile|about me|personal statement',
  altro: 'informazioni personali|dati personali|contatti|ulteriori informazioni|interessi|hobby|hobbies|patente|patente di guida|patente o patenti|allegati|trattamento dei dati personali|dati personali e privacy|curriculum vitae|formato europeo per il curriculum vitae|personal information|contacts|interests|additional information'
};
const PARTE = new Map(Object.entries(TITOLI).flatMap(([p, t]) => t.split('|').map(x => [x, p as Parte] as const)));
const comeTitolo = (r: string) => chiave(r).replace(/^[^a-z]+|[^a-z]+$/g, '');

interface Riga { testo: string; parte?: Parte; titolo: boolean; usata: boolean }

function dividi(righe: string[]): Riga[] {
  let parte: Parte | undefined;
  return righe.flatMap((testo): Riga[] => {
    const intero = testo.length < 60 ? PARTE.get(comeTitolo(testo)) : undefined;
    if (intero) {
      parte = intero;
      return [{ testo, parte, titolo: true, usata: true }];
    }
    // «Lingue: inglese B2» oppure, nelle tabelle, «ISTRUZIONE<tab>…». Dentro un'esperienza «Tecnologie: …» resta descrizione.
    const m = testo.match(/^([^:\t]{4,50})[:\t]\s*(.+)$/);
    const davanti = m && PARTE.get(comeTitolo(m[1]));
    if (m && davanti && (parte !== 'esperienze' || m[1] === m[1].toUpperCase())) {
      parte = davanti;
      return [{ testo: m[1], parte, titolo: true, usata: true }, { testo: m[2], parte, titolo: false, usata: false }];
    }
    return [{ testo, parte, titolo: false, usata: false }];
  });
}

/* Confronto con le liste */

const punteggiatura = (s: string) => pulisci(s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}+#.\s]/gu, ' '));
const confronto = (s: string) => punteggiatura(s).toLowerCase();

interface Termine { cerca: string; esatto: string; voce: VoceLista }
/** Nomi e nomi equivalenti di una lista, dai più lunghi: «Spring Boot» si riconosce prima di «Spring». */
function termini(liste: Liste, lista: NomeLista): Termine[] {
  const perNome = new Map(liste[lista].map(v => [chiave(v.nome), v]));
  const t = new Map<string, Termine>();
  const metti = (testo: string, voce?: VoceLista) => {
    const cerca = confronto(testo);
    if (voce && cerca && !t.has(cerca)) t.set(cerca, { cerca, esatto: punteggiatura(testo), voce });
  };
  for (const v of liste[lista]) metti(v.nome, v);
  for (const v of liste[lista]) v.alias?.forEach(a => metti(a, v));
  for (const [altro, nome] of Object.entries(SINONIMI[lista] ?? {})) metti(altro, perNome.get(chiave(nome)));
  return [...t.values()].sort((a, b) => b.cerca.length - a.cerca.length);
}

const attaccato = /[\p{L}\p{N}+#]/u;
/** Posizioni in cui il termine compare come parola intera. */
function posizioni(testo: string, cerca: string): number[] {
  const trovate: number[] = [];
  for (let i = testo.indexOf(cerca); i >= 0; i = testo.indexOf(cerca, i + 1)) {
    const prima = testo[i - 1] ?? ' ', dopo = testo[i + cerca.length] ?? ' ', poi = testo[i + cerca.length + 1] ?? ' ';
    if (!attaccato.test(prima) && !attaccato.test(dopo) && !(dopo === '.' && attaccato.test(poi)) && !(prima === '.' && attaccato.test(testo[i - 2] ?? ' '))) trovate.push(i);
  }
  return trovate;
}
interface Incontro { voce: VoceLista; dove: number; lungo: number }
/** Voci presenti in un testo. Ciò che è già riconosciuto non si conta due volte. */
function cercaIn(testo: string, elenco: Termine[], accetta: (t: Termine, originale: string) => boolean = () => true): Incontro[] {
  const originale = punteggiatura(testo);
  let resto = originale.toLowerCase();
  const incontri: Incontro[] = [];
  for (const t of elenco) {
    if (!resto.includes(t.cerca)) continue;
    for (const i of posizioni(resto, t.cerca)) {
      if (!accetta(t, originale.slice(i, i + t.cerca.length))) continue;
      incontri.push({ voce: t.voce, dove: i, lungo: t.cerca.length });
      resto = resto.slice(0, i) + '¦'.repeat(t.cerca.length) + resto.slice(i + t.cerca.length);
    }
  }
  return incontri.sort((a, b) => a.dove - b.dove);
}

/* Date */

const MESI = ['gen|jan', 'feb', 'mar', 'apr', 'mag|may', 'giu|jun', 'lug|jul', 'ago|aug', 'set|sep', 'ott|oct', 'nov', 'dic|dec'];
const NOME_MESE = '(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|january|february|march|april|may|june|july|august|september|october|november|december|gen|feb|mar|apr|mag|giu|lug|ago|set|sett|ott|nov|dic|jan|jun|jul|aug|sep|sept|oct|dec)\\.?';
const DATA = `(?:\\d{1,2}[/.-]\\d{1,2}[/.-](?:19|20)\\d{2}|\\d{1,2}[/.-](?:19|20)\\d{2}|${NOME_MESE}\\s+(?:19|20)\\d{2}|(?:19|20)\\d{2})`;
const FINE = 'ad? oggi|oggi|presente|in corso|attuale|attualmente|present|current|now|today|ongoing';
const PERIODO = new RegExp(`(?<![\\d/])(?:(?:dal|da|from)\\s+)?(${DATA})\\s*(?:[-–—]|\\s(?:al|a|to|fino al?|until)\\s)\\s*(${DATA}|${FINE})(?![\\d/])`, 'i');
const APERTO = new RegExp(`^\\W*(?:dal|da|since|from)\\s+(${DATA})(?:\\s+(?:${FINE}))?(?![\\d/])`, 'i');
const UNA_DATA = new RegExp(`(?<![\\d/])${DATA}(?![\\d/])`, 'gi');

function data(s: string): string {
  const t = s.toLowerCase().trim();
  const mese = MESI.findIndex(m => new RegExp(`^(?:${m})`).test(t));
  const anno = t.match(/(?:19|20)\d{2}$/)?.[0] ?? '';
  if (mese >= 0) return `${anno}-${String(mese + 1).padStart(2, '0')}`;
  const giorni = t.match(/^\d{1,2}[/.-](\d{1,2}[/.-]\d{4})$/);
  return leggiData(giorni ? giorni[1] : t) ?? anno;
}
function trovaPeriodo(testo: string) {
  const m = testo.match(PERIODO) ?? testo.match(APERTO);
  if (!m) return null;
  const dopo = testo.slice(m.index! + m[0].length);
  return { dal: data(m[1]), al: m[2] && /\d/.test(m[2]) ? data(m[2]) : '', resto: pulisciBordi(`${testo.slice(0, m.index)}\t${dopo}`) };
}
const pulisciBordi = (s: string) => s.replace(/^[\s•·▪◦*,:;|()–—-]+|[\s•·▪◦*,:;|(–—-]+$/g, '');

/* Etichette del vecchio formato europeo, da togliere o da usare per capire il valore */

const ETICHETTE: [RegExp, 'data' | 'azienda' | 'ruolo' | 'testo' | 'istituto' | 'titolo' | 'ignora'][] = [
  [/^date\s*(?:\((?:da|from)[^)]*\))?/i, 'data'],
  [/^nome e indirizzo del datore di lavoro/i, 'azienda'],
  [/^tipo di azienda o settore/i, 'ignora'],
  [/^tipo di impiego|^lavoro o posizione ricoperti|^posizione ricoperta|^occupation or position held/i, 'ruolo'],
  [/^principali mansioni e responsabilit[àa]|^principali attivit[àa] e responsabilit[àa]|^main activities and responsibilities/i, 'testo'],
  [/^nome e tipo (?:di istituto|d.organizzazione)[^\t:]*formazione/i, 'istituto'],
  [/^(?:titolo della )?qualifica (?:conseguita|rilasciata)/i, 'titolo'],
  [/^principali (?:materie|tematiche)[^\t:]*/i, 'ignora'],
  [/^livello nella classificazione nazionale[^\t:]*/i, 'ignora']
];
interface Pezzo { testo: string; tipo?: (typeof ETICHETTE)[number][1]; riga: Riga }
function togliEtichette(righe: Riga[]): Pezzo[] {
  const pezzi: Pezzo[] = [];
  let tipo: Pezzo['tipo'];
  for (const riga of righe) {
    const testo = pulisciBordi(riga.testo);
    const e = ETICHETTE.find(([re]) => re.test(testo));
    if (!e) {
      if (testo) pezzi.push({ testo, tipo, riga });
      else riga.usata = true;
      continue;
    }
    tipo = e[1];
    const valore = pulisciBordi(testo.replace(e[0], ''));
    if (valore) pezzi.push({ testo: valore, tipo, riga });
    else riga.usata = true;
  }
  return pezzi;
}

/* Ruoli */

const anzianita = (s: string) => (/\b(senior|sr)\b/i.test(s) ? 'Sr' : /\b(junior|jr)\b/i.test(s) ? 'Jr' : '');
/** Riconosce il ruolo anche se «Senior» o «Junior» sono scritti per esteso o in un altro ordine. */
export function trovaRuolo(testo: string, liste: Liste, elenco = termini(liste, 'ruoli')): VoceLista | undefined {
  const base = pulisci(testo.replace(/\b(senior|junior|sr|jr)\b\.?/gi, ' '));
  const grado = anzianita(testo);
  const intero = elenco.find(t => t.cerca === confronto(testo));
  if (intero) return intero.voce;
  const v = elenco.find(t => t.cerca === confronto(base)) ?? elenco.find(t => posizioni(confronto(base), t.cerca).length);
  if (!v || !grado) return v?.voce;
  const nome = v.voce.nome.replace(/ (Sr|Jr|Senior|Junior)$/, '');
  return liste.ruoli.find(r => chiave(r.nome) === chiave(`${nome} ${grado}`)) ?? v.voce;
}

/** Voce della lista che corrisponde a un nome scritto in altro modo: nome equivalente, sinonimo, ruolo con «Senior» per esteso. */
export function riconosci(testo: string, liste: Liste, lista: NomeLista, gruppo = ''): VoceLista | undefined {
  if (lista === 'ruoli') return trovaRuolo(testo, liste);
  const cerca = confronto(testo);
  return termini(liste, lista).find(t => t.cerca === cerca && (!gruppo || lista !== 'istruzione' || t.voce.gruppi?.includes(gruppo)))?.voce;
}

/* Livelli di lingua */

const PAROLE_LIVELLO: [RegExp, string][] = [
  [/madrelingua|lingua madre|mother tongue|native/i, 'C2'], [/fluent|ottim|avanzat|advanced|excellent|proficient/i, 'C1'],
  [/buon|good|upper/i, 'B2'], [/intermedi|discret/i, 'B1'], [/scolastic|\bbase\b|elementar|basic|beginner/i, 'A2']
];
function livelloLingua(testo: string, liste: Liste): { livello: string; nota?: string } {
  const nella = (l: string) => liste.livelliLingua.find(x => x.toUpperCase().startsWith(l)) ?? '';
  const sigle = (testo.match(/\b[ABC][12]\b/gi) ?? []).map(s => s.toUpperCase());
  if (sigle.length) {
    const quante = (l: string) => sigle.filter(s => s === l).length;
    const scelta = [...new Set(sigle)].sort((a, b) => quante(b) - quante(a) || a.localeCompare(b))[0];
    return { livello: nella(scelta), ...(new Set(sigle).size > 1 && { nota: 'Nel CV i livelli sono diversi per abilità: ho preso il più frequente.' }) };
  }
  const p = PAROLE_LIVELLO.find(([re]) => re.test(testo));
  if (!p) return { livello: '' };
  return { livello: nella(p[1]), ...(p[1] !== 'C2' && { nota: `Livello dedotto da «${testo.match(new RegExp(`(?:${p[0].source})\\p{L}*`, 'iu'))![0]}»: controllalo.` }) };
}

/* Istruzione */

const TITOLO_STUDIO: [RegExp, RegExp][] = [
  [/dottorato|ph\.?\s?d/i, /dottorato/i],
  [/magistrale|specialistica|master.?s? degree|master of|\bmsc\b/i, /magistrale/i],
  [/triennale|bachelor|\bbsc\b/i, /triennale/i],
  [/vecchio ordinamento|ciclo unico/i, /ciclo unico/i],
  [/\bmaster\b/i, /\(master\)/i],
  [/diploma|maturit|liceo|perito|istituto (?:tecnico|professionale)|high school/i, /^scuola secondaria \(di secondo/i]
];
const ISTITUTO = /universit|politecnico|istituto|\bi\.?t\.?i\.?s|liceo|accademia|school|college|scuola/i;

/* Lettura completa */

export function estrai(testo: string[], liste: Liste): Estratto {
  const righe = dividi(testo);
  const trovate: Trovata[] = [];
  const presenti = new Set<string>();
  const aggiungi = (t: Trovata, distintivo = '') => {
    const k = [t.sezione, chiave(t.voce.voce), distintivo].join('|');
    if (presenti.has(k)) return;
    presenti.add(k);
    trovate.push(t);
  };
  const cisono = (p: Parte) => righe.some(r => r.titolo && r.parte === p);
  const della = (p: Parte) => righe.filter(r => !r.titolo && r.parte === p);

  /* Nome */
  let nome = '';
  for (const r of righe.slice(0, 15)) {
    const m = r.testo.match(/^(?:nome e cognome|cognome e nome|nome\s*\/\s*cognome|cognome\(?i?\)?\s*\/\s*nome\(?i?\)?|nome|name|full name)\s*[:\t ]\s*(\p{Lu}.+)$/iu);
    if (m) { nome = pulisci(m[1]); r.usata = true; break; }
  }
  const ruoliNoti = termini(liste, 'ruoli');
  if (!nome) {
    const r = righe.slice(0, 10).find(x => !x.titolo && /^\p{Lu}[\p{L}'’.-]+(?: \p{Lu}[\p{L}'’.-]*){1,3}$/u.test(pulisci(x.testo)) && !trovaRuolo(x.testo, liste, ruoliNoti));
    if (r) { nome = pulisci(r.testo); r.usata = true; }
  }

  /* Lingue */
  const lingueNote = termini(liste, 'lingue');
  // «Madrelingua» sopra una lingua la riguarda, a meno che sia il livello della lingua ancora prima, come nelle tabelle.
  const dopoMadre = (i: number) => /^(?:lingua madre|madrelingua|mother tongue)\W*$/i.test(righe[i - 1]?.testo ?? '') && !cercaIn(righe[i - 2]?.testo ?? '', lingueNote).length;
  righe.forEach((r, i) => {
    if (r.titolo || r.parte === 'esperienze') return;
    const madre = /madrelingua|lingua madre|mother tongue/i.test(r.testo) || (dopoMadre(i) && r.testo.length < 40);
    const qui = cercaIn(r.testo, lingueNote);
    if (!qui.length || !(r.parte === 'lingue' || madre || (!cisono('lingue') && livelloLingua(r.testo, liste).livello))) return;
    const pulita = punteggiatura(r.testo);
    qui.forEach((l, n) => {
      let intorno = pulita.slice(l.dove + l.lungo, qui[n + 1]?.dove);
      const soloQui = qui.length === 1;
      if (soloQui && !livelloLingua(intorno, liste).livello) intorno = pulita;
      // Nelle tabelle di Word il livello sta nelle righe successive, una per cella.
      if (soloQui && !livelloLingua(intorno, liste).livello) for (let j = i + 1; j < Math.min(righe.length, i + 12); j++) {
        if (righe[j].titolo || cercaIn(righe[j].testo, lingueNote).length || righe[j].testo.length > 40) break;
        if (livelloLingua(righe[j].testo, liste).livello) { intorno += ` ${righe[j].testo}`; righe[j].usata = true; }
      }
      const { livello, nota } = madre ? livelloLingua('madrelingua', liste) : livelloLingua(intorno, liste);
      aggiungi({ sezione: 'lingue', voce: { id: nuovoId(), voce: l.voce.nome, livello }, origine: r.testo, inLista: true, nota });
      r.usata = true;
    });
  });

  /* Certificazioni */
  const certificazioniNote = termini(liste, 'certificazioni').filter(t => t.cerca.length >= 8);
  for (const r of righe) {
    if (r.titolo) continue;
    const qui = cercaIn(r.testo, certificazioniNote);
    const conseguita = data(r.testo.match(UNA_DATA)?.[0] ?? '');
    for (const c of qui) aggiungi({ sezione: 'certificazioni', voce: { id: nuovoId(), voce: c.voce.nome, ente: c.voce.gruppi?.[0] ?? '', conseguita, scadenza: '' }, origine: r.testo, inLista: true });
    if (qui.length) r.usata = r.usata || r.parte === 'certificazioni';
    else if (r.parte === 'certificazioni') {
      const testoLibero = pulisciBordi(r.testo.replace(UNA_DATA, ' ').replace(/\(\s*\)/g, ''));
      if (testoLibero.length < 6) continue;
      aggiungi({ sezione: 'certificazioni', voce: { id: nuovoId(), voce: pulisci(testoLibero).slice(0, 160), ente: '', conseguita, scadenza: '' }, origine: r.testo, inLista: false });
      r.usata = true;
    }
  }

  /* Istruzione */
  const titoliNoti = termini(liste, 'istruzione');
  const studi = togliEtichette(della('istruzione'));
  studi.forEach((p, i) => {
    const re = TITOLO_STUDIO.find(([t]) => t.test(p.testo));
    const generico = /laurea|degree/i.test(p.testo);
    if (!re && !generico && p.tipo !== 'titolo') return;
    const livello = re ? liste.livelliIstruzione.find(l => re[1].test(l)) ?? '' : '';
    const adatti = livello ? titoliNoti.filter(t => t.voce.gruppi?.includes(livello)) : titoliNoti;
    const migliore = (t: Termine[]) => cercaIn(p.testo, t).sort((a, b) => b.lungo - a.lungo)[0]?.voce;
    const v = migliore(adatti);
    // Il titolo può esserci nella lista, ma per un altro livello: va segnalato, non corretto.
    const altroLivello = v ? undefined : migliore(titoliNoti);
    const vicini = [p, studi[i + 1], studi[i - 1], studi[i + 2], ...(p.tipo ? [studi[i - 2]] : [])].filter((x): x is Pezzo => !!x);
    // L'anno di un altro titolo non va preso per buono: meglio lasciarlo vuoto.
    const altroTitolo = (x: Pezzo) => x !== p && (/laurea|degree/i.test(x.testo) || TITOLO_STUDIO.some(([t]) => t.test(x.testo)) || x.tipo === 'titolo');
    const dove = vicini.find(x => x.tipo === 'istituto') ?? vicini.find(x => x !== p && ISTITUTO.test(x.testo) && !TITOLO_STUDIO.slice(0, 5).some(([t]) => t.test(x.testo)));
    const stessa = p.testo.split(/\s+[-–—|]\s+|\t|,\s+|\s+presso\s+/).slice(1).find(s => ISTITUTO.test(s));
    // Se la riga è solo il nome della scuola (es. «Liceo …»), non va scambiata per l'istituto di un altro titolo.
    if (!v && !generico && !/diploma|maturit|dottorato|master|magistrale|triennale/i.test(p.testo) && p.tipo !== 'titolo') return;
    const anno = vicini.filter(x => !altroTitolo(x)).map(x => (x.testo.match(UNA_DATA) ?? []).map(d => data(d).slice(0, 4)).sort().pop()).find(Boolean) ?? '';
    const istituto = pulisciBordi((stessa ?? dove?.testo ?? '').replace(UNA_DATA, '').replace(/\(\s*\)/g, ''));
    aggiungi({
      sezione: 'istruzione', origine: p.riga.testo, inLista: !!v,
      ...(altroLivello && { nota: `Nella lista «${altroLivello.nome}» c’è solo per: ${altroLivello.gruppi?.join(', ')}.` }),
      voce: { id: nuovoId(), voce: v?.nome ?? altroLivello?.nome ?? pulisciBordi(p.testo.replace(PERIODO, '').replace(UNA_DATA, '').split(/\s+[-–—|]\s+|\t/).find(s => s.trim()) ?? '').slice(0, 160), livello, istituto, anno }
    }, livello);
    p.riga.usata = true;
    if (dove && !stessa) dove.riga.usata = true;
    for (const x of vicini) if (pulisciBordi(x.testo.replace(PERIODO, '').replace(UNA_DATA, '')) === '') x.riga.usata = true;
  });

  /* Esperienze */
  const lavoro = togliEtichette(cisono('esperienze') ? della('esperienze') : righe.filter(r => !r.titolo && !r.parte && !r.usata));
  const date = lavoro.flatMap((p, i) => (trovaPeriodo(p.testo) ? [i] : []));
  // Se il primo periodo arriva dopo una o due righe, in questo CV ruolo e azienda stanno sopra le date.
  const sopra = cisono('esperienze') && date.length && !lavoro.some(p => p.tipo) ? Math.min(date[0], 3) : 0;
  date.forEach((inizio, n) => {
    const blocco = lavoro.slice(inizio - sopra, n + 1 < date.length ? date[n + 1] - sopra : undefined);
    const capo = blocco[sopra];
    if (!capo) return;
    const quando = trovaPeriodo(capo.testo)!;
    const segmenti: string[] = [];
    const taglia = (s: string) => s.split(/\s+[-–—|·]\s+|\t+|,?\s+(?:presso|at)\s+|\s+@\s+/).map(pulisciBordi).filter(Boolean);
    const testata = [...blocco.slice(0, sopra).map(p => p.testo), quando.resto];
    testata.forEach(t => segmenti.push(...taglia(t)));
    let corpo = blocco.slice(sopra + 1);
    const etichettati = (tipo: Pezzo['tipo']) => corpo.filter(p => p.tipo === tipo).map(p => p.testo).join(' ');
    let azienda = etichettati('azienda'), ruoloScritto = etichettati('ruolo');
    if (blocco.some(p => p.tipo)) corpo = corpo.filter(p => p.tipo === 'testo');
    else while (segmenti.length < 2 && corpo.length && corpo[0].testo.length < 90 && !/^[•·▪◦*-]/.test(corpo[0].riga.testo) && !/[.;]$/.test(corpo[0].testo)) segmenti.push(...taglia(corpo.shift()!.testo));
    const conRuolo = segmenti.find(s => trovaRuolo(s, liste, ruoliNoti));
    ruoloScritto ||= conRuolo ?? segmenti[0] ?? '';
    azienda ||= segmenti.find(s => s !== ruoloScritto) ?? '';
    const ruolo = trovaRuolo(ruoloScritto, liste, ruoliNoti);
    if (!cisono('esperienze') && !ruolo) return;
    aggiungi({
      sezione: 'esperienze', origine: pulisci(testata.filter(Boolean).join(' · ')) || capo.testo, inLista: !!ruolo,
      ...(ruolo && chiave(ruolo.nome) !== chiave(ruoloScritto) && { nota: `Nel CV è scritto «${ruoloScritto}».` }),
      voce: { id: nuovoId(), voce: ruolo?.nome ?? ruoloScritto, azienda, settore: '', cliente: '', dal: quando.dal, al: quando.al, descrizione: corpo.map(p => p.testo).join('\n') }
    }, `${quando.dal}${chiave(azienda)}`);
    blocco.forEach(p => (p.riga.usata = true));
  });

  /* Competenze tecniche */
  const skillNote = termini(liste, 'tecniche');
  for (const r of righe) {
    if (r.titolo || (r.parte && ['lingue', 'istruzione', 'certificazioni', 'altro'].includes(r.parte))) continue;
    const inSezione = r.parte === 'tecniche';
    const qui = cercaIn(r.testo, skillNote, (t, originale) => {
      if (t.cerca.length <= 2) return inSezione && originale === t.esatto;
      if (inSezione) return true;
      // Fuori dalla sezione dedicata una parola sola conta se è scritta come un nome: «Java» sì, «monitoring» no.
      return t.cerca.includes(' ') || originale === t.esatto || originale === originale.toUpperCase();
    });
    const pulita = punteggiatura(r.testo);
    for (const s of qui) {
      const l = pulita.slice(s.dove + s.lungo).match(/^\s*(?:livello )?(base|intermedio|avanzato|esperto)\b/i)?.[1];
      aggiungi({ sezione: 'tecniche', voce: { id: nuovoId(), voce: s.voce.nome, livello: l ? l[0].toUpperCase() + l.slice(1).toLowerCase() : '' }, origine: r.testo, inLista: true });
    }
    if (!inSezione) continue;
    r.usata = true;
    for (const pezzo of r.testo.replace(/^[^:]{3,40}:/, '').split(/[,;•|·\t]|\s[-–—]\s/).map(pulisciBordi)) {
      if (pezzo.length < 2 || pezzo.length > 40 || pezzo.split(' ').length > 4 || !/\p{L}/u.test(pezzo) || /[.!?]$/.test(pezzo) || cercaIn(pezzo, skillNote).length) continue;
      if (/^(?:livello|ottim|buon|conoscenz|utente|base|intermedi|avanzat|espert|competenz|elaborazione|comunicazione|creazione|sicurezza|risoluzione)/i.test(pezzo)) continue;
      aggiungi({ sezione: 'tecniche', voce: { id: nuovoId(), voce: pezzo, livello: '' }, origine: r.testo, inLista: false });
    }
  }

  /* Soft skill */
  const softNote = termini(liste, 'soft');
  for (const r of righe) if (!r.titolo && r.parte !== 'esperienze' && r.parte !== 'istruzione') for (const s of cercaIn(r.testo, softNote)) {
    aggiungi({ sezione: 'soft', voce: { id: nuovoId(), voce: s.voce.nome }, origine: r.testo, inLista: true });
    if (r.parte === 'soft') r.usata = true;
  }

  /* Sintesi e ruolo attuale */
  const sintesi = della('sintesi').map(r => { r.usata = true; return r.testo; }).join(' ');
  const inTesta = righe.slice(0, 8).find(r => !r.titolo && !r.usata && r.testo.length < 60 && trovaRuolo(r.testo, liste, ruoliNoti));
  if (inTesta) inTesta.usata = true;
  const attuale = trovate.filter(t => t.sezione === 'esperienze').sort((a, b) => (b.voce.al || '9999').localeCompare(a.voce.al || '9999') || b.voce.dal.localeCompare(a.voce.dal))[0];
  return {
    nome, sintesi, righe: testo, trovate,
    ruolo: inTesta ? pulisci(inTesta.testo) : attuale?.voce.voce ?? '',
    nonUsate: righe.filter(r => !r.usata && r.testo.length > 2).map(r => r.testo)
  };
}
