/* Modelli di CV disponibili e loro uso: file Word, PDF, più CV in una sola volta. */
import type { DocumentoCv, Liste } from '../tipi';
import { valoriPer } from './contenuto';
import { riempiWord } from './segnaposto';

export type ModelloBase = 'standard' | 'europeo' | 'sintetico' | 'competenze';
/** Modello Word con segnaposto caricato da HR. */
export interface ModelloCaricato { id: string; nome: string; file: Uint8Array }
export interface Modello { id: string; nome: string; descrizione: string; base?: ModelloBase; file?: Uint8Array }
export type Formato = 'docx' | 'pdf';

/** Colori aziendali dentro i documenti, dove le variabili del portale non arrivano. */
export const COLORI = { green: '#003324', newgreen: '#045344', aqua: '#8FD7E7', grafite: '#262626', sabbia: '#E6E5E4', bone: '#FDFCFB' };

export const MODELLI_BASE: (Modello & { base: ModelloBase })[] = [
  // Il primo è quello proposto a chi non sceglie.
  { id: 'standard', base: 'standard', nome: 'Standard Spindox', descrizione: 'Formato europeo completo: dati personali, esperienze, istruzione, lingue secondo il quadro europeo e competenze per dominio.' },
  { id: 'europeo', base: 'europeo', nome: 'Formato europeo', descrizione: 'Date ed etichette a sinistra, contenuto a destra, nell’ordine del curriculum europeo.' },
  { id: 'sintetico', base: 'sintetico', nome: 'Sintetico', descrizione: 'Esperienze in una riga, senza descrizioni: per una presentazione rapida.' },
  { id: 'competenze', base: 'competenze', nome: 'Competenze in evidenza', descrizione: 'Tabella di competenze e certificazioni in apertura, poi le esperienze.' }
];

export const tuttiIModelli = (caricati: ModelloCaricato[]): Modello[] => [...MODELLI_BASE, ...caricati.map(m => ({ ...m, descrizione: 'Modello Word caricato da HR.' }))];

export async function creaWord(m: Modello, cv: DocumentoCv, liste: Liste): Promise<Blob> {
  const file = m.file ?? (await (await import('./word')).wordConSegnaposto(m.base!));
  return riempiWord(file, valoriPer(cv, liste));
}
export async function creaCv(m: Modello, formato: Formato, cv: DocumentoCv, liste: Liste): Promise<Blob> {
  if (formato === 'docx') return creaWord(m, cv, liste);
  if (!m.base) throw new Error('Per i modelli caricati il PDF si potrà avere dopo il collegamento a SharePoint: per ora scarica il file Word.');
  return (await import('./pdf')).creaPdf(m.base, cv, liste);
}

export const nomeFile = (cv: { nome: string }, m: Modello, formato: Formato) =>
  `CV_${`${cv.nome || 'senza_nome'}_${m.nome}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\W_]+/g, '_')}.${formato}`;

/** Più CV in un unico file .zip. Due persone con lo stesso nome non si sovrascrivono. */
export async function creaRaccolta(m: Modello, formato: Formato, cv: DocumentoCv[], liste: Liste): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const c of cv) {
    let nome = nomeFile(c, m, formato);
    for (let n = 2; zip.file(nome); n++) nome = nomeFile(c, m, formato).replace(/(_\d+)?\.(\w+)$/, `_${n}.$2`);
    zip.file(nome, await (await creaCv(m, formato, c, liste)).arrayBuffer());
  }
  return zip.generateAsync({ type: 'blob' });
}

export function scarica(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
