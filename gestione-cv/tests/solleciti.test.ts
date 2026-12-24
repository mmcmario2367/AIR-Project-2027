import { beforeEach, expect, it } from 'vitest';
import { avviaArchivio, profiliVisibili } from '../src/gestione-cv/archivio';
import { bozzaSollecito, collegamentoPosta, daSollecitare, fermoDa, fileEml } from '../src/gestione-cv/solleciti';
import { vociPer } from '../src/gestione-cv/viste';
import { PERSONE, datiDiProva } from '../src/prova/dati';
import { liste } from './liste';

const OGGI = new Date('2026-12-24T12:00:00'), di = (n: string) => PERSONE.find(p => p.nome === n)!.email;
beforeEach(() => avviaArchivio(datiDiProva(structuredClone(liste))));
it('trova i CV fermi da più di 90 giorni e quelli mai compilati', () => {
  const p = profiliVisibili(di('Valentina Longo')), nomi = (s: number) => p.filter(x => daSollecitare(x, s, OGGI)).map(x => x.nome).sort();
  expect(nomi(90)).toEqual(['Andrea Sala', 'Nicola Serra', 'Paolo Neri', 'Sara Conti', 'Stefano Barbieri']);
  expect(nomi(180)).toEqual(['Nicola Serra', 'Stefano Barbieri']);
  const con = (d: string) => ({ ...p[0], aggiornato: { dati: d } });
  expect([fermoDa(con('2026-09-25'), OGGI), daSollecitare(con('2026-09-25'), 90, OGGI), daSollecitare(con('2026-09-24'), 90, OGGI)]).toEqual([90, false, true]);
});
it('la bozza è in copia nascosta, con testo e oggetto leggibili', () => {
  const p = profiliVisibili(di('Valentina Longo')).filter(x => daSollecitare(x, 90, OGGI)), b = bozzaSollecito(p, 90, '', OGGI);
  expect(b.testo).toContain('non risulta compilato, oppure non viene aggiornato da più di 90 giorni');
  expect(b.testo).toContain('7 gennaio 2027');
  expect(bozzaSollecito(p.filter(x => fermoDa(x, OGGI) === null), 90, '', OGGI).testo).toContain('non risulta ancora compilato.');
  const eml = fileEml({ ...b, oggetto: 'Perché è già ora: aggiorna il tuo CV, così resta attuale\r\nBcc: x@y.z' }, 'hr@example.com', p.map(x => x.email));
  const [testa, corpo] = eml.split('\r\n\r\n');
  expect(testa).toMatch(/^X-Unsent: 1\r\nFrom: hr@example.com\r\nTo: hr@example.com\r\nBcc: /);
  expect(testa.match(/^Bcc:/gm)).toHaveLength(1);
  expect(testa.split('\r\n').every(r => r.length <= 78)).toBe(true);
  const testo = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
  expect(testo(corpo.replace(/\s/g, '')).replace(/\r\n/g, '\n')).toBe(b.testo);
  expect([...testa.matchAll(/=\?UTF-8\?B\?(.+?)\?=/g)].map(m => testo(m[1])).join('')).toContain('Perché è già ora');
  expect(collegamentoPosta(b, 'hr@example.com', p.map(x => x.email))).toMatch(/^mailto:hr%40example\.com\?bcc=/);
  expect(collegamentoPosta(b, 'hr@example.com', Array(200).fill('nome.cognome@example.com'))).toBe('');
});
it('i solleciti li vede solo HR', () => {
  expect(vociPer(di('Elena Marchetti')).some(v => v.key === 'solleciti')).toBe(false);
  expect(vociPer(di('Valentina Longo')).some(v => v.key === 'solleciti')).toBe(true);
});
