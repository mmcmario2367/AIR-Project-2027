/* Trasforma i file Excel delle liste validate nelle liste dell'applicazione. Riconosce i fogli dalle intestazioni.
   Prende soltanto le colonne che servono: grade dei ruoli, matricole, contatti e costi non vengono mai letti. */
import type { Liste, NomeLista, VoceLista } from '../tipi';
import { chiave, conta, perNome, pulisci } from '../testo';

export interface Foglio { nome: string; righe: unknown[][] }
export interface Importazione { liste: Partial<Liste>; note: string[] }

const trova = (testata: string[], ...nomi: string[]) => testata.findIndex(t => nomi.includes(t));

/** Unisce le righe che differiscono solo per spazi o maiuscole e raccoglie i gruppi di ciascuna voce. */
function componi(righe: { nome: unknown; gruppo?: unknown; alias?: unknown }[], etichetta: string, note: string[]): VoceLista[] {
  const voci = new Map<string, VoceLista>();
  const varianti = new Map<string, Set<string>>();
  for (const r of righe) {
    const nome = pulisci(r.nome);
    if (!nome) continue;
    const k = chiave(nome);
    let v = voci.get(k);
    if (!v) voci.set(k, (v = { nome }));
    varianti.set(k, (varianti.get(k) ?? new Set()).add(nome));
    const gruppo = pulisci(r.gruppo);
    if (gruppo && !v.gruppi?.some(g => chiave(g) === chiave(gruppo))) v.gruppi = [...(v.gruppi ?? []), gruppo];
    const alias = pulisci(r.alias);
    if (alias && chiave(alias) !== k && !v.alias?.includes(alias)) v.alias = [...(v.alias ?? []), alias];
  }
  const doppie = [...varianti.values()].filter(s => s.size > 1);
  if (doppie.length) note.push(`${etichetta}: ${doppie.length === 1 ? 'un nome era scritto' : `${doppie.length} nomi erano scritti`} in due modi e ora ${doppie.length === 1 ? 'è' : 'sono'} una voce sola (${doppie.map(s => [...s].join(' / ')).join('; ')}).`);
  return [...voci.values()].sort(perNome);
}

/** Rende uguali i gruppi che differiscono solo per maiuscole, usando la forma più frequente o quella di riferimento. */
function uniformaGruppi(voci: VoceLista[], riferimento: string[] = []) {
  const forma = new Map(riferimento.map(g => [chiave(g), g]));
  const quante = new Map<string, number>();
  for (const g of voci.flatMap(v => v.gruppi ?? [])) quante.set(g, (quante.get(g) ?? 0) + 1);
  for (const [g] of [...quante].sort((a, b) => b[1] - a[1])) if (!forma.has(chiave(g))) forma.set(chiave(g), g);
  for (const v of voci) if (v.gruppi) v.gruppi = [...new Set(v.gruppi.map(g => forma.get(chiave(g))!))];
}

const comeNome = (s: string) => s.charAt(0).toLocaleUpperCase('it') + s.slice(1).toLocaleLowerCase('it');
/** Voci presenti per errore nel file delle lingue: escluse e segnalate. */
const NON_LINGUE = new Set(['python']);

