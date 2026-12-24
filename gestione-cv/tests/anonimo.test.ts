import { expect, it } from 'vitest';
import { anonimizza, daControllare, nomeAnonimo } from '../src/gestione-cv/modelli/anonimo';
import { valoriPer } from '../src/gestione-cv/modelli/contenuto';
import { MODELLI_BASE, nomeFile } from '../src/gestione-cv/modelli/modelli';
import { CV_ESEMPIO } from '../src/gestione-cv/pagine/esempio';
import { riempiWord } from '../src/gestione-cv/modelli/segnaposto';
import { wordConSegnaposto } from '../src/gestione-cv/modelli/word';
import type { DocumentoCv } from '../src/gestione-cv/tipi';
import { liste } from './liste';

it('propone nome e iniziale del cognome', () => {
  expect(['Camilla Lombardi', 'Anna Maria De Luca', 'Élodie Ünal', 'Cher', ''].map(n => nomeAnonimo(n))).toEqual(['CL', 'AMD', 'ÉÜ', 'C', '']);
  expect(['Mario Rossi', 'Anna Maria De Luca', 'Anna Maria Rossi', 'Élodie Ünal', 'Ludwig van Beethoven', 'Cher', ''].map(n => nomeAnonimo(n, 'nome'))).toEqual(['Mario R.', 'Anna Maria D.', 'Anna Maria R.', 'Élodie Ü.', 'Ludwig V.', 'Cher', '']);
});
const cv: DocumentoCv = {
  ...CV_ESEMPIO, nome: 'Sofia Marchi', email: 'sofia.marchi@example.com', ruolo: 'Developer',
  sintesi: 'Sofia Marchi segue i marchi dei clienti. MARCHI SOFIA, cell. 333 1234567, linkedin.com/in/sofiamarchi, s.marchi@example.com. Il team Marchi. Marchionne no.',
  esperienze: [{ ...CV_ESEMPIO.esperienze[0], azienda: 'Studio Marchi', cliente: 'Sofia Marchi Srl', descrizione: 'Referenza: dott.ssa Marchi' }]
};
it('toglie il cognome dai testi, non le parole comuni', () => {
  const a = anonimizza(cv, 'Sofia M.');
  expect(a.sintesi).toBe('Sofia M. segue i marchi dei clienti. Sofia M., cell. [telefono], [link] [email]. Il team M. Marchionne no.');
  expect([a.nome, a.email, a.esperienze[0].descrizione, a.esperienze[0].azienda, a.esperienze[0].cliente]).toEqual(['Sofia M.', '', 'Referenza: dott.ssa M.', 'Studio Marchi', 'Sofia M. Srl']);
  expect(daControllare(cv, a)).toEqual(['Studio Marchi']);
  expect(cv.nome).toBe('Sofia Marchi');
  expect(anonimizza(cv).sintesi).toBe('SM segue i marchi dei clienti. SM, cell. [telefono], [link] [email]. Il team SM. Marchionne no.');
});
it('rispetta il nome corretto a mano e i cognomi composti', () => {
  expect(anonimizza({ ...cv, nome: 'Anna Maria De Luca', sintesi: 'Anna Maria De Luca, De Luca, Luca Neri' }, 'Anna Maria D.').sintesi).toBe('Anna Maria D., D., D. Neri');
  expect(anonimizza(cv, 'Candidata 1').esperienze[0].descrizione).toBe('Referenza: dott.ssa Candidata 1');
});
it('né il file Word né il suo nome contengono il cognome', async () => {
  const a = anonimizza({ ...cv, esperienze: [{ ...cv.esperienze[0], azienda: 'Alfa' }] });
  const { default: JSZip } = await import('jszip');
  for (const m of MODELLI_BASE) {
    const zip = await JSZip.loadAsync(await riempiWord(await wordConSegnaposto(m.base!), valoriPer(a, liste)));
    for (const n of Object.keys(zip.files).filter(x => /xml|rels/.test(x))) expect(await zip.file(n)!.async('string')).not.toMatch(/\bMarchi\b|sofia\.marchi/);
    expect(nomeFile(a, m, 'pdf')).toMatch(/^CV_SM_/);
  }
  expect(valoriPer(a, liste).ha_email).toBe(false);
});
