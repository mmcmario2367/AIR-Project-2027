/* Archivio in memoria. Ogni funzione riceve chi la chiama e applica le regole di gerarchia.ts:
   con SharePoint cambieranno solo la lettura e la scrittura, non le pagine. Nulla viene salvato nel browser. */
import { useSyncExternalStore } from 'react';
import { puoModificare, puoVedere, ruoloDi, trovaPersona, visibiliA } from './gerarchia';
import type { ModelloCaricato } from './modelli/modelli';
import { saveProgress } from './store';
import { statoScadenza } from './scadenze';
import { chiave, oggi, perNome, pulisci } from './testo';
import { NOMI_LISTE, SEZIONI, nuovoId, vociVuote, type Certificazione, type Convalida, type DatiArchivio, type Liste, type NomeLista, type Profilo, type Richiesta, type Rinnovo, type Sezione, type VoceDi, type VoceLista } from './tipi';

export interface Stato extends Required<DatiArchivio> { modelli: ModelloCaricato[]; modelliSpenti: string[] }

const vuoto = (): Stato => ({
  persone: [], profili: [], richieste: [], convalide: [], rinnovi: [], modelli: [], modelliSpenti: [],
  liste: { tecniche: [], soft: [], lingue: [], certificazioni: [], ruoli: [], settori: [], clienti: [], istruzione: [], livelliLingua: [], livelliIstruzione: [] }
});
let stato = vuoto(), avviato = false;
export const archivioAvviato = () => avviato;
const ascoltatori = new Set<() => void>();
const cambia = (parte: Partial<Stato>) => { stato = { ...stato, ...parte }; ascoltatori.forEach(f => f()); };

export const leggiStato = () => stato;
export const useArchivio = () => useSyncExternalStore(f => { ascoltatori.add(f); return () => ascoltatori.delete(f); }, leggiStato);
export const avviaArchivio = (dati: DatiArchivio) => {
  avviato = true;
  stato = { ...vuoto(), ...dati };
  // Una certificazione senza convalida registrata va comunque sottoposta a HR.
  const note = new Set(stato.convalide.map(c => `${c.da}|${c.dati.id}`));
  stato.convalide = [...stato.convalide, ...stato.profili.flatMap(p => p.certificazioni.filter(c => !note.has(`${p.email}|${c.id}`)).map(c => nuovaConvalida(p.email, c)))];
  ascoltatori.forEach(f => f());
};
const nuovaConvalida = (da: string, dati: Certificazione): Convalida => ({ id: nuovoId(), dati, da, creata: oggi(), stato: 'attesa' });

const nega = (perche: string): never => { throw new Error(perche); };
const soloHr = (chi: string) => { if (ruoloDi(stato.persone, chi) !== 'hr') nega('Questa operazione è riservata a HR.'); };

const profiloNuovo = (email: string): Profilo => ({ ...vociVuote(), nome: trovaPersona(stato.persone, email)?.nome ?? email, email, ruolo: '', sintesi: '', aggiornato: {} });

export function leggiProfilo(chi: string, email: string): Profilo {
  if (!puoVedere(stato.persone, chi, email)) nega('Non puoi consultare questo CV.');
  return stato.profili.find(p => p.email.toLowerCase() === email.toLowerCase()) ?? profiloNuovo(email);
}
export const profiliVisibili = (chi: string): Profilo[] => visibiliA(stato.persone, chi).map(p => leggiProfilo(chi, p.email));

export const sezioniComplete = (p: Profilo) => SEZIONI.filter(s => p[s].length > 0).length;

/** Applica una modifica al proprio profilo e aggiorna la data delle sezioni toccate. */
export function modificaProfilo(chi: string, email: string, toccate: (Sezione | 'dati')[], modifica: (p: Profilo) => Partial<Profilo>) {
  if (!puoModificare(chi, email)) nega('Il CV può essere modificato solo dalla persona a cui appartiene.');
  const prima = leggiProfilo(chi, email);
  const dopo: Profilo = { ...prima, ...modifica(prima), email: prima.email, nome: prima.nome };
  dopo.aggiornato = { ...prima.aggiornato, ...Object.fromEntries(toccate.map(s => [s, oggi()])) };
  cambia({ profili: [...stato.profili.filter(p => p.email !== prima.email), dopo], ...allineaCertificazioni(prima, dopo) });
  saveProgress({ ref: 'profilo', done: sezioniComplete(dopo), total: SEZIONI.length });
}
export const salvaVoce = <S extends Sezione>(chi: string, email: string, sezione: S, voce: VoceDi<S>) =>
  modificaProfilo(chi, email, [sezione], p => {
    const voci = p[sezione] as VoceDi<S>[];
    return { [sezione]: voci.some(v => v.id === voce.id) ? voci.map(v => (v.id === voce.id ? voce : v)) : [...voci, voce] };
  });
