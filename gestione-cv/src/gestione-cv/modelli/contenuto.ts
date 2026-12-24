/* Contenuto di un CV pronto per essere impaginato: i segnaposto dei file Word e i blocchi per anteprima e PDF. */
import { anniDiEsperienza } from '../conteggi';
import { giorno, mostraData, oggi, periodo } from '../testo';
import type { DocumentoCv, Esperienza, Liste } from '../tipi';
import type { ModelloBase } from './modelli';

const unisci = (parti: string[], tra = ' · ') => parti.filter(Boolean).join(tra);
const conLivello = (v: { voce: string; livello: string }) => (v.livello ? `${v.voce} (${v.livello.toLowerCase()})` : v.voce);
/** Dalla più recente: prima quelle in corso, poi per data di fine e di inizio. */
export const perData = (a: Esperienza, b: Esperienza) => (b.al || '9999').localeCompare(a.al || '9999') || b.dal.localeCompare(a.dal);

const validita = (c: { scadenza: string; perpetua?: string }) => (c.perpetua ? 'perpetua' : c.scadenza && `valida fino a ${mostraData(c.scadenza)}`);

function perDominio(cv: DocumentoCv, liste: Liste) {
  const domini = new Map(liste.tecniche.map(v => [v.nome, v.gruppi ?? []]));
  // Una competenza può stare in più domini: si mostra una volta, in quello che raccoglie più competenze di questo CV.
  const peso = new Map<string, number>();
  for (const d of cv.tecniche.flatMap(s => domini.get(s.voce) ?? [])) peso.set(d, (peso.get(d) ?? 0) + 1);
  const gruppi = new Map<string, string[]>();
  for (const s of cv.tecniche) {
    const d = [...(domini.get(s.voce) ?? [])].sort((a, b) => peso.get(b)! - peso.get(a)! || a.localeCompare(b, 'it'))[0] ?? 'Altre competenze';
    gruppi.set(d, [...(gruppi.get(d) ?? []), conLivello(s)]);
  }
  return [...gruppi].map(([nome, voci]) => ({ dominio: nome, elenco: voci.join(', ') }));
}

/* Lingue secondo il quadro comune europeo (QCER) */

const QCER: Record<string, string> = { A: 'utente base', B: 'utente autonomo', C: 'utente avanzato' };
const madre = (l: { livello: string }) => /^C2/i.test(l.livello);
const livelloQcer = (l: string) => { const s = l.match(/^[ABC][12]/i)?.[0].toUpperCase(); return s ? `${s}, ${QCER[s[0]]}` : l || 'Non indicato'; };

/* Segnaposto dei modelli Word */

export type Valori = { [nome: string]: string | boolean | Valori[] };

export function valoriPer(cv: DocumentoCv, liste: Liste): Valori {
  const v: Valori = {
    nome: cv.nome, ruolo: cv.ruolo, email: cv.email, sintesi: cv.sintesi, data_estrazione: giorno(oggi()), anni_esperienza: cv.esperienze.some(e => e.dal) ? String(Math.floor(anniDiEsperienza(cv.esperienze))) : '',
    elenco_tecniche: cv.tecniche.map(conLivello).join(', '),
    elenco_soft: cv.soft.map(s => s.voce).join(', '),
    elenco_lingue: cv.lingue.map(l => (l.livello ? `${l.voce} (${l.livello})` : l.voce)).join(', '),
    esperienze: [...cv.esperienze].sort(perData).map(e => ({ periodo: periodo(e.dal, e.al), ruolo: e.voce, azienda: e.azienda, cliente: e.cliente ?? '', settore: e.settore, ha_contesto: !!(e.azienda || e.cliente || e.settore), contesto_esteso: unisci([e.azienda, e.cliente && `cliente ${e.cliente}`, e.settore && `settore ${e.settore}`], ', '), contesto: unisci([e.azienda, e.cliente && `Cliente: ${e.cliente}`, e.settore]), descrizione: e.descrizione })),
    istruzione: [...cv.istruzione].sort((a, b) => b.anno.localeCompare(a.anno)).map(t => ({ anno: t.anno, titolo: t.voce, livello: t.livello, istituto: t.istituto, ha_contesto: !!(t.istituto || t.livello), contesto_esteso: unisci([t.istituto, t.livello], ', '), contesto: unisci([t.livello, t.istituto]) })),
    lingue: cv.lingue.map(l => ({ lingua: l.voce, livello: l.livello })),
    madrelingua: cv.lingue.filter(madre).map(l => l.voce).join(', '),
    altre_lingue: cv.lingue.filter(l => !madre(l)).map(l => ({ lingua: l.voce, livello: livelloQcer(l.livello) })),
    certificazioni: [...cv.certificazioni].sort((a, b) => b.conseguita.localeCompare(a.conseguita)).map(c => ({ certificazione: c.voce, ente: c.ente, conseguita: mostraData(c.conseguita), scadenza: c.perpetua ? 'Perpetua' : mostraData(c.scadenza), ha_contesto: !!(c.ente || c.scadenza || c.perpetua), contesto_esteso: unisci([c.ente, validita(c)], ', '), contesto: unisci([c.ente, validita(c)]) })),
    tecniche: cv.tecniche.map(s => ({ competenza: s.voce, livello: s.livello })),
    domini: perDominio(cv, liste),
    soft: cv.soft.map(s => ({ competenza: s.voce }))
  };
  for (const k of ['esperienze', 'istruzione', 'lingue', 'certificazioni', 'tecniche', 'soft'] as const) v[`ha_${k}`] = cv[k].length > 0;
  v.ha_sintesi = !!cv.sintesi;
  v.ha_ruolo = !!cv.ruolo;
  v.ha_email = !!cv.email;
  v.ha_madrelingua = !!v.madrelingua;
  v.ha_altre_lingue = (v.altre_lingue as Valori[]).length > 0;
  v.ha_competenze = cv.lingue.length + cv.soft.length + cv.tecniche.length > 0;
  return v;
}

