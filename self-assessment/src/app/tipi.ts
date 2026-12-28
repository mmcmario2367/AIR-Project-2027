/* Tipi dei dati scambiati con il server. */
export type Ruolo = 'compilatore' | 'consulente' | 'amministratore';
export type Stato = 'da compilare' | 'in compilazione' | 'inviato' | 'da chiarire' | 'validato';
export type Frequenza = 'giorno' | 'settimana' | 'mese' | 'trimestre' | 'anno' | '';

export interface Utente { id: string; nome: string; ruolo: Ruolo; aree: string[]; attivo: boolean }
export interface Area { id: string; nome: string; ordine: number; responsabile: string; referenti: string }
export interface Attivita {
  id: string; nome: string; descrizione: string; chi: string;
  /** minuti per occorrenza */
  minuti: number | null;
  /** quante volte nel periodo indicato dalla frequenza */
  volume: number | null;
  frequenza: Frequenza; sistemi: string;
  automazione: 'manuale' | 'parziale' | 'automatica' | '';
  criticita: 'bassa' | 'media' | 'alta' | '';
  /** quota di pratiche da rifare, in percentuale */
  rilavorazioni: number | null;
  problemi: string; idee: string;
}
export interface Commento { autore: string; nome: string; data: string; testo: string; evento?: boolean }
export interface Processo {
  id: string; area: string; nome: string; descrizione: string; referente: string; attivita: Attivita[];
  stato: Stato; versione: number; commenti: Commento[]; proposto: boolean;
  /** conversazione con cui il compilatore ha descritto il processo */
  intervista?: { da: 'io' | 'sa'; testo: string }[];
  creato: string; creatoDa: string; aggiornato: string; aggiornatoDa: string; inviato: string;
}
export interface VoceDiario { id: string; processo: string; attivita: string; autore: string; data: string; minuti: number; quantita: number; nota: string; creato: string }
export interface UseCase { id: string; nome: string; area: string; leva: string; descrizione: string; riduzione: number; attivita: string[]; note: string; creato: string; aggiornato: string; autore: string }
export interface StatoAi { ai: boolean; cloud: boolean; finale: string; modello: string; modelli: string[] }
export interface Dati { aree: Area[]; processi: Processo[]; diario: VoceDiario[]; utente: Utente; utenti?: Utente[]; usecase?: UseCase[]; ai: StatoAi }