export const togliVoce = (chi: string, email: string, sezione: Sezione, id: string) =>
  modificaProfilo(chi, email, [sezione], p => ({ [sezione]: (p[sezione] as { id: string }[]).filter(v => v.id !== id) }));

/* Convalida delle certificazioni */

const uguali = (a: Certificazione, b: Certificazione) => (['voce', 'ente', 'conseguita', 'scadenza', 'perpetua'] as const).every(k => (a[k] ?? '') === (b[k] ?? ''));
const convalideDi = (email: string, cert: string) => stato.convalide.filter(c => c.da === email && c.dati.id === cert);
const aperto = (r: Rinnovo) => r.stato === 'coda' || r.stato === 'carico' || r.stato === 'ente';

/** Dopo ogni salvataggio: le certificazioni nuove o cambiate tornano a HR, quelle tolte escono dalle code. */
function allineaCertificazioni(prima: Profilo, dopo: Profilo): Pick<Stato, 'convalide' | 'rinnovi'> {
  let { convalide, rinnovi } = stato;
  const { email } = dopo, attesa = (id: string) => (c: Convalida) => c.stato === 'attesa' && c.da === email && c.dati.id === id;
  for (const c of dopo.certificazioni) {
    const vecchia = prima.certificazioni.find(x => x.id === c.id);
    if (vecchia && uguali(vecchia, c)) continue;
    convalide = convalide.filter(x => !attesa(c.id)(x));
    const valida = convalide.find(x => x.da === email && x.dati.id === c.id && x.stato === 'approvata');
    // Se la persona ripristina i dati già convalidati, non serve una nuova decisione.
    if (valida && uguali(valida.dati, c)) convalide = [{ ...valida }, ...convalide.filter(x => x !== valida)];
    else convalide = [nuovaConvalida(email, c), ...convalide];
  }
  for (const { id } of prima.certificazioni.filter(x => !dopo.certificazioni.some(c => c.id === x.id))) {
    convalide = convalide.filter(x => !attesa(id)(x));
    rinnovi = rinnovi.map(r => (r.da === email && r.cert === id && aperto(r) ? { ...r, stato: 'chiusa', nota: 'La persona ha tolto la certificazione dal profilo.', conclusa: oggi() } : r));
  }
  return { convalide, rinnovi };
}

/** L'ultima decisione, o l'attesa, su una certificazione. */
export const convalidaDi = (email: string, cert: string): Convalida | undefined => convalideDi(email, cert)[0];
/** Il profilo come può uscire dall'applicazione: solo certificazioni convalidate, con gli ultimi dati approvati da HR. */
export const conConvalidate = (p: Profilo): Profilo => ({ ...p, certificazioni: p.certificazioni.flatMap(c => convalideDi(p.email, c.id).find(x => x.stato === 'approvata')?.dati ?? []) });
/** Certificazioni del profilo su cui manca l'approvazione di HR. */
export const daConvalidare = (p: Profilo) => p.certificazioni.filter(c => convalidaDi(p.email, c.id)?.stato !== 'approvata');

export const convalideVisibili = (chi: string) => (ruoloDi(stato.persone, chi) === 'hr' ? stato.convalide : stato.convalide.filter(c => c.da === chi));
export const convalideInAttesa = () => stato.convalide.filter(c => c.stato === 'attesa').length;

const decidi = (chi: string, id: string, esito: Partial<Convalida>) => {
  soloHr(chi);
  if (!stato.convalide.some(c => c.id === id && c.stato === 'attesa')) nega('Questa richiesta non è più in attesa: la persona potrebbe avere cambiato la certificazione.');
  cambia({ convalide: stato.convalide.map(c => (c.id === id ? { ...c, ...esito, decisaIl: oggi() } : c)) });
};
export const convalida = (chi: string, id: string) => decidi(chi, id, { stato: 'approvata', nota: undefined });
export function nonConvalidare(chi: string, id: string, nota: string) {
  soloHr(chi);
  if (!pulisci(nota)) nega('Indica il motivo: la persona lo leggerà.');
  decidi(chi, id, { stato: 'respinta', nota: pulisci(nota) });
}
/** Dopo un rifiuto la persona può chiedere di nuovo la convalida senza cambiare i dati. */
export function richiediConvalida(chi: string, cert: string) {
  const c = leggiProfilo(chi, chi).certificazioni.find(x => x.id === cert) ?? nega('Questa certificazione non è più nel tuo profilo.');
  if (convalidaDi(chi, cert)?.stato !== 'respinta') nega('La convalida è già stata richiesta.');
  cambia({ convalide: [nuovaConvalida(chi, c), ...stato.convalide] });
}

