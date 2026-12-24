import JSZip from 'jszip';
import { expect, it } from 'vitest';
import { valoriPer } from '../src/gestione-cv/modelli/contenuto';
import { MODELLI_BASE, creaCv, nomeFile } from '../src/gestione-cv/modelli/modelli';
import { controllaModello, riempiWord } from '../src/gestione-cv/modelli/segnaposto';
import { wordConSegnaposto } from '../src/gestione-cv/modelli/word';
import { CV_ESEMPIO } from '../src/gestione-cv/pagine/esempio';
import { liste } from './liste';

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const p = (...parti: string[]) => `<w:p>${parti.map(t => `<w:r><w:t>${t}</w:t></w:r>`).join('')}</w:p>`;
const docx = (corpo: string) => new JSZip().file('word/document.xml', `<w:document ${NS}><w:body>${corpo}</w:body></w:document>`).generateAsync({ type: 'uint8array' });
const testo = async (b: Blob) => {
  const dati = await new Promise<ArrayBuffer>(ok => { const r = new FileReader(); r.onload = () => ok(r.result as ArrayBuffer); r.readAsArrayBuffer(b); });
  return (await JSZip.loadAsync(dati)).file('word/document.xml')!.async('string');
};
const righe = (xml: string) => [...xml.matchAll(/<w:p[ >].*?<\/w:p>/g)].map(m => m[0].replace(/<w:br\/>/g, '⏎').replace(/<[^>]+>/g, '')).filter(Boolean);
const valori = valoriPer(CV_ESEMPIO, liste);

it('riempie segnaposto spezzati da Word, elenchi e parti facoltative', async () => {
  const m = await docx(p('CV di {{no', 'me', '}}!') + p('{{#ha_lingue}}') + p('Lingue') + p('{{#lingue}}{{lingua}}: {{livello}}{{/lingue}}') + p('{{/ha_lingue}}') + p('{{#esperienze}}') + p('{{ruolo}} per {{nome}}') + p('{{/esperienze}}'));
  expect(righe(await testo(await riempiWord(m, valori)))).toEqual(['CV di Mario Rossi!', 'Lingue', 'Italiano: C2 - Madrelingua', 'Inglese: B2', 'Developer Sr per Mario Rossi', 'Developer per Mario Rossi']);
  expect(righe(await testo(await riempiWord(m, valoriPer({ ...CV_ESEMPIO, lingue: [] }, liste))))).not.toContain('Lingue');
});
it('mantiene testo e a capo senza alterare il documento', async () => {
  const cv = { ...CV_ESEMPIO, sintesi: 'A & B <c>\nseconda {{nome}}' };
  expect(righe(await testo(await riempiWord(await docx(p('{{sintesi}}')), valoriPer(cv, liste))))).toEqual(['A &amp; B &lt;c&gt;⏎seconda {{nome}}']);
});
it('spiega che cosa non va in un modello', async () => {
  const problemi = await controllaModello(await docx(p('{{cognome}}') + p('{{#lingue}}') + p('{{lingue}}')), valori);
  expect(problemi.join(' ')).toMatch(/cognome.*lingue.*chiusura.*\{\{nome\}\}/s);
  await expect(controllaModello(new Uint8Array([1, 2]), valori)).rejects.toThrow(/Word/);
});
it.each(MODELLI_BASE)('il modello $nome supera i controlli e contiene tutti i dati previsti', async m => {
  const file = await wordConSegnaposto(m.base);
  expect(await controllaModello(file, valori)).toEqual([]);
  const xml = await testo(await riempiWord(file, valori));
  expect(xml).not.toContain('{{');
  for (const t of ['Mario Rossi', 'Java', 'Inglese', 'Professional Scrum Master I', 'Azienda di prova Alfa', 'Informatica']) expect(xml).toContain(t);
  expect((await creaCv(m, 'pdf', { ...CV_ESEMPIO, nome: 'Łukasz Ωmega' }, liste)).size).toBeGreaterThan(1500);
});
it('il modello standard distingue la madrelingua e nasconde le parti vuote', async () => {
  const file = await wordConSegnaposto('standard');
  const xml = righe(await testo(await riempiWord(file, valori)));
  expect(xml).toEqual(expect.arrayContaining(['Madrelingua (C2)', 'Italiano', 'B2, utente autonomo']));
  const vuoto = righe(await testo(await riempiWord(file, valoriPer({ ...CV_ESEMPIO, tecniche: [], soft: [], lingue: [], certificazioni: [], esperienze: [], istruzione: [], sintesi: '', email: '' }, liste))));
  expect(vuoto).toEqual(['Curriculum vitae', 'Mario Rossi', 'INFORMAZIONI PERSONALI', 'Nome e cognome', 'Mario Rossi', 'Ruolo', CV_ESEMPIO.ruolo]);
});
it('il modello standard non lascia righe vuote quando manca l’azienda', async () => {
  const conta = async (azienda: string) => (await testo(await riempiWord(await wordConSegnaposto('standard'), valoriPer({ ...CV_ESEMPIO, esperienze: [{ ...CV_ESEMPIO.esperienze[0], azienda, settore: '', cliente: '' }] }, liste)))).match(/<w:p[ >]/g)!.length;
  expect(await conta('')).toBe((await conta('Alfa')) - 1);
});
it('il nome del file non contiene caratteri problematici', () => {
  expect(nomeFile({ nome: "Niccolò D'Esempio/.." }, MODELLI_BASE[0], 'pdf')).toBe('CV_Niccolo_D_Esempio_Standard_Spindox.pdf');
});