/* Blocchi per anteprima e PDF dei modelli dell'applicazione */

export type Blocco =
  | { t: 'sezione'; titolo: string }
  | { t: 'voce'; sinistra: string; titolo?: string; sotto?: string; testo?: string }
  | { t: 'tabella'; testata: string[]; righe: string[][] };

export function componi(modello: ModelloBase, cv: DocumentoCv, liste: Liste): Blocco[] {
  const v = valoriPer(cv, liste) as Record<string, Record<string, string>[]>;
  const breve = modello === 'sintetico', contesto = modello === 'standard' ? 'contesto_esteso' : 'contesto';
  const riga = (sinistra: string, testo: string): Blocco[] => (testo ? [{ t: 'voce', sinistra, testo }] : []);
  const parti: Record<string, () => Blocco[]> = {
    personali: () => [{ t: 'sezione', titolo: 'Informazioni personali' }, ...riga('Nome e cognome', cv.nome), ...riga('Ruolo', cv.ruolo), ...riga('Email', cv.email)],
    competenze: () => !v.ha_competenze ? [] : [{ t: 'sezione', titolo: 'Competenze' }, ...riga('Madrelingua (C2)', v.madrelingua as unknown as string),
      ...(v.altre_lingue.length ? [{ t: 'tabella', testata: ['Altre lingue', 'Livello QCER'], righe: v.altre_lingue.map(l => [l.lingua, l.livello]) } as Blocco] : []),
      ...riga('Competenze trasversali', v.elenco_soft as unknown as string), ...v.domini.flatMap(d => riga(d.dominio, d.elenco))],
    sintesi: () => (cv.sintesi ? [{ t: 'sezione', titolo: 'Profilo' }, { t: 'voce', sinistra: '', testo: cv.sintesi }] : []),
    esperienze: () => v.esperienze.length ? [{ t: 'sezione', titolo: 'Esperienza professionale' }, ...v.esperienze.map((e): Blocco => ({ t: 'voce', sinistra: e.periodo, titolo: e.ruolo, sotto: e[contesto], testo: breve ? '' : e.descrizione }))] : [],
    istruzione: () => v.istruzione.length ? [{ t: 'sezione', titolo: 'Istruzione e formazione' }, ...v.istruzione.map((e): Blocco => ({ t: 'voce', sinistra: e.anno, titolo: e.titolo, sotto: e[contesto] }))] : [],
    lingue: () => !v.lingue.length ? [] : [{ t: 'sezione', titolo: 'Competenze linguistiche' }, breve ? { t: 'voce', sinistra: '', testo: cv.lingue.map(l => unisci([l.voce, l.livello], ' ')).join(', ') } : { t: 'tabella', testata: ['Lingua', 'Livello'], righe: v.lingue.map(l => [l.lingua, l.livello || 'Non indicato']) }],
    tecniche: () => !v.tecniche.length ? [] : [{ t: 'sezione', titolo: 'Competenze tecniche' }, ...(modello === 'competenze'
      ? [{ t: 'tabella', testata: ['Competenza', 'Livello'], righe: v.tecniche.map(s => [s.competenza, s.livello || 'Non indicato']) } as Blocco]
      : v.domini.map((d): Blocco => ({ t: 'voce', sinistra: d.dominio, testo: d.elenco })))],
    soft: () => (cv.soft.length ? [{ t: 'sezione', titolo: 'Competenze personali' }, { t: 'voce', sinistra: '', testo: cv.soft.map(s => s.voce).join(', ') }] : []),
    certificazioni: () => v.certificazioni.length ? [{ t: 'sezione', titolo: 'Certificazioni' }, ...v.certificazioni.map((c): Blocco => ({ t: 'voce', sinistra: c.conseguita, titolo: c.certificazione, sotto: c[contesto] }))] : []
  };
  return ORDINE[modello].flatMap(k => parti[k]());
}

const ORDINE: Record<ModelloBase, string[]> = {
  standard: ['personali', 'sintesi', 'esperienze', 'istruzione', 'competenze', 'certificazioni'],
  europeo: ['sintesi', 'esperienze', 'istruzione', 'lingue', 'soft', 'tecniche', 'certificazioni'],
  sintetico: ['sintesi', 'tecniche', 'esperienze', 'certificazioni', 'lingue', 'istruzione'],
  competenze: ['sintesi', 'tecniche', 'certificazioni', 'lingue', 'soft', 'esperienze', 'istruzione']
};
