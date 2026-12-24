/* Regole chieste dopo la prima prova con gli utenti. */
import { beforeEach, expect, it } from 'vitest';
import { avviaArchivio, impostaVisibilita, leggiStato, profiliVisibili } from '../src/gestione-cv/archivio';
import { completa, controlla, dettaglio, erroreAnno, nuovaVoce } from '../src/gestione-cv/campi';
import { passa, type Filtro, type TipoFiltro } from '../src/gestione-cv/filtri';
import { nodiOrg, ruoloDi } from '../src/gestione-cv/gerarchia';
import { richiestaCopilot, rispostaDaTesto } from '../src/gestione-cv/lettura/copilot';
import { daAi } from '../src/gestione-cv/lettura/leggiConAi';
import { applica, leggiRisposta, paragrafiDi, prova } from '../src/gestione-cv/modelli/prepara';
import { valoriPer } from '../src/gestione-cv/modelli/contenuto';
import { riempiWord } from '../src/gestione-cv/modelli/segnaposto';
import { CV_ESEMPIO } from '../src/gestione-cv/pagine/esempio';
import { PERSONE, datiDiProva } from '../src/prova/dati';
import { liste, MAG } from './liste';

const di = (nome: string) => PERSONE.find(p => p.nome === nome)!.email;
beforeEach(() => avviaArchivio(datiDiProva(structuredClone(liste))));

