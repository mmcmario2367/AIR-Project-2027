import { beforeEach, expect, it } from 'vitest';
import { approvaRichiesta, avviaArchivio, leggiProfilo, leggiStato, modificaProfilo, profiliVisibili, proponiVoce, respingiRichiesta, richiesteVisibili, salvaVoce, sostituisciListe, voceInLista } from '../src/gestione-cv/archivio';
import { anniDiEsperienza, conta, inScadenza } from '../src/gestione-cv/conteggi';
import { areaDi, ruoloDi } from '../src/gestione-cv/gerarchia';
import { CV_GROUPS, CV_ITEMS, cvPending } from '../src/gestione-cv';
import { vociPer } from '../src/gestione-cv/viste';
import { saveProgress } from '../src/gestione-cv/store';
import { datiDiProva, PERSONE } from '../src/prova/dati';
import { liste } from './liste';

const di = (nome: string) => PERSONE.find(p => p.nome === nome)!.email;
const [MARTA, LUCA, GIULIA, MARIO, HR, CHIARA] = ['Marta Villa', 'Luca Ferri', 'Giulia Bianchi', 'Mario Rossi', 'Valentina Longo', 'Chiara Fontana'].map(di);
beforeEach(() => { localStorage.clear(); avviaArchivio(datiDiProva(structuredClone(liste))); });

it('il dipendente vede solo sé stesso, il responsabile tutti i livelli sotto di lui, HR tutti', () => {
  expect(profiliVisibili(MARTA).map(p => p.email)).toEqual([MARTA]);
  expect(profiliVisibili(GIULIA).map(p => p.nome).sort()).toEqual(['Davide Greco', 'Giulia Bianchi', 'Luca Ferri', 'Marta Villa', 'Sara Conti']);
  expect(profiliVisibili(MARIO)).toHaveLength(9);
  expect(profiliVisibili(HR)).toHaveLength(PERSONE.length);
  expect(() => leggiProfilo(GIULIA, CHIARA)).toThrow();
  expect(() => leggiProfilo(MARTA, LUCA)).toThrow();
});
it('nessuno modifica il profilo di un altro, nemmeno HR o il responsabile', () => {
  for (const chi of [HR, LUCA, GIULIA]) expect(() => modificaProfilo(chi, MARTA, ['dati'], () => ({ sintesi: 'x' }))).toThrow();
  salvaVoce(MARTA, MARTA, 'soft', { id: 'n', voce: 'Problem solving' });
  expect(leggiProfilo(MARTA, MARTA).soft.some(s => s.voce === 'Problem solving')).toBe(true);
});
it('una gerarchia che torna su sé stessa non blocca il calcolo', () => {
  const p = (email: string, responsabile: string) => ({ email, nome: email, responsabile, unita: '' });
  expect(areaDi([p('a', 'b'), p('b', 'a')], 'a').map(x => x.email)).toEqual(['b']);
});
it('le pagine riservate compaiono solo a chi ne ha il ruolo', () => {
  expect(ruoloDi(PERSONE, HR)).toBe('hr');
  const chiavi = (e: string) => vociPer(e).map(v => v.key);
  expect(chiavi(MARTA)).not.toContain('persone');
  expect(chiavi(GIULIA)).toEqual(expect.arrayContaining(['persone', 'cruscotto']));
  expect(chiavi(GIULIA)).not.toContain('richieste');
  expect(vociPer(HR).find(v => v.key === 'richieste')!.count).toBe('2');
});
it('una voce proposta si può usare solo dopo l’approvazione di HR', () => {
  proponiVoce(MARTA, { lista: 'tecniche', nome: ' rust ', gruppo: '', motivo: '' });
  expect(() => proponiVoce(MARTA, { lista: 'tecniche', nome: 'RUST', gruppo: '', motivo: '' })).toThrow(/attesa/);
  expect(() => proponiVoce(MARTA, { lista: 'tecniche', nome: 'java', gruppo: '', motivo: '' })).toThrow(/già nella lista/);
  expect(voceInLista(leggiStato().liste, 'tecniche', 'Rust')).toBeUndefined();
  const r = richiesteVisibili(MARTA)[0];
  expect(() => approvaRichiesta(GIULIA, r.id, 'Rust', '')).toThrow();
  approvaRichiesta(HR, r.id, 'Rust', 'Development');
  expect(voceInLista(leggiStato().liste, 'tecniche', 'rust')).toMatchObject({ nome: 'Rust', gruppi: ['Development'] });
  expect(() => approvaRichiesta(HR, r.id, 'Rust', '')).toThrow();
  expect(sostituisciListe(HR, { tecniche: [{ nome: 'Java' }] })).toEqual(['Rust']);
  expect(richiesteVisibili(CHIARA).every(x => x.da === CHIARA)).toBe(true);
});
it('un rifiuto richiede un motivo; un titolo noto si può proporre per un altro livello', () => {
  proponiVoce(MARTA, { lista: 'istruzione', nome: 'Informatica', gruppo: 'Terzo Ciclo (Master)', motivo: '' });
  const r = richiesteVisibili(MARTA)[0];
  expect(() => respingiRichiesta(HR, r.id, ' ')).toThrow();
  approvaRichiesta(HR, r.id, 'Informatica', 'Terzo Ciclo (Master)');
  expect(leggiStato().liste.istruzione.filter(v => v.nome === 'Informatica')).toHaveLength(1);
  expect(voceInLista(leggiStato().liste, 'istruzione', 'Informatica', 'Terzo Ciclo (Master)')).toBeDefined();
});
it('il cruscotto conta le persone, rispetta il livello minimo e non somma due volte i periodi', () => {
  const p = profiliVisibili(GIULIA);
  expect(conta(p, liste, 'tecniche').find(r => r.nome === 'Java')!.email).toHaveLength(3);
  expect(conta(p, liste, 'tecniche', { minimo: 'Esperto' }).find(r => r.nome === 'Java')!.email).toHaveLength(2);
  const e = (dal: string, al: string) => ({ id: '', voce: '', azienda: '', settore: '', cliente: '', descrizione: '', dal, al });
  expect(anniDiEsperienza([e('2020-01', '2021-12'), e('2021-01', '2022-12')])).toBe(3);
  expect(anniDiEsperienza([e('2020', '2020')])).toBe(1);
  expect(inScadenza(p, 90, new Date('2026-12-22'))).toEqual(expect.arrayContaining([GIULIA, LUCA]));
});
it('ogni voce del menu è in un gruppo, una volta sola', () => {
  expect(CV_GROUPS.flatMap(g => g[1]).sort()).toEqual(CV_ITEMS.map(i => i.key).sort());
});
it('nel browser resta solo l’avanzamento e «Riprendi da…» mostra il lavoro non concluso', () => {
  expect(cvPending()).toEqual([]);
  modificaProfilo(MARTA, MARTA, ['dati'], () => ({ sintesi: 'testo riservato' }));
  expect(JSON.stringify({ ...localStorage })).not.toMatch(/Marta|riservato|example/);
  expect(cvPending()[0].detail).toBe('5 di 6 sezioni completate');
  saveProgress({ ref: 'profilo', done: 6, total: 6 });
  expect(cvPending()).toEqual([]);
});