/* Rinnovo delle certificazioni: coda di lavorazione di HR */

/** In ordine di arrivo: la prima inviata è la prima della coda. */
export const rinnoviVisibili = (chi: string) => (ruoloDi(stato.persone, chi) === 'hr' ? stato.rinnovi : stato.rinnovi.filter(r => r.da === chi));
export const rinnoviInCoda = () => stato.rinnovi.filter(r => r.stato === 'coda').length;
/** L'ultima richiesta per la scadenza attuale: dopo che la persona aggiorna la data, si riparte. */
export const rinnovoDi = (chi: string, c: Certificazione) => stato.rinnovi.filter(r => r.da === chi && r.cert === c.id && (aperto(r) || r.scadenza === c.scadenza)).at(-1);

export function chiediRinnovo(chi: string, cert: string, messaggio: string) {
  const c = leggiProfilo(chi, chi).certificazioni.find(x => x.id === cert) ?? nega('Questa certificazione non è più nel tuo profilo.');
  if (convalidaDi(chi, cert)?.stato !== 'approvata') nega('Prima del rinnovo serve la convalida di HR.');
  if (!statoScadenza(c)) nega('Questa certificazione non è scaduta né in scadenza.');
  if (stato.rinnovi.some(r => r.da === chi && r.cert === cert && aperto(r))) nega('Hai già chiesto questo rinnovo.');
  cambia({ rinnovi: [...stato.rinnovi, { id: nuovoId(), cert, voce: c.voce, ente: c.ente, scadenza: c.scadenza, messaggio: pulisci(messaggio), da: chi, creata: oggi(), stato: 'coda' }] });
}
const passaggio = (chi: string, id: string, ammessi: Rinnovo['stato'][], parte: Partial<Rinnovo>) => {
  soloHr(chi);
  const r = stato.rinnovi.find(x => x.id === id);
  if (!r || !ammessi.includes(r.stato)) return nega('Questa richiesta è già passata a un altro stato: riapri la pagina.');
  if (r.stato !== 'coda' && parte.stato !== 'coda' && r.gestita !== chi) nega('Questa richiesta è in carico a un’altra persona di HR.');
  cambia({ rinnovi: stato.rinnovi.map(x => (x === r ? { ...r, ...parte } : x)) });
};
export const prendiInCarico = (chi: string, id: string) => passaggio(chi, id, ['coda'], { stato: 'carico', gestita: chi });
/** Qualsiasi persona di HR può rimettere in coda una richiesta ferma, per esempio durante un'assenza. */
export const rimettiInCoda = (chi: string, id: string) => passaggio(chi, id, ['carico'], { stato: 'coda', gestita: undefined });
export const avviaConEnte = (chi: string, id: string, riferimento: string) => passaggio(chi, id, ['carico'], { stato: 'ente', avviata: oggi(), riferimento: pulisci(riferimento) });
export const segnaRinnovata = (chi: string, id: string) => passaggio(chi, id, ['ente'], { stato: 'rinnovata', conclusa: oggi() });
export function chiudiSenzaRinnovo(chi: string, id: string, nota: string) {
  soloHr(chi);
  if (!pulisci(nota)) nega('Indica il motivo: la persona lo leggerà.');
  passaggio(chi, id, ['carico', 'ente'], { stato: 'chiusa', nota: pulisci(nota), conclusa: oggi() });
}

/* Liste validate */

/** Cerca una voce per nome, senza badare a maiuscole, accenti e spazi. Un titolo di studio vale solo per i livelli previsti dalla lista. */
export const voceInLista = (liste: Liste, lista: NomeLista, nome: string, gruppo?: string) => {
  const k = chiave(nome);
  return k ? liste[lista].find(v => chiave(v.nome) === k && (lista !== 'istruzione' || !gruppo || !!v.gruppi?.includes(gruppo))) : undefined;
};

/** Aggiunge una voce alla lista; se il nome c'è già, vi aggiunge il gruppo e il nome equivalente. */
function conVoce(lista: VoceLista[], nome: string, gruppo: string, alias = ''): VoceLista[] {
  const unisci = (a: string[] | undefined, b: string) => (b && !a?.includes(b) ? [...(a ?? []), b] : a);
  const completa = (v: VoceLista): VoceLista => ({ ...v, gruppi: unisci(v.gruppi, gruppo), alias: unisci(v.alias, alias) });
  return lista.some(v => chiave(v.nome) === chiave(nome)) ? lista.map(v => (chiave(v.nome) === chiave(nome) ? completa(v) : v)) : [...lista, completa({ nome })].sort(perNome);
}

