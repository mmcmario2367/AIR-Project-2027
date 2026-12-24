import { expect, it } from 'vitest';
import { daAi, richiestaAi, senzaContatti, type RispostaAi } from '../src/gestione-cv/lettura/leggiConAi';
import { TRI, liste } from './liste';

const vuota: RispostaAi = { nome: '', ruolo: '', sintesi: '', righeIntestazione: [], tecniche: [], soft: [], lingue: [], certificazioni: [], esperienze: [], istruzione: [] };

it('toglie i contatti ma non le date, e non invia i clienti', () => {
  expect(senzaContatti('ada@prova.it, +39 333 123 4567, Tel. 02 1234567, RSSMRA80A01H501U')).toBe('[email], [telefono], Tel. [telefono], [codice fiscale]');
  expect(senzaContatti('01/2018 – 12/2019 e 2015 - 2020, ISO 27001:2022')).toBe('01/2018 – 12/2019 e 2015 - 2020, ISO 27001:2022');
  expect(JSON.stringify(richiestaAi(['x'], liste))).not.toContain('Cliente Prova');
});
it('ricontrolla con le liste ciò che risponde Claude', () => {
  const righe = ['Ada Prova', 'Java, Kotlin', 'Developer in Alfa', 'Informatica', 'Nuoto'];
  const e = daAi({
    ...vuota, nome: 'Ada Prova', righeIntestazione: [1],
    tecniche: [{ voce: 'java', livello: 'ottimo', righe: [2] }, { voce: 'Java', livello: '', righe: [2] }, { voce: 'Kotlin', livello: '', righe: [2] }, { voce: 'SQL', livello: '', righe: [99] }] as never,
    esperienze: [{ voce: 'Developer', azienda: 'Alfa', settore: 'Inventato', cliente: 'Ignoto', dal: '2020-13', al: '', descrizione: 'a\nb', righe: [3] }] as never,
    istruzione: [{ voce: 'Informatica', livello: TRI, istituto: '', anno: '2015', righe: [4] }] as never
  }, righe, liste);
  expect(e.trovate.map(t => [t.voce.voce, t.inLista])).toEqual([['Java', true], ['Kotlin', false], ['SQL', true], ['Developer', true], ['Informatica', true]]);
  expect(e.trovate[0].voce.livello).toBe('');
  expect(e.trovate[2].nota).toContain('verifica');
  expect(e.trovate[3].voce).toMatchObject({ settore: '', cliente: '', dal: '', descrizione: 'a\nb' });
  expect(e.trovate[3].voce.azienda).toBe('Alfa, cliente Ignoto');
  expect(e.nonUsate).toEqual(['Nuoto']);
});
