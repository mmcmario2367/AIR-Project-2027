/* Collegamento al server che custodisce la chiave API. Se il sito è pubblicato senza quel server, resta la lettura con le regole. */
import type { CvHost } from '../gestione-cv';

export interface StatoAi { ai: boolean; cloud: boolean; finale: string; modello: string; modelli: string[] }

async function manda<T>(percorso: string, dati: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(`./api/${percorso}`, { method: 'POST', headers: { 'content-type': 'application/json', 'X-GCV': '1' }, body: JSON.stringify(dati) }); }
  catch { throw new Error('Il server dell’applicazione non risponde: controlla che sia avviato.'); }
  const esito = await r.json().catch(() => null);
  if (r.status === 401) throw new Error('La sessione è scaduta: ricarica la pagina e accedi di nuovo.');
  if (!r.ok || !esito) throw new Error(esito?.errore ?? 'La richiesta non è riuscita: riprova.');
  return esito;
}
export const leggiStatoAi = async (): Promise<StatoAi | null> => {
  try {
    const r = await fetch('./api/stato');
    return r.ok ? await r.json() : null;
  } catch { return null; }
};
export const salvaImpostazioni = (d: { chiave?: string; modello?: string; togli?: boolean }) => manda<StatoAi>('impostazioni', d);
export const verificaAi = () => manda<{ ok: true }>('verifica', {});
export const chiediAi: NonNullable<CvHost['chiediAi']> = richiesta => manda('leggi-cv', richiesta);
export const chiediModello: NonNullable<CvHost['chiediModello']> = richiesta => manda('prepara-modello', richiesta);