/** Sostituisce le liste presenti nel file. Le voci approvate da HR e assenti dal file restano disponibili. */
export function sostituisciListe(chi: string, nuove: Partial<Liste>): string[] {
  soloHr(chi);
  const liste = { ...stato.liste, ...nuove }, tenute: string[] = [];
  for (const lista of NOMI_LISTE) {
    if (!nuove[lista]) continue;
    for (const r of stato.richieste) {
      if (r.lista !== lista || r.stato !== 'approvata' || voceInLista(liste, lista, r.nomeFinale!, r.gruppo)) continue;
      liste[lista] = conVoce(liste[lista], r.nomeFinale!, r.gruppo);
      tenute.push(r.nomeFinale!);
    }
  }
  cambia({ liste });
  return tenute;
}

/* Richieste di nuove voci */

export type NuovaRichiesta = Pick<Richiesta, 'lista' | 'nome' | 'gruppo' | 'motivo'>;

export function proponiVoce(chi: string, r: NuovaRichiesta) {
  if (!trovaPersona(stato.persone, chi)) nega('Utente non riconosciuto.');
  const nome = pulisci(r.nome);
  if (!nome) nega('Scrivi il nome della voce da proporre.');
  if (voceInLista(stato.liste, r.lista, nome, r.gruppo)) nega(`«${nome}» è già nella lista: puoi selezionarla.`);
  if (stato.richieste.some(x => x.stato === 'attesa' && x.lista === r.lista && x.da === chi && chiave(x.nome) === chiave(nome))) nega(`Hai già proposto «${nome}»: è in attesa di HR.`);
  cambia({ richieste: [{ ...r, nome, motivo: pulisci(r.motivo), id: nuovoId(), da: chi, creata: oggi(), stato: 'attesa' }, ...stato.richieste] });
}

export const richiesteVisibili = (chi: string) => (ruoloDi(stato.persone, chi) === 'hr' ? stato.richieste : stato.richieste.filter(r => r.da === chi));
export const inAttesa = () => stato.richieste.filter(r => r.stato === 'attesa').length;

/** L'approvazione aggiunge la voce alla lista. Chi l'ha proposta la seleziona poi nel proprio profilo. */
export function approvaRichiesta(chi: string, id: string, nomeFinale: string, gruppo: string) {
  soloHr(chi);
  const r = stato.richieste.find(x => x.id === id && x.stato === 'attesa') ?? nega('Questa richiesta è già stata conclusa.');
  const nome = pulisci(nomeFinale);
  if (!nome) nega('Scrivi il nome con cui la voce entrerà nella lista.');
  const gia = voceInLista(stato.liste, r.lista, nome);
  const liste = { ...stato.liste, [r.lista]: conVoce(stato.liste[r.lista], nome, gruppo, chiave(nome) !== chiave(r.nome) ? r.nome : '') };
  cambia({ liste, richieste: stato.richieste.map(x => (x === r ? { ...r, stato: 'approvata', nomeFinale: gia?.nome ?? nome, gruppo, decisaIl: oggi() } : x)) });
}
export function respingiRichiesta(chi: string, id: string, nota: string) {
  soloHr(chi);
  if (!pulisci(nota)) nega('Indica il motivo: chi ha proposto la voce lo leggerà.');
  cambia({ richieste: stato.richieste.map(x => (x.id === id && x.stato === 'attesa' ? { ...x, stato: 'respinta', nota: pulisci(nota), decisaIl: oggi() } : x)) });
}

/* Visibilità */

/** HR assegna o toglie la visibilità completa a una figura apicale. */
export function impostaVisibilita(chi: string, email: string, completa: boolean) {
  soloHr(chi);
  cambia({ persone: stato.persone.map(p => (p.email === email ? { ...p, visibilita: completa ? 'completa' : undefined } : p)) });
}

/* Modelli di CV */

export const aggiungiModello = (chi: string, m: ModelloCaricato) => { soloHr(chi); cambia({ modelli: [...stato.modelli, m] }); };
export const togliModello = (chi: string, id: string) => { soloHr(chi); cambia({ modelli: stato.modelli.filter(m => m.id !== id) }); };
export const accendiModello = (chi: string, id: string, acceso: boolean) => {
  soloHr(chi);
  cambia({ modelliSpenti: acceso ? stato.modelliSpenti.filter(x => x !== id) : [...stato.modelliSpenti, id] });
};
