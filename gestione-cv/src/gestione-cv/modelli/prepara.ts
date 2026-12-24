/* Prepara un modello Word qualsiasi, per esempio quello richiesto da una gara: l'AI propone dove mettere i segnaposto, qui si applicano e si controllano.
   L'AI vede solo il testo dei paragrafi e non tocca il file: grafica, tabelle e immagini restano quelle originali. */
import { senzaContatti } from '../lettura/leggiConAi';
import type { Valori } from './contenuto';
import { controllaModello } from './segnaposto';

export interface RichiestaModello { paragrafi: string[]; /** modifiche e problemi del tentativo precedente */ precedenti?: string }
export interface Modifica { id: string; azione: 'scrivi' | 'prima' | 'dopo' | 'elimina'; testo: string }
export interface RispostaModello { modifiche: Modifica[]; note: string }

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', SPAZIO = 'http://www.w3.org/XML/1998/namespace';
const PARTI = /^word\/(document|header\d*|footer\d*)\.xml$/;
const el = (n: Node | null, nome: string): n is Element => !!n && n.nodeType === 1 && (n as Element).namespaceURI === W && (n as Element).localName === nome;
const tutti = (n: Element | Document, nome: string) => [...n.getElementsByTagNameNS(W, nome)];
const sopra = (n: Element, nome: string): Element | null => { for (let p: Node | null = n.parentNode; p; p = p.parentNode) { const x: Node = p; if (el(x, nome)) return x; } return null; };
const figli = (n: Element, nome: string) => [...n.childNodes].filter((x): x is Element => el(x, nome));

interface Paragrafo { id: string; nodo: Element; testo: string; dove: string }
/** Pezzi di testo di un paragrafo, con tabulazioni e a capo. */
const pezziDi = (p: Element) => [...p.getElementsByTagNameNS(W, '*')].filter(x => (['t', 'br'].includes(x.localName) || (x.localName === 'tab' && el(x.parentNode, 'r'))) && sopra(x, 'p') === p);
const testoDi = (x: Element) => (el(x, 't') ? x.textContent ?? '' : el(x, 'tab') ? '\t' : '\n');

async function apri(dati: Uint8Array) {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(dati).catch(() => { throw new Error('Il file non è un documento Word .docx valido. Se è un .doc o un PDF, aprilo in Word e salvalo come .docx.'); });
  if (!zip.file('word/document.xml')) throw new Error('Il file non è un documento Word .docx valido.');
  const parti: { nome: string; xml: Document; paragrafi: Paragrafo[] }[] = [];
  for (const nome of Object.keys(zip.files).filter(n => PARTI.test(n)).sort()) {
    const xml = new DOMParser().parseFromString(await zip.file(nome)!.async('string'), 'application/xml');
    if (xml.getElementsByTagName('parsererror').length) throw new Error('Il contenuto del file Word non si può leggere.');
    const sigla = nome === 'word/document.xml' ? 'p' : `${nome.slice(5, -4)}-`, tabelle = tutti(xml, 'tbl');
    parti.push({
      nome, xml, paragrafi: tutti(xml, 'p').filter(p => !sopra(p, 'p')).map((nodo, i) => {
        const cella = sopra(nodo, 'tc'), riga = cella && sopra(cella, 'tr'), tabella = riga && sopra(riga, 'tbl');
        const dove = tabella ? `tabella ${tabelle.indexOf(tabella) + 1}, riga ${figli(tabella, 'tr').indexOf(riga) + 1}, cella ${figli(riga, 'tc').indexOf(cella) + 1} di ${figli(riga, 'tc').length}` : nome === 'word/document.xml' ? 'testo' : /header/.test(nome) ? 'intestazione di pagina' : 'piè di pagina';
        return { id: `${sigla}${i + 1}`, nodo, testo: pezziDi(nodo).map(testoDi).join(''), dove };
      })
    });
  }
  return { zip, parti };
}
export async function paragrafiDi(dati: Uint8Array): Promise<string[]> {
  const { parti } = await apri(dati);
  return parti.flatMap(x => x.paragrafi.map(p => `[${p.id}] (${p.dove}) ${senzaContatti(p.testo).replace(/\n/g, ' ⏎ ')}`));
}

