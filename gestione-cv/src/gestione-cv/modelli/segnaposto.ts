/* Riempie un file Word con segnaposto: {{nome}} per un valore, {{#esperienze}} … {{/esperienze}} per ripetere paragrafi o righe di tabella,
   {{#ha_lingue}} … {{/ha_lingue}} per mostrare una parte solo se c'è qualcosa da scrivere. */
import type { Valori } from './contenuto';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const TAG = /\{\{\s*([#/]?)\s*(\w+)\s*\}\}/g;
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const tutti = (n: Element | Document, nome: string) => [...n.getElementsByTagNameNS(W, nome)];
const e = (n: Node, nome: string): n is Element => n.nodeType === 1 && (n as Element).namespaceURI === W && (n as Element).localName === nome;
const apre = (testo: string) => testo.match(/\{\{\s*#\s*(\w+)\s*\}\}/)?.[1];
const chiude = (testo: string, nome: string) => new RegExp(`\\{\\{\\s*/\\s*${nome}\\s*\\}\\}`).test(testo);

/** Word può spezzare un segnaposto in più parti: lo riporta tutto nella prima. */
function ricomponi(p: Element) {
  const pezzi = tutti(p, 't');
  const testo = pezzi.map(t => t.textContent ?? '').join('');
  if (!testo.includes('{{')) return;
  const inizi: number[] = [];
  pezzi.reduce((n, t) => { inizi.push(n); return n + (t.textContent ?? '').length; }, 0);
  const di = (pos: number) => { let i = pezzi.length - 1; while (i > 0 && inizi[i] > pos) i--; return i; };
  const nuovi = pezzi.map(() => '');
  let da = 0;
  const copia = (fino: number) => { for (; da < fino; da++) nuovi[di(da)] += testo[da]; };
  for (const m of testo.matchAll(TAG)) {
    copia(m.index);
    nuovi[di(m.index)] += m[0];
    da = m.index + m[0].length;
  }
  copia(testo.length);
  pezzi.forEach((t, i) => scrivi(t, nuovi[i]));
}
function scrivi(t: Element, testo: string) {
  t.textContent = testo;
  t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
}

/** Toglie i marcatori di un blocco ripetuto e i paragrafi, o le righe, che contenevano solo quelli. */
function togliMarcatori(nodi: Element[], nome: string): Element[] {
  const re = new RegExp(`\\{\\{\\s*[#/]\\s*${nome}\\s*\\}\\}`, 'g');
  return nodi.filter(n => {
    const paragrafi = e(n, 'p') ? [n] : tutti(n, 'p');
    let tolti = false;
    for (const p of paragrafi) {
      const prima = p.textContent ?? '';
      if (!prima.match(re)) continue;
      tolti = true;
      tutti(p, 't').forEach(t => { if ((t.textContent ?? '').match(re)) scrivi(t, (t.textContent ?? '').replace(re, '')); });
      const cella = p.parentNode as Element | null;
      if (p !== n && !(p.textContent ?? '').trim() && cella && [...cella.childNodes].filter(x => e(x, 'p')).length > 1) cella.removeChild(p);
    }
    return !(tolti && !(n.textContent ?? '').trim());
  });
}

function riempi(contenitore: Element, valori: Valori) {
  const figli = [...contenitore.childNodes];
  for (let i = 0; i < figli.length; i++) {
    const n = figli[i];
    if (n.nodeType !== 1) continue;
    const el = n as Element, testo = el.textContent ?? '';
    if (!testo.includes('{{')) continue;
    const nome = apre(testo);
    if (nome) {
      let fine = i;
      while (fine < figli.length && !chiude(figli[fine].textContent ?? '', nome)) fine++;
      if (fine === figli.length) throw new Error(`Manca la chiusura {{/${nome}}} allo stesso livello dell’apertura.`);
      // Se apertura e chiusura stanno nello stesso elemento, si ripete una riga (celle diverse) o un paragrafo; altrimenti si scende.
      const stessaRiga = fine === i && e(el, 'tr') && [...el.childNodes].every(c => { const t = c.textContent ?? ''; return !(apre(t) === nome && chiude(t, nome)); });
      if (fine > i || stessaRiga || e(el, 'p')) {
        const originali = figli.slice(i, fine + 1).filter((x): x is Element => x.nodeType === 1);
        const v = valori[nome];
        const giri = Array.isArray(v) ? v : v ? [{}] : [];
        for (const giro of giri) {
          const copie = togliMarcatori(originali.map(o => o.cloneNode(true) as Element), nome);
          const cornice = contenitore.ownerDocument.createElementNS(W, 'w:body');
          copie.forEach(c => cornice.appendChild(c));
          riempi(cornice, { ...valori, ...giro });
          while (cornice.firstChild) contenitore.insertBefore(cornice.firstChild, figli[i]);
        }
        originali.forEach(o => contenitore.removeChild(o));
        i = fine;
        continue;
      }
    }
    if (e(el, 'p')) riempiParagrafo(el, valori);
    else riempi(el, valori);
  }
  if (e(contenitore, 'tc') && ![...contenitore.childNodes].some(x => e(x, 'p'))) contenitore.appendChild(contenitore.ownerDocument.createElementNS(W, 'w:p'));
}

function riempiParagrafo(p: Element, valori: Valori) {
  for (const t of tutti(p, 't')) {
    const testo = t.textContent ?? '';
    if (!testo.includes('{{')) continue;
    const righe = testo.replace(TAG, (_, segno: string, nome: string) => (segno ? '' : typeof valori[nome] === 'string' ? (valori[nome] as string) : '')).split('\n');
    scrivi(t, righe[0]);
    let dopo: Element = t;
    for (const riga of righe.slice(1)) {
      const br = p.ownerDocument.createElementNS(W, 'w:br'), altra = p.ownerDocument.createElementNS(W, 'w:t');
      scrivi(altra, riga);
      dopo.after(br, altra);
      dopo = altra;
    }
  }
}

const partiCon = (nomi: string[]) => nomi.filter(n => /^word\/(document|header\d*|footer\d*)\.xml$/.test(n));

async function apri(dati: ArrayBuffer | Uint8Array) {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(dati).catch(() => { throw new Error('Il file non è un documento Word .docx valido.'); });
  if (!zip.file('word/document.xml')) throw new Error('Il file non è un documento Word .docx valido.');
  return zip;
}
function leggiXml(testo: string) {
  const xml = new DOMParser().parseFromString(testo, 'application/xml');
  if (xml.getElementsByTagName('parsererror').length) throw new Error('Il contenuto del file Word non si può leggere.');
  tutti(xml, 'p').forEach(ricomponi);
  return xml;
}

export async function riempiWord(modello: ArrayBuffer | Uint8Array, valori: Valori): Promise<Blob> {
  const zip = await apri(modello);
  for (const nome of partiCon(Object.keys(zip.files))) {
    const xml = leggiXml(await zip.file(nome)!.async('string'));
    const radice = xml.documentElement;
    riempi(radice.localName === 'document' ? tutti(radice, 'body')[0] : radice, valori);
    zip.file(nome, new XMLSerializer().serializeToString(xml));
  }
  return new Blob([await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' })], { type: DOCX });
}

/** Controlla un modello caricato. Restituisce i problemi trovati: elenco vuoto se il modello si può usare. */
export async function controllaModello(modello: ArrayBuffer | Uint8Array, esempio: Valori): Promise<string[]> {
  const zip = await apri(modello);
  const problemi = new Set<string>(), usati = new Set<string>();
  for (const nome of partiCon(Object.keys(zip.files))) {
    const xml = leggiXml(await zip.file(nome)!.async('string'));
    const aperti: string[] = [];
    for (const m of (xml.documentElement.textContent ?? '').matchAll(TAG)) {
      const [, segno, campo] = m;
      usati.add(campo);
      const attorno = aperti.map(a => esempio[a]).filter(Array.isArray).map(a => (a as Valori[])[0]);
      const valore = attorno.reduceRight<Valori[string] | undefined>((v, a) => v ?? a?.[campo], undefined) ?? esempio[campo];
      if (segno === '/') {
        if (aperti.pop() !== campo) problemi.add(`{{/${campo}}} non chiude un blocco aperto subito prima.`);
      } else if (valore === undefined) problemi.add(`{{${segno}${campo}}} non è un segnaposto riconosciuto in quel punto.`);
      else if (segno === '#') {
        if (typeof valore === 'string') problemi.add(`{{#${campo}}} non si può ripetere: scrivi {{${campo}}}.`);
        aperti.push(campo);
      } else if (typeof valore !== 'string') problemi.add(`{{${campo}}} è un elenco: usa {{#${campo}}} … {{/${campo}}}.`);
    }
    aperti.forEach(a => problemi.add(`Manca la chiusura {{/${a}}}.`));
  }
  if (!usati.has('nome')) problemi.add('Manca il segnaposto {{nome}}: senza, il CV non direbbe a chi appartiene.');
  if (!problemi.size) await riempiWord(modello, esempio).catch(x => problemi.add((x as Error).message));
  return [...problemi];
}
