/* Campi e controlli di ogni sezione: li usano i moduli, le tabelle e la revisione di un CV caricato. */
import { voceInLista } from './archivio';
import { chiave, leggiData, mostraData, periodo } from './testo';
import { LIVELLI_COMPETENZA, nuovoId, type Liste, type NomeLista, type Sezione, type Voce } from './tipi';

export interface Campo {
  k: string;
  etichetta: string;
  tipo: 'lista' | 'suggerita' | 'scelta' | 'data' | 'anno' | 'flag' | 'testo' | 'lungo';
  lista?: NomeLista;
  obbligatorio?: boolean;
  suggerimento?: string;
  scelte?: (l: Liste) => string[];
  /** campo che restringe le voci della lista (es. il settore per i clienti) */
  secondo?: string;
}
const voce = (etichetta: string, lista: NomeLista, altro: Partial<Campo> = {}): Campo => ({ k: 'voce', etichetta, tipo: 'lista', lista, obbligatorio: true, ...altro });

export const SEZIONE: Record<Sezione, { titolo: string; una: string; lista: NomeLista; campi: Campo[] }> = {
  tecniche: { titolo: 'Competenze tecniche', una: 'competenza tecnica', lista: 'tecniche', campi: [voce('Competenza', 'tecniche'), { k: 'livello', etichetta: 'Livello', tipo: 'scelta', scelte: () => LIVELLI_COMPETENZA }] },
  soft: { titolo: 'Soft skill', una: 'soft skill', lista: 'soft', campi: [voce('Soft skill', 'soft')] },
  lingue: { titolo: 'Lingue', una: 'lingua', lista: 'lingue', campi: [voce('Lingua', 'lingue'), { k: 'livello', etichetta: 'Livello', tipo: 'scelta', scelte: l => l.livelliLingua }] },
  certificazioni: {
    titolo: 'Certificazioni', una: 'certificazione', lista: 'certificazioni',
    campi: [voce('Certificazione', 'certificazioni'), { k: 'conseguita', etichetta: 'Conseguita', tipo: 'data', suggerimento: 'Mese e anno' }, { k: 'scadenza', etichetta: 'Scadenza', tipo: 'data', suggerimento: 'Mese e anno' }, { k: 'perpetua', etichetta: 'Perpetua: non ha scadenza', tipo: 'flag' }]
  },
  esperienze: {
    titolo: 'Esperienze', una: 'esperienza', lista: 'ruoli',
    campi: [
      voce('Ruolo', 'ruoli'),
      { k: 'settore', etichetta: 'Settore', tipo: 'scelta', scelte: l => l.settori.map(s => s.nome) }, { k: 'azienda', etichetta: 'Azienda o cliente', tipo: 'suggerita', lista: 'clienti', secondo: 'settore', obbligatorio: true, suggerimento: 'Dall’elenco oppure scritto a mano' },
      { k: 'dal', etichetta: 'Dal', tipo: 'data', obbligatorio: true, suggerimento: 'Mese e anno' }, { k: 'al', etichetta: 'Al', tipo: 'data', suggerimento: 'Vuoto se in corso' },
      { k: 'descrizione', etichetta: 'Descrizione', tipo: 'lungo' }
    ]
  },
  istruzione: {
    titolo: 'Istruzione', una: 'titolo di studio', lista: 'istruzione',
    campi: [{ k: 'livello', etichetta: 'Livello di istruzione', tipo: 'scelta', obbligatorio: true, scelte: l => l.livelliIstruzione }, voce('Titolo di studio', 'istruzione', { secondo: 'livello' }), { k: 'istituto', etichetta: 'Istituto', tipo: 'testo' }, { k: 'anno', etichetta: 'Anno', tipo: 'anno', suggerimento: 'Anno di conseguimento, quattro cifre' }]
  }
};
export const ETICHETTA_LISTA: Record<NomeLista, string> = {
  tecniche: 'Competenze tecniche', soft: 'Soft skill', lingue: 'Lingue', certificazioni: 'Certificazioni', ruoli: 'Ruoli', settori: 'Settori', clienti: 'Clienti', istruzione: 'Titoli di studio'
};
/** Come si chiama il gruppo di ciascuna lista, dove esiste. */
export const GRUPPO_LISTA: Partial<Record<NomeLista, string>> = { tecniche: 'Dominio', certificazioni: 'Ente', clienti: 'Settore', istruzione: 'Livello di istruzione' };
export const gruppiDi = (liste: Liste, lista: NomeLista) => [...new Set(liste[lista].flatMap(v => v.gruppi ?? []))].sort((a, b) => a.localeCompare(b, 'it'));