export function importaListe(fogli: Foglio[], nomeFile = ''): Importazione {
  const note: string[] = [];
  const liste: Partial<Liste> = {};
  const vecchiNomi: { nome: unknown; alias: unknown }[] = [];
  let certificazioni: { nome: unknown; gruppo: unknown }[] | undefined;

  for (const f of fogli) {
    if (/elimina/i.test(f.nome) || !f.righe.length) continue;
    const testata = f.righe[0].map(c => chiave(pulisci(c)));
    const righe = f.righe.slice(1);
    const colonna = (i: number) => righe.map(r => pulisci(r[i])).filter(Boolean);
    const skill = trova(testata, 'skill'), dominio = trova(testata, 'dominio');
    const nuovaCert = trova(testata, 'nuovonomecertificazione'), vecchiaCert = trova(testata, 'attualenomecertificazione');
    const cliente = trova(testata, 'cliente'), titolo = trova(testata, 'titolo di studio');
    const ruolo = testata.findIndex(t => t.startsWith('job title'));
    const lingua = trova(testata, 'lingua'), settore = trova(testata, 'single_industry');
    const soft = trova(testata, 'soft skill', 'soft skills', 'softskill', 'soft_skill');

    if (soft >= 0) liste.soft = componi(righe.map(r => ({ nome: r[soft] })), 'Soft skill', note);
    else if (skill >= 0 && dominio >= 0) {
      const vecchia = trova(testata, 'vecchia skill');
      liste.tecniche = componi(righe.map(r => ({ nome: r[skill], gruppo: r[dominio], alias: vecchia >= 0 ? r[vecchia] : '' })), 'Competenze tecniche', note);
    } else if (vecchiaCert >= 0 && nuovaCert >= 0) vecchiNomi.push(...righe.map(r => ({ nome: r[nuovaCert], alias: r[vecchiaCert] })));
    else if (nuovaCert >= 0) certificazioni = righe.map(r => ({ nome: r[nuovaCert], gruppo: r[trova(testata, 'ente')] }));
    else if (ruolo >= 0) liste.ruoli = componi(righe.map(r => ({ nome: r[ruolo] })), 'Ruoli', note);
    else if (settore >= 0) liste.settori = componi(righe.map(r => ({ nome: r[settore] })), 'Settori', note);
    else if (cliente >= 0) liste.clienti = componi(righe.map(r => ({ nome: r[cliente], gruppo: r[trova(testata, 'industry')] })), 'Clienti', note);
    else if (titolo >= 0) liste.istruzione = componi(righe.map(r => ({ nome: r[titolo], gruppo: r[trova(testata, 'livello di istruzione')] })), 'Titoli di studio', note);
    else if (testata.includes('livelli di istruzione macro')) liste.livelliIstruzione = colonna(testata.indexOf('livelli di istruzione macro'));
    else if (lingua >= 0) {
      const valide = colonna(lingua).filter(l => !NON_LINGUE.has(chiave(l)));
      const escluse = colonna(lingua).filter(l => NON_LINGUE.has(chiave(l)));
      if (escluse.length) note.push(`Lingue: ${escluse.join(', ')} non è una lingua ed è rimasta fuori.`);
      liste.lingue = componi(valide.map(l => ({ nome: comeNome(l) })), 'Lingue', note);
    } else if (testata.includes('livello')) liste.livelliLingua = colonna(testata.indexOf('livello'));
  }

  if (certificazioni) {
    liste.certificazioni = componi(certificazioni, 'Certificazioni', note);
    const perChiave = new Map(liste.certificazioni.map(v => [chiave(v.nome), v]));
    const orfane = new Set<string>();
    for (const r of vecchiNomi) {
      const v = perChiave.get(chiave(pulisci(r.nome))), alias = pulisci(r.alias);
      if (!v) orfane.add(pulisci(r.nome));
      else if (alias && chiave(alias) !== chiave(v.nome)) v.alias = [...new Set([...(v.alias ?? []), alias])];
    }
    if (orfane.size) note.push(`Certificazioni: ${[...orfane].map(o => `«${o}»`).join(', ')} compare tra le modifiche ma non nell'elenco finale, quindi non è selezionabile.`);
    uniformaGruppi(liste.certificazioni);
    const senza = liste.certificazioni.filter(v => !v.gruppi).length;
    if (senza) note.push(`Certificazioni: ${senza} non hanno un ente indicato.`);
  }
  if (liste.clienti) uniformaGruppi(liste.clienti, liste.settori?.map(s => s.nome));
  if (liste.tecniche) uniformaGruppi(liste.tecniche);

  // Un foglio con una sola lista, senza intestazioni note, in un file che si chiama «Soft Skill».
  if (!Object.keys(liste).length && /soft/i.test(nomeFile) && fogli[0]?.righe.length > 1) {
    const larghezza = Math.max(...fogli[0].righe.map(r => r.length));
    let scelta = 0, migliore = -1;
    for (let i = 0; i < larghezza; i++) {
      const testi = new Set(fogli[0].righe.slice(1).map(r => pulisci(r[i])).filter(t => /\p{L}{3}/u.test(t))).size;
      if (testi > migliore) [scelta, migliore] = [i, testi];
    }
    liste.soft = componi(fogli[0].righe.slice(1).map(r => ({ nome: r[scelta] })), 'Soft skill', note);
    note.push(`Soft skill: ho letto la colonna «${pulisci(fogli[0].righe[0][scelta]) || scelta + 1}»; controlla che sia quella giusta.`);
  }
  if (!liste.livelliLingua?.length) delete liste.livelliLingua;
  for (const k of Object.keys(liste) as (keyof Liste)[]) if (!liste[k]?.length) delete liste[k];
  return { liste, note };
}

/** Legge un file Excel e ne ricava le liste. */
export async function leggiFileListe(dati: ArrayBuffer | Uint8Array, nomeFile: string): Promise<Importazione> {
  const XLSX = await import('xlsx');
  const libro = XLSX.read(dati, { type: 'array', cellFormula: false, cellHTML: false });
  return importaListe(libro.SheetNames.map(nome => ({ nome, righe: XLSX.utils.sheet_to_json<unknown[]>(libro.Sheets[nome], { header: 1, blankrows: false }) })), nomeFile);
}

export const riepilogo = (l: Partial<Liste>, etichette: Record<NomeLista, string>) =>
  (Object.keys(etichette) as NomeLista[]).filter(k => l[k]).map(k => `${etichette[k]}: ${conta(l[k]!.length, 'voce', 'voci')}`).join(' · ');
