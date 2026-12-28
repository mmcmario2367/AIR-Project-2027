import { beforeEach, expect, it } from 'vitest';
import { avviaArchivio, avviaConEnte, chiediRinnovo, chiudiSenzaRinnovo, conConvalidate, convalida, convalidaDi, leggiProfilo, leggiStato, nonConvalidare, prendiInCarico, richiediConvalida, rimettiInCoda, rinnovoDi, salvaVoce, segnaRinnovata, togliVoce } from '../src/gestione-cv/archivio';
import { bozzaEnte, collegamentoEnte, statoScadenza } from '../src/gestione-cv/scadenze';
import type { Certificazione } from '../src/gestione-cv/tipi';
import { vociPer } from '../src/gestione-cv/viste';
import { datiDiProva, PERSONE } from '../src/prova/dati';
import { liste } from './liste';

const di = (n: string) => PERSONE.find(p => p.nome === n)!.email;
const [MARTA, GIULIA, HR, HR2] = ['Marta Villa', 'Giulia Bianchi', 'Valentina Longo', 'Stefano Barbieri'].map(di);
const PSM = 'Professional Scrum Master I';
const c = (altro: Partial<Certificazione> = {}): Certificazione => ({ id: 'x', voce: PSM, ente: 'Scrum.org', conseguita: '2024-01', scadenza: '2020-01', ...altro });
const nelCv = () => conConvalidate(leggiProfilo(MARTA, MARTA)).certificazioni;
const salva = (altro?: Partial<Certificazione>) => salvaVoce(MARTA, MARTA, 'certificazioni', c(altro));
const ok = () => convalida(HR, convalidaDi(MARTA, 'x')!.id);
beforeEach(() => avviaArchivio(datiDiProva(structuredClone(liste))));

it('una certificazione entra nel CV solo dopo la convalida di HR', () => {
  salva();
  const v = convalidaDi(MARTA, 'x')!;
  expect([v.stato, nelCv().length]).toEqual(['attesa', 0]);
  expect(() => convalida(MARTA, v.id)).toThrow(/riservata a HR/);
  expect(() => convalida(GIULIA, v.id)).toThrow(/riservata a HR/);
  convalida(HR, v.id);
  expect(nelCv()).toEqual([c()]);
  expect(() => convalida(HR, v.id)).toThrow(/non è più in attesa/);
});
it('se cambia torna a HR, e intanto nel CV resta la versione convalidata', () => {
  salva(); ok(); salva({ scadenza: '2030-01' });
  expect([convalidaDi(MARTA, 'x')!.stato, nelCv()[0].scadenza]).toEqual(['attesa', '2020-01']);
  salva();
  expect(convalidaDi(MARTA, 'x')!.stato).toBe('approvata');
  salva({ scadenza: '2030-01' }); ok();
  expect(nelCv()[0].scadenza).toBe('2030-01');
  togliVoce(MARTA, MARTA, 'certificazioni', 'x');
  expect(nelCv()).toEqual([]);
});
it('il rifiuto richiede un motivo e la persona può richiedere la convalida', () => {
  salva(); const id = convalidaDi(MARTA, 'x')!.id;
  expect(() => nonConvalidare(HR, id, ' ')).toThrow(/motivo/);
  nonConvalidare(HR, id, 'Manca l’attestato');
  expect(convalidaDi(MARTA, 'x')).toMatchObject({ stato: 'respinta', nota: 'Manca l’attestato' });
  richiediConvalida(MARTA, 'x');
  expect(convalidaDi(MARTA, 'x')!.stato).toBe('attesa');
  expect(() => richiediConvalida(MARTA, 'x')).toThrow(/già/);
});
it('il rinnovo passa dalla coda, a una persona di HR, all’ente e all’esito', () => {
  salva(); expect(() => chiediRinnovo(MARTA, 'x', '')).toThrow(/convalida/);
  ok(); const prima = Number(vociPer(HR).find(v => v.key === 'rinnovi')!.count);
  chiediRinnovo(MARTA, 'x', ' serve per una gara ');
  expect(() => chiediRinnovo(MARTA, 'x', '')).toThrow(/già chiesto/);
  expect(Number(vociPer(HR).find(v => v.key === 'rinnovi')!.count)).toBe(prima + 1);
  const r = () => rinnovoDi(MARTA, c())!, id = r().id;
  expect([r().messaggio, leggiStato().rinnovi.at(-1)!.id]).toEqual(['serve per una gara', id]);
  expect(() => prendiInCarico(MARTA, id)).toThrow(/riservata a HR/);
  expect(() => avviaConEnte(HR, id, '')).toThrow(/altro stato/);
  prendiInCarico(HR, id);
  expect(() => prendiInCarico(HR2, id)).toThrow();
  expect(() => avviaConEnte(HR2, id, '')).toThrow(/altra persona/);
  rimettiInCoda(HR2, id); expect(r()).toMatchObject({ stato: 'coda', gestita: undefined });
  prendiInCarico(HR2, id); avviaConEnte(HR2, id, 'PR-1'); segnaRinnovata(HR2, id);
  expect(r()).toMatchObject({ stato: 'rinnovata', riferimento: 'PR-1' });
  expect(leggiProfilo(MARTA, MARTA).certificazioni[0].scadenza).toBe('2020-01');
  salva({ scadenza: '2090-01' });
  expect(rinnovoDi(MARTA, c({ scadenza: '2090-01' }))).toBeUndefined();
});
it('se HR chiude senza rinnovo si può chiedere di nuovo; togliendo la certificazione la richiesta esce dalla coda', () => {
  salva(); ok(); chiediRinnovo(MARTA, 'x', ''); const id = rinnovoDi(MARTA, c())!.id;
  prendiInCarico(HR, id); chiudiSenzaRinnovo(HR, id, 'Non più richiesta');
  chiediRinnovo(MARTA, 'x', ''); togliVoce(MARTA, MARTA, 'certificazioni', 'x');
  expect(leggiStato().rinnovi.at(-1)).toMatchObject({ stato: 'chiusa' });
});
it('riconosce scadute e in scadenza; un archivio senza convalide le mette in attesa', () => {
  const s = (scadenza: string, perpetua = '') => statoScadenza({ scadenza, perpetua }, 90, new Date('2026-12-28T12:00:00'));
  expect(['2026-11', '2026-12', '2027-03', '2027-04', '2026', '2025', ''].map(x => s(x))).toEqual(['scaduta', 'in scadenza', 'in scadenza', '', 'in scadenza', 'scaduta', '']);
  expect(s('2020-01', 'sì')).toBe('');
  expect(() => chiediRinnovo(GIULIA, 'inesistente', '')).toThrow();
  const { convalide: _, rinnovi: __, ...vecchio } = datiDiProva(structuredClone(liste));
  avviaArchivio(vecchio);
  expect(leggiStato().convalide.every(x => x.stato === 'attesa')).toBe(true);
  const b = bozzaEnte({ voce: 'A & B', scadenza: '2027-01' } as never, 'Marta Villa', '2024-01');
  expect(b.testo).toContain('Scadenza: 01/2027');
  expect(collegamentoEnte('', b.oggetto, b.testo)).toContain('A%20%26%20B');
});