it('l’anno di un titolo è di quattro cifre, plausibile e non futuro', () => {
  expect([erroreAnno('2005', 2026), erroreAnno('2026', 2026)]).toEqual(['', '']);
  for (const x of ['05', '2027', '1200', 'abcd']) expect(erroreAnno(x, 2026)).not.toBe('');
  expect(controlla('istruzione', { ...nuovaVoce('istruzione'), voce: 'Informatica', livello: MAG, anno: '2999' }, liste)).toHaveProperty('anno');
});
it('una certificazione perpetua non ha scadenza', () => {
  const v = completa('certificazioni', { ...nuovaVoce('certificazioni'), voce: 'professional scrum master i', scadenza: '2027-01', perpetua: 'sì' }, liste);
  expect(v).toMatchObject({ voce: 'Professional Scrum Master I', ente: 'Scrum.org', scadenza: '' });
  expect(dettaglio('certificazioni', v)).toContain('perpetua');
  const c = valoriPer({ ...CV_ESEMPIO, certificazioni: [v as never] }, liste).certificazioni as Record<string, string>[];
  expect([c[0].scadenza, c[0].contesto_esteso]).toEqual(['Perpetua', 'Scrum.org, perpetua']);
});
it('azienda e cliente sono un campo solo, senza perdere informazioni', () => {
  const e = (azienda: string, cliente: string) => completa('esperienze', { ...nuovaVoce('esperienze'), azienda, cliente }, liste).azienda;
  expect([e('Alfa', 'cliente prova'), e('', 'Beta'), e('Beta', 'beta'), e('Alfa', '')]).toEqual(['Alfa, cliente Cliente Prova', 'Beta', 'beta', 'Alfa']);
  expect(controlla('esperienze', { ...nuovaVoce('esperienze'), voce: 'Developer', azienda: 'Scritta a mano', dal: '2020' }, liste)).toEqual({});
});
it('la visibilità completa la dà solo HR e non rende HR', () => {
  const nicola = di('Nicola Serra'), hr = di('Valentina Longo');
  expect(profiliVisibili(di('Francesca Riva'))).toHaveLength(PERSONE.length);
  expect(ruoloDi(PERSONE, di('Francesca Riva'))).toBe('responsabile');
  expect(profiliVisibili(nicola)).toHaveLength(2);
  expect(() => impostaVisibilita(nicola, nicola, true)).toThrow();
  impostaVisibilita(hr, nicola, true);
  expect(profiliVisibili(nicola)).toHaveLength(PERSONE.length);
  impostaVisibilita(hr, nicola, false);
  expect(profiliVisibili(nicola)).toHaveLength(2);
});
it('i filtri si sommano', () => {
  const tutti = profiliVisibili(di('Valentina Longo')), f = (tipo: TipoFiltro, valore: string, minimo = ''): Filtro => ({ id: 0, tipo, valore, minimo });
  const chi = (...x: Filtro[]) => tutti.filter(p => x.every(y => passa(y, p, leggiStato().persone, liste))).map(p => p.nome).sort();
  expect(chi(f('tecniche', 'Java'))).toEqual(['Davide Greco', 'Giulia Bianchi', 'Luca Ferri', 'Mario Rossi']);
  expect(chi(f('tecniche', 'Java', 'Esperto'), f('tecniche', 'Docker', 'Avanzato'))).toEqual(['Giulia Bianchi']);
  expect(chi(f('tecniche', 'Java'), f('lingue', 'Inglese', 'B2'), f('area', 'Delivery > Sviluppo software > Applicazioni enterprise > Unit Java'))).toEqual(['Luca Ferri']);
  expect(chi(f('responsabile', di('Paolo Neri')))).toEqual(['Andrea Sala', 'Chiara Fontana', 'Paolo Neri']);
  expect(chi(f('area', ''))).toHaveLength(PERSONE.length);
});
it('l’organigramma ha quattro livelli in ordine di albero', () => {
  const n = nodiOrg(PERSONE), i = n.findIndex(x => x.nome === 'Applicazioni enterprise');
  expect(n.slice(i, i + 4).map(x => [x.nome, x.livello])).toEqual([['Applicazioni enterprise', 2], ['Unit Analisi', 3], ['Unit Front end', 3], ['Unit Java', 3]]);
});
it('la risposta di Copilot si legge anche con testo attorno e i nomi tornano a quelli delle liste', () => {
  const righe = ['Ada Prova ada@prova.it', 'Senior Developer, Alfa', 'react js, team working'];
  const r = richiestaCopilot(righe, liste);
  expect(r).toContain('2. Senior Developer, Alfa');
  expect(r).not.toContain('ada@prova.it');
  const testo = 'Ecco il risultato:\n```json\n{"nome":"Ada Prova","ruolo":"Senior Developer","sintesi":"","righeIntestazione":[1],"soft":[{"voce":"team working","righe":[3]}],"esperienze":[{"voce":"Senior Developer","azienda":"Alfa","dal":"2020","al":"","righe":[2]}],"istruzione":[{"voce":"Informatica","livello":"' + MAG + '","anno":2015,"righe":["x"]}],"tecniche":null}\n```\nPosso aiutarti?';
  const e = daAi(rispostaDaTesto(testo), righe, liste, true);
  expect(e.trovate.map(t => [t.voce.voce, t.inLista])).toEqual([['Lavoro di squadra', true], ['Developer Sr', true], ['Informatica', true]]);
  expect(e.trovate[2].voce.anno).toBe('2015');
  expect(() => rispostaDaTesto('non ho capito')).toThrow(/blocco di codice/);
  expect(() => rispostaDaTesto('{"a":1}')).toThrow(/sezioni/);
});

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const p = (t: string, b = '') => `<w:p><w:r>${b && '<w:rPr><w:b/></w:rPr>'}<w:t xml:space="preserve">${b || t}</w:t></w:r>${b && `<w:r><w:rPr><w:i/></w:rPr><w:t>${t}</w:t></w:r>`}</w:p>`;
const riga = (...c: string[]) => `<w:tr>${c.map(x => `<w:tc>${x}</w:tc>`).join('')}</w:tr>`;
async function documento(corpo: string) {
  const { default: JSZip } = await import('jszip');
  const z = new JSZip();
  z.file('word/document.xml', `<w:document ${W}><w:body>${corpo}<w:sectPr/></w:body></w:document>`);
  return z.generateAsync({ type: 'uint8array' });
}
const xmlDi = async (dati: Uint8Array | Blob) => {
  const { default: JSZip } = await import('jszip');
  const b = dati instanceof Uint8Array ? dati : await new Promise<ArrayBuffer>(ok => { const r = new FileReader(); r.onload = () => ok(r.result as ArrayBuffer); r.readAsArrayBuffer(dati); });
  return (await JSZip.loadAsync(b)).file('word/document.xml')!.async('string');
};
it('un modello di gara senza segnaposto si adatta e si riempie, conservando l’aspetto delle etichette', async () => {
  const gara = await documento(p('Mario Bianchi', 'Cognome e nome: ') + `<w:tbl>${riga(p('Periodo'), p('Ruolo e attività'))}${riga(p('01/2020 - 12/2021'), p('Analista') + p('Descrivere le mansioni'))}${riga(p('…'), p('…'))}</w:tbl>` + p('Firma'));
  const paragrafi = await paragrafiDi(gara);
  expect(paragrafi[0]).toBe('[p1] (testo) Cognome e nome: Mario Bianchi');
  expect(paragrafi[4]).toBe('[p5] (tabella 1, riga 2, cella 2 di 2) Analista');
  const risposta = leggiRisposta({ note: 'Firma', modifiche: [
    { id: 'p1', azione: 'scrivi', testo: 'Cognome e nome: {{nome}}' }, { id: 'p4', azione: 'scrivi', testo: '{{#esperienze}}{{periodo}}' }, { id: 'p5', azione: 'scrivi', testo: '{{ruolo}}' },
    { id: 'p6', azione: 'scrivi', testo: '{{descrizione}}{{/esperienze}}' }, { id: 'p7', azione: 'elimina', testo: '' }, { id: 'p8', azione: 'elimina', testo: '' }, { id: 'zz', azione: 'scrivi', testo: 'x' }, { id: 1, azione: 'boh' }] });
  const { file, problemi } = await prova(gara, risposta, valoriPer(CV_ESEMPIO, liste));
  expect(problemi).toEqual([]);
  const xml = await xmlDi(await riempiWord(file, valoriPer(CV_ESEMPIO, liste)));
  expect(xml).toMatch(/<w:b\/><\/w:rPr><w:t[^>]*>Cognome e nome: <\/w:t><\/w:r><w:r><w:rPr><w:i\/><\/w:rPr><w:t[^>]*>Mario Rossi</);
  expect(xml.match(/<w:tr>/g)).toHaveLength(3);
  expect(xml).toMatch(/03\/2021[\s\S]*Developer Sr[\s\S]*09\/2016/);
  expect(xml).not.toMatch(/Bianchi|Analista|\{\{|…</);
});
it('i problemi di un modello adattato male vengono segnalati', async () => {
  const d = await documento(p('Nome') + p('Lavori'));
  const { problemi } = await prova(d, leggiRisposta({ modifiche: [{ id: 'p2', azione: 'dopo', testo: '{{#esperienze}}{{telefono}}' }] }), valoriPer(CV_ESEMPIO, liste));
  expect(problemi.join(' ')).toMatch(/telefono.*esperienze.*nome/s);
  expect(await xmlDi(await applica(d, [{ id: 'p1', azione: 'dopo', testo: 'uno' }, { id: 'p1', azione: 'dopo', testo: 'due' }]))).toMatch(/Nome<[\s\S]*uno<[\s\S]*due<[\s\S]*Lavori</);
  expect(() => leggiRisposta({ modifiche: 'x' })).toThrow();
});
