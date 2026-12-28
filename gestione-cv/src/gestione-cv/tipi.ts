/* Modello dei dati. Il CV è conservato in forma strutturata, una voce per ogni competenza, lingua o esperienza. */

/** Sezioni del CV: ognuna ha la propria data di aggiornamento. */
export type Sezione = 'tecniche' | 'soft' | 'lingue' | 'certificazioni' | 'esperienze' | 'istruzione';
/** Liste validate: le esperienze ne usano tre (ruolo, settore, cliente). */
export type NomeLista = 'tecniche' | 'soft' | 'lingue' | 'certificazioni' | 'ruoli' | 'settori' | 'clienti' | 'istruzione';

export interface VoceLista {
  nome: string;
  /** dominio della competenza, ente della certificazione, settore del cliente, livello del titolo di studio */
  gruppi?: string[];
  /** nomi precedenti o equivalenti, usati solo per riconoscere la voce nei CV caricati */
  alias?: string[];
}
export type Liste = Record<NomeLista, VoceLista[]> & { livelliLingua: string[]; livelliIstruzione: string[] };

/** Le date sono testi «AAAA-MM» oppure «AAAA»; vuote se non indicate. */
export interface Competenza { id: string; voce: string; livello: string }
export interface SoftSkill { id: string; voce: string }
export interface Lingua { id: string; voce: string; livello: string }
export interface Certificazione { id: string; voce: string; ente: string; conseguita: string; scadenza: string; /** «sì» se non scade mai */ perpetua?: string }
/** Azienda e cliente sono un campo solo, «azienda»: «cliente» arriva pieno solo dalla lettura di un CV e viene unito. */
export interface Esperienza { id: string; voce: string; azienda: string; settore: string; cliente: string; dal: string; al: string; descrizione: string }
export interface Titolo { id: string; voce: string; livello: string; istituto: string; anno: string }

export interface VociCv {
  tecniche: Competenza[];
  soft: SoftSkill[];
  lingue: Lingua[];
  certificazioni: Certificazione[];
  esperienze: Esperienza[];
  istruzione: Titolo[];
}
export type VoceDi<S extends Sezione> = VociCv[S][number];
/** Una voce qualsiasi, vista come insieme di campi di testo: serve ai moduli generici. */
export type Voce = { id: string; voce: string } & Record<string, string>;

/** Ciò che serve per comporre un CV: vale per un profilo e per un CV convertito. */
export interface DocumentoCv extends VociCv { nome: string; ruolo: string; email: string; sintesi: string }
export interface Profilo extends DocumentoCv { aggiornato: Partial<Record<Sezione | 'dati', string>> }

export interface Persona { email: string; nome: string; responsabile: string | null; /** posizione nell'organigramma: area, direzione, divisione, unit */ org: string[]; hr?: boolean; /** vede i CV di tutta l'azienda: figure apicali indicate da HR */ visibilita?: 'completa' }
export const LIVELLI_ORG = ['Area', 'Direzione', 'Divisione', 'Unit'];

export type StatoRichiesta = 'attesa' | 'approvata' | 'respinta';
export interface Richiesta {
  id: string;
  lista: NomeLista;
  nome: string;
  gruppo: string;
  motivo: string;
  da: string;
  creata: string;
  stato: StatoRichiesta;
  /** nome con cui la voce è entrata nella lista, se HR lo ha corretto */
  nomeFinale?: string;
  nota?: string;
  decisaIl?: string;
}

/** Convalida di una certificazione: stesso percorso delle voci proposte, attesa e poi decisione di HR. */
export interface Convalida {
  id: string;
  /** i dati sottoposti a HR: dopo l'approvazione sono quelli che entrano nei CV estratti */
  dati: Certificazione;
  da: string;
  creata: string;
  stato: StatoRichiesta;
  nota?: string;
  decisaIl?: string;
}

/** coda: inviata dalla persona; carico: una persona di HR la segue; ente: rinnovo avviato con l'ente certificatore */
export type StatoRinnovo = 'coda' | 'carico' | 'ente' | 'rinnovata' | 'chiusa';
export interface Rinnovo {
  id: string;
  cert: string;
  voce: string;
  ente: string;
  scadenza: string;
  messaggio: string;
  da: string;
  creata: string;
  stato: StatoRinnovo;
  /** chi di HR l'ha presa in carico */
  gestita?: string;
  avviata?: string;
  /** numero di pratica o altro riferimento dato dall'ente */
  riferimento?: string;
  nota?: string;
  conclusa?: string;
}

/** Convalide e rinnovi possono mancare in un archivio nato prima di queste funzioni. */
export interface DatiArchivio { persone: Persona[]; profili: Profilo[]; liste: Liste; richieste: Richiesta[]; convalide?: Convalida[]; rinnovi?: Rinnovo[] }

export const SEZIONI: Sezione[] = ['tecniche', 'soft', 'lingue', 'certificazioni', 'esperienze', 'istruzione'];
export const NOMI_LISTE: NomeLista[] = ['tecniche', 'soft', 'lingue', 'certificazioni', 'ruoli', 'settori', 'clienti', 'istruzione'];
export const LIVELLI_COMPETENZA = ['Base', 'Intermedio', 'Avanzato', 'Esperto'];
export const vociVuote = (): VociCv => ({ tecniche: [], soft: [], lingue: [], certificazioni: [], esperienze: [], istruzione: [] });

let contatore = 0;
export const nuovoId = () => `v${Date.now().toString(36)}${(contatore++).toString(36)}`;
