/* Dal file al testo, tutto nel browser. Con la lettura AI è il testo ricavato qui, e non il file, a essere inviato. */

export const FORMATI = '.docx,.pdf,.txt';
const MASSIMO = 10 * 1024 * 1024;

/** Restituisce le righe del documento. Lancia un errore con un testo già adatto all'utente. */
export async function leggiFile(file: File): Promise<string[]> {
  if (file.size > MASSIMO) throw new Error('Il file supera i 10 MB: riduci le immagini e riprova.');
  const estensione = file.name.split('.').pop()?.toLowerCase();
  let testo: string;
  if (estensione === 'docx') testo = await provaA(() => daWord(file));
  else if (estensione === 'pdf') testo = await provaA(() => daPdf(file));
  else if (estensione === 'txt') testo = await file.text();
  else if (estensione === 'doc') throw new Error('Il formato .doc non si può leggere: apri il file in Word e salvalo come .docx.');
  else throw new Error('Formato non riconosciuto: carica un file Word (.docx), PDF o di testo.');
  const righe = testo.split(/\r?\n/).map(r => r.replace(/[^\S\t]+/g, ' ').trim()).filter(Boolean);
  if (righe.join('').length < 40) throw new Error('Nel file non c’è testo leggibile. Se è una scansione o un’immagine, serve la versione originale in Word o PDF.');
  return righe;
}

async function provaA(leggi: () => Promise<string>): Promise<string> {
  try {
    return await leggi();
  } catch (e) {
    console.error(e);
    if ((e as Error)?.name === 'PasswordException') throw new Error('Il PDF è protetto da una password: togli la protezione e riprova.');
    throw new Error('Il file non si apre: potrebbe essere danneggiato o protetto. Prova a salvarne una nuova copia.');
  }
}

async function daWord(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return value;
}

async function daPdf(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  // Il modulo di lettura gira nella pagina: così funziona anche nella versione distribuita come unico file HTML.
  (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker ??= await import('pdfjs-dist/build/pdf.worker.mjs');
  const lettura = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
  try {
    const pdf = await lettura.promise;
    const righe: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      righe.push(...righePdf(items.filter((i): i is typeof i & PezzoPdf => 'str' in i)));
    }
    return righe.join('\n');
  } finally {
    await lettura.destroy();
  }
}

export interface PezzoPdf { str: string; transform: number[]; width: number }

/** Ricompone le righe seguendo l'ordine del documento, che di norma rispetta le colonne. */
export function righePdf(pezzi: PezzoPdf[]): string[] {
  const righe: string[] = [];
  let riga = '', y = NaN, fine = 0;
  for (const p of pezzi) {
    if (!p.str) continue;
    const [, , , altezza, x, base] = p.transform;
    const corpo = Math.abs(altezza) || 10;
    if (Math.abs(base - y) > corpo * 0.5 || x < fine - corpo * 2) {
      righe.push(riga);
      riga = '';
    } else if (riga && x - fine > corpo * 1.5) riga += '\t';
    else if (riga && x - fine > corpo * 0.15 && !/\s$/.test(riga)) riga += ' ';
    riga += p.str;
    y = base;
    fine = x + p.width;
  }
  return [...righe, riga].filter(r => r.trim());
}