/** Scrive un testo in una parte di carattere già esistente. */
function inserisci(r: Element, testo: string) {
  const d = r.ownerDocument;
  for (const t of testo.split(/(\t|\n)/)) {
    if (!t) continue;
    const x = d.createElementNS(W, t === '\t' ? 'w:tab' : t === '\n' ? 'w:br' : 'w:t');
    if (t !== '\t' && t !== '\n') { x.textContent = t; x.setAttributeNS(SPAZIO, 'xml:space', 'preserve'); }
    r.appendChild(x);
  }
}
/** Cambia il testo di un paragrafo. La parte iniziale che resta uguale, di solito l'etichetta, conserva il suo aspetto. */
function scrivi(p: Element, nuovo: string) {
  const pezzi = pezziDi(p);
  let uguali = 0, resto = nuovo;
  while (uguali < pezzi.length && testoDi(pezzi[uguali]) && resto.startsWith(testoDi(pezzi[uguali]))) resto = resto.slice(testoDi(pezzi[uguali++]).length);
  const modello = (pezzi[uguali] ?? pezzi.at(-1))?.parentNode as Element | undefined;
  const r = p.ownerDocument.createElementNS(W, 'w:r'), aspetto = modello && el(modello, 'r') ? figli(modello, 'rPr')[0] : undefined;
  if (aspetto) r.appendChild(aspetto.cloneNode(true));
  else {
    // Paragrafo vuoto: l'aspetto previsto per il testo sta nelle proprietà del paragrafo.
    const segno = figli(p, 'pPr')[0] && figli(figli(p, 'pPr')[0], 'rPr')[0];
    if (segno) { const c = p.ownerDocument.createElementNS(W, 'w:rPr'); [...segno.childNodes].filter(x => !el(x, 'ins') && !el(x, 'del')).forEach(x => c.appendChild(x.cloneNode(true))); r.appendChild(c); }
  }
  inserisci(r, resto);
  pezzi.slice(uguali).forEach(x => x.parentNode!.removeChild(x));
  if (!resto) return;
  let dopo: Node | null = uguali ? pezzi[uguali - 1] : null;
  while (dopo && dopo.parentNode !== p) dopo = dopo.parentNode;
  const primo = dopo ? dopo.nextSibling : [...p.childNodes].find(x => !el(x, 'pPr')) ?? null;
  p.insertBefore(r, primo);
}
function elimina(p: Element) {
  const cella = sopra(p, 'tc'), casa = p.parentNode as Element;
  casa.removeChild(p);
  if (!cella || tutti(cella, 'p').length) return;
  const riga = sopra(cella, 'tr')!, tabella = sopra(riga, 'tbl')!;
  if (!tutti(riga, 'p').length && figli(tabella, 'tr').length > 1) tabella.removeChild(riga);
}

export async function applica(dati: Uint8Array, modifiche: Modifica[]): Promise<Uint8Array> {
  const { zip, parti } = await apri(dati), noti = new Map(parti.flatMap(x => x.paragrafi.map(p => [p.id, p.nodo] as const)));
  const buone = modifiche.filter(m => noti.has(m.id)), ultimo = new Map<string, Element>();
  const accanto = (p: Element, testo: string) => {
    const n = p.cloneNode(true) as Element;
    // Sezioni e immagini non si duplicano.
    [...n.childNodes].filter(x => !el(x, 'pPr') && !(el(x, 'r') && tutti(x, 't').length)).forEach(x => n.removeChild(x));
    [...tutti(n, 'sectPr'), ...tutti(n, 'drawing'), ...tutti(n, 'pict')].forEach(x => x.parentNode!.removeChild(x));
    pezziDi(n).forEach((x, i) => { if (i) x.parentNode!.removeChild(x); else if (el(x, 't')) x.textContent = ''; });
    scrivi(n, testo);
    return n;
  };
  for (const m of buone) {
    const p = noti.get(m.id)!;
    if (m.azione === 'prima') p.parentNode!.insertBefore(accanto(p, m.testo), p);
    if (m.azione === 'dopo') { const n = accanto(p, m.testo), da = ultimo.get(m.id) ?? p; da.parentNode!.insertBefore(n, da.nextSibling); ultimo.set(m.id, n); }
  }
  for (const m of buone) if (m.azione === 'scrivi') scrivi(noti.get(m.id)!, m.testo);
  for (const m of buone) if (m.azione === 'elimina' && noti.get(m.id)!.parentNode && !tutti(noti.get(m.id)!, 'sectPr').length) elimina(noti.get(m.id)!);
  // Una cella deve contenere almeno un paragrafo, altrimenti Word non apre il file.
  for (const { nome, xml } of parti) {
    tutti(xml, 'tc').filter(c => !el(c.lastChild, 'p')).forEach(c => c.appendChild(xml.createElementNS(W, 'w:p')));
    zip.file(nome, new XMLSerializer().serializeToString(xml), { createFolders: false });
  }
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export const haSegnaposto = async (dati: Uint8Array) => (await paragrafiDi(dati)).some(p => /\{\{.*?\}\}/.test(p));
/** Tiene solo le modifiche ben formate: la risposta può arrivare incollata a mano. */
export function leggiRisposta(v: unknown): RispostaModello {
  const r = v as Partial<RispostaModello> | null, azioni = ['scrivi', 'prima', 'dopo', 'elimina'];
  const modifiche = (Array.isArray(r?.modifiche) ? r.modifiche : []).filter(m => m && typeof m.id === 'string' && azioni.includes(m.azione)).map(m => ({ ...m, testo: typeof m.testo === 'string' ? m.testo.replace(/ ?⏎ ?/g, '\n') : '' }));
  if (!modifiche.length) throw new Error('La risposta non contiene modifiche al modello.');
  return { modifiche, note: typeof r?.note === 'string' ? r.note : '' };
}
/** Applica una risposta e controlla il risultato. */
export async function prova(dati: Uint8Array, risposta: RispostaModello, esempio: Valori): Promise<{ file: Uint8Array; problemi: string[] }> {
  const file = await applica(dati, risposta.modifiche);
  return { file, problemi: await controllaModello(file, esempio) };
}
export const conProblemi = (r: RispostaModello, problemi: string[]) => `${JSON.stringify(r.modifiche)}\nProblemi trovati:\n- ${problemi.join('\n- ')}`;