export const nuovaVoce = (s: Sezione): Voce => ({ ...Object.fromEntries(SEZIONE[s].campi.map(c => [c.k, ''])), id: nuovoId(), voce: '', ...(s === 'certificazioni' && { ente: '' }), ...(s === 'esperienze' && { cliente: '' }) }) as Voce;

export const PRIMO_ANNO = 1940;
/** Un titolo si consegue in un anno plausibile e non futuro. */
export function erroreAnno(x: string, adesso = new Date().getFullYear()): string {
  if (!/^\d{4}$/.test(x)) return 'Scrivi l’anno con quattro cifre.';
  return Number(x) > adesso ? `L’anno non può essere successivo al ${adesso}.` : Number(x) < PRIMO_ANNO ? `L’anno non può essere precedente al ${PRIMO_ANNO}.` : '';
}

export type Errori = Record<string, string>;
export const FUORI_LISTA = 'Questo valore non è nella lista.';

/** Controlla una voce con i valori già nella forma conservata. In un CV convertito sono ammessi anche valori fuori lista e campi vuoti. */
export function controlla(s: Sezione, v: Voce, liste: Liste, libera = false): Errori {
  const errori: Errori = {};
  for (const c of SEZIONE[s].campi) {
    const x = v[c.k] ?? '';
    if (!x) { if (c.obbligatorio && (!libera || c.k === 'voce')) errori[c.k] = 'Campo da compilare.'; }
    else if (c.tipo === 'lista' && !libera && !voceInLista(liste, c.lista!, x, s === 'istruzione' ? v.livello : undefined)) errori[c.k] = FUORI_LISTA;
    else if (c.tipo === 'scelta' && !libera && !c.scelte!(liste).includes(x)) errori[c.k] = 'Scegli un valore dall’elenco.';
    else if (c.tipo === 'data' && leggiData(mostraData(x)) === null) errori[c.k] = 'Scrivi la data come MM/AAAA oppure AAAA.';
    else if (c.tipo === 'anno' && erroreAnno(x)) errori[c.k] = erroreAnno(x);
  }
  const prima = (a: string, b: string) => !!a && !!b && !errori[a] && b.slice(0, a.length) < a.slice(0, b.length);
  if (s === 'esperienze' && !errori.al && prima(v.dal, v.al)) errori.al = 'La fine viene prima dell’inizio.';
  if (s === 'certificazioni' && !errori.scadenza && prima(v.conseguita, v.scadenza)) errori.scadenza = 'La scadenza viene prima del conseguimento.';
  return errori;
}
/** Riporta i nomi alla grafia della lista, completa l'ente della certificazione e unisce azienda e cliente. */
export function completa(s: Sezione, v: Voce, liste: Liste): Voce {
  const esito = { ...v };
  for (const c of SEZIONE[s].campi) if (c.tipo === 'lista' || c.tipo === 'suggerita') esito[c.k] = voceInLista(liste, c.lista!, v[c.k])?.nome ?? v[c.k];
  if (s === 'certificazioni') esito.ente = voceInLista(liste, 'certificazioni', esito.voce)?.gruppi?.[0] ?? v.ente ?? '';
  if (s === 'certificazioni' && esito.perpetua) esito.scadenza = '';
  if (s === 'esperienze' && esito.cliente) {
    const cliente = voceInLista(liste, 'clienti', esito.cliente)?.nome ?? esito.cliente;
    esito.azienda = !esito.azienda || chiave(esito.azienda) === chiave(cliente) ? cliente : `${esito.azienda}, cliente ${cliente}`;
    esito.cliente = '';
  }
  return esito;
}
/** Riga di dettaglio sotto il nome della voce. */
export function dettaglio(s: Sezione, v: Voce): string {
  const parti = s === 'esperienze' ? [v.azienda, v.settore, periodo(v.dal, v.al)]
    : s === 'istruzione' ? [v.livello, v.istituto, v.anno]
    : s === 'certificazioni' ? [v.ente, v.conseguita && `conseguita ${mostraData(v.conseguita)}`, v.perpetua ? 'perpetua' : v.scadenza && `scade ${mostraData(v.scadenza)}`]
    : s === 'soft' ? [] : [v.livello || 'Livello da indicare'];
  return parti.filter(Boolean).join(' · ');
}
/** Vero se le due voci parlano della stessa cosa, anche con dettagli diversi. */
export const stessaVoce = (s: Sezione, a: Voce, b: Voce) =>
  chiave(a.voce) === chiave(b.voce) && (s !== 'esperienze' || (a.dal.slice(0, 4) === b.dal.slice(0, 4) && chiave(a.azienda) === chiave(b.azienda))) && (s !== 'istruzione' || a.livello === b.livello);
