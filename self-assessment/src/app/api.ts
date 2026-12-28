/* Richieste al server. Ogni errore arriva con un testo già adatto all'utente. */
import type { Dati, Processo, StatoAi, UseCase, Utente, VoceDiario, Area } from './tipi';

async function leggi<T>(r: Response): Promise<T> {
  const esito = await r.json().catch(() => null);
  if (r.status === 401) throw new Error('La sessione è scaduta: ricarica la pagina e accedi di nuovo.');
  if (!r.ok || !esito) throw new Error(esito?.errore ?? 'La richiesta non è riuscita: riprova.');
  return esito as T;
}
async function manda<T>(percorso: string, dati: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(`./api/${percorso}`, { method: 'POST', headers: { 'content-type': 'application/json', 'X-SA': '1' }, body: JSON.stringify(dati) }); }
  catch { throw new Error('Il server non risponde: controlla la connessione o che sia avviato.'); }
  return leggi<T>(r);
}
export async function leggiDati(): Promise<Dati> {
  let r: Response;
  try { r = await fetch('./api/dati'); } catch { throw new Error('Il server non risponde: controlla la connessione o che sia avviato.'); }
  return leggi<Dati>(r);
}

export type BozzaProcesso = Partial<Processo> & { area: string; nome: string; invia?: boolean };
export const salvaProcesso = (p: BozzaProcesso) => manda<{ processo: Processo }>('processo', p).then(r => r.processo);
export const eliminaProcesso = (id: string) => manda('processo/elimina', { id });
export const commenta = (id: string, testo: string, stato?: string) => manda<{ processo: Processo }>('commento', { id, testo, stato }).then(r => r.processo);
export const aggiungiDiario = (v: Omit<VoceDiario, 'id' | 'autore' | 'creato'>) => manda<{ voce: VoceDiario }>('diario', v).then(r => r.voce);
export const eliminaDiario = (id: string) => manda('diario/elimina', { id });
export const salvaUseCase = (u: Partial<UseCase>) => manda<{ usecase: UseCase }>('usecase', u).then(r => r.usecase);
export const eliminaUseCase = (id: string) => manda('usecase/elimina', { id });
export const salvaUtente = (u: { email: string; nome: string; ruolo: string; aree: string[]; disattivo?: boolean; nuovaPassword?: boolean }) => manda<{ utente: Utente; password: string }>('utente', u);
export const salvaArea = (a: Pick<Area, 'id' | 'responsabile' | 'referenti'>) => manda<{ area: Area }>('area', a).then(r => r.area);
export const cambiaPassword = (vecchia: string, nuova: string) => manda('password', { vecchia, nuova });
export const caricaCatalogo = () => manda<{ aggiunti: number }>('catalogo', {});
export const caricaProva = () => manda<{ aggiunti: number }>('prova', {});
export const ripristina = (backup: unknown) => manda('ripristina', backup);
export const salvaImpostazioni = (d: { chiave?: string; modello?: string; togli?: boolean }) => manda<StatoAi>('impostazioni', d);
export const verificaAi = () => manda('ai/verifica', {});

export interface PropostaAttivita { note: string; attivita: { nome: string; descrizione: string; chi: string; sistemi: string; frequenza: string; automazione: string }[] }
export const proponiAttivita = (processo: string, testo: string) => manda<PropostaAttivita>('ai/attivita', { processo, testo });
export interface Sintesi { sintesi: string; hotspot: { attivita: string; motivo: string }[]; usecase: { nome: string; leva: string; attivita: string[]; perche: string }[]; incoerenze: string[]; domande: string[] }
export const chiediSintesi = (area: string) => manda<Sintesi>('ai/sintesi', { area });

export interface PassoAi { id: string; nome: string; chi: string; minuti: number | null; volume: number | null; frequenza: string; sistemi: string; automazione: string; rilavorazioni: number | null; problemi: string }
export interface TurnoAi { risposta: string; scelte: string[]; descrizione: string; finito: boolean; attivita: PassoAi[] }
export const turnoIntervista = (processo: Processo, messaggi: { da: 'io' | 'sa'; testo: string }[]) => manda<TurnoAi>('ai/intervista', { processo, messaggi });
