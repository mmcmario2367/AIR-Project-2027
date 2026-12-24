import { expect, it } from 'vitest';
import { estrai, trovaRuolo } from '../src/gestione-cv/lettura/estrai';
import { DIP, MAG, TRI, liste } from './liste';

const di = (righe: string, sezione: string) => estrai(righe.split('\n').filter(Boolean), liste).trovate.filter(t => t.sezione === sezione);

it('riconosce le competenze come parole intere e segnala quelle fuori lista', () => {
  const t = di('Competenze tecniche\nLinguaggi: JavaScript, SQL (avanzato), C#, Go, Kotlin\nReact e Spring Boot', 'tecniche');
  expect(t.filter(x => x.inLista).map(x => x.voce.voce).sort()).toEqual(['Go', 'JavaScript', 'Microsoft C#', 'SQL', 'Spring Boot', 'react.js']);
  expect(t.find(x => x.voce.voce === 'SQL')!.voce.livello).toBe('Avanzato');
  expect(t.filter(x => !x.inLista).map(x => x.voce.voce)).toEqual(['Kotlin']);
});
it('fuori dalla sezione dedicata ignora le parole comuni', () => {
  const t = di('Esperienze professionali\n01/2020 - oggi\tDeveloper - Alfa Srl\nmonitoring dei sistemi, go live in Java.', 'tecniche');
  expect(t.map(x => x.voce.voce)).toEqual(['Java']);
});
it('legge le lingue con sigle, aggettivi, tabelle e madrelingua', () => {
  const t = di('Lingua madre\nItaliano\nLingue\nInglese\nB2\nC1\nB2\nFrancese: buono, Tedesco A2', 'lingue');
  expect(t.map(x => [x.voce.voce, x.voce.livello])).toEqual([['Italiano', 'C2 - Madrelingua'], ['Inglese', 'B2'], ['Francese', 'B2'], ['Tedesco', 'A2']]);
  expect(t[2].nota).toContain('buono');
  expect(di('Lingue\nItaliano\nMadrelingua\nInglese\nC1', 'lingue').map(x => x.voce.livello)).toEqual(['C2 - Madrelingua', 'C1']);
});
it('legge le esperienze con le date sopra, sulla stessa riga o sotto', () => {
  const attesa = { voce: 'Developer Sr', azienda: 'Alfa Srl', dal: '2020-03', al: '' };
  expect(di('Esperienza professionale\nmarzo 2020 – in corso\nSenior Developer\nAlfa Srl\nSviluppo di servizi.', 'esperienze')[0].voce).toMatchObject({ ...attesa, descrizione: 'Sviluppo di servizi.' });
  expect(di('Esperienza professionale\n03/2020 - oggi\tSenior Developer | Alfa Srl\nSviluppo di servizi.', 'esperienze')[0].voce).toMatchObject(attesa);
  const due = di('Work experience\nSenior Developer\nAlfa Srl\n03/2020 - present\nServizi.\nProject Manager\nBeta Spa\n2015 - 2020\nProgetti.', 'esperienze');
  expect(due[0].voce).toMatchObject({ ...attesa, descrizione: 'Servizi.' });
  expect(due[1].voce).toMatchObject({ voce: 'Project Manager', azienda: 'Beta Spa', dal: '2015', al: '2020' });
});
it('legge le etichette del vecchio formato europeo', () => {
  const t = estrai('Esperienza lavorativa\n• Date (da – a)\n01/2018 – 12/2019\n• Nome e indirizzo del datore di lavoro\nAlfa Srl\n• Tipo di impiego\nAnalista funzionale\n• Principali mansioni e responsabilità\nRaccolta dei requisiti\nIstruzione e formazione\n• Date (da – a)\n2015\n• Nome e tipo di istituto di istruzione o formazione\nUniversità di Prova\n• Qualifica conseguita\nLaurea triennale in Informatica'.split('\n'), liste).trovate;
  expect(t.find(x => x.sezione === 'esperienze')!.voce).toMatchObject({ voce: 'Functional Analyst', azienda: 'Alfa Srl', dal: '2018-01', al: '2019-12', descrizione: 'Raccolta dei requisiti' });
  expect(t.find(x => x.sezione === 'istruzione')!.voce).toMatchObject({ voce: 'Informatica', livello: TRI, istituto: 'Università di Prova', anno: '2015' });
});
it('legge titoli di studio e certificazioni, anche fuori lista', () => {
  const t = di('Istruzione\n2012 - 2014 Laurea magistrale in Ingegneria Informatica, Università di Prova\nDiploma di Liceo scientifico, 2009\nLaurea triennale in Astrologia', 'istruzione');
  expect(t.map(x => [x.voce.voce, x.voce.livello, x.voce.anno, x.inLista])).toEqual([['Ingegneria Informatica', MAG, '2014', true], ['Liceo scientifico', DIP, '2009', true], ['Laurea triennale in Astrologia', TRI, '', false]]);
  const c = di('Certificazioni\nAWS Certified Solutions Architect – Associate (05/2023)\nProfessional Scrum Master II\nPatentino ignoto', 'certificazioni');
  expect(c.map(x => [x.voce.voce, x.voce.conseguita, x.inLista])).toEqual([['AWS Certified Solutions Architect - Associate', '2023-05', true], ['Professional Scrum Master II', '', true], ['Patentino ignoto', '', false]]);
});
it('trova nome, ruolo e segnala le righe non usate', () => {
  const e = estrai(['Curriculum Vitae', 'Ada Prova', 'Senior Developer', 'Tel. 000', 'Profilo', 'Mi occupo di servizi.', 'Hobby', 'Nuoto'], liste);
  expect(e).toMatchObject({ nome: 'Ada Prova', ruolo: 'Senior Developer', sintesi: 'Mi occupo di servizi.', nonUsate: ['Tel. 000', 'Nuoto'] });
});
it('riconosce il ruolo con l’anzianità scritta in modi diversi', () => {
  expect(trovaRuolo('Sviluppatore Senior', liste)!.nome).toBe('Developer Sr');
  expect(trovaRuolo('Junior Java Developer', liste)!.nome).toBe('Developer Jr');
  expect(trovaRuolo('Giardiniere', liste)).toBeUndefined();
});
