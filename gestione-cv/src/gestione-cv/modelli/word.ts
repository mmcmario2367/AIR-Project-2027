/* File Word dei modelli dell'applicazione, con i segnaposto: si possono anche scaricare e usare come base per un modello nuovo. */
import { LOGO_DARK, LOGO_PROPORZIONE } from './logo';
import { COLORI, type ModelloBase } from './modelli';

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const senza = (c: string) => c.replace('#', '');
const SERIF = 'Libre Caslon Text', TESTO = 'Red Hat Display';

interface Stile { mis?: number; col?: string; font?: string; b?: boolean; al?: 'right' | 'center'; dopo?: number; prima?: number; sotto?: boolean; insieme?: boolean }
const p = (testo: string, { mis = 10, col = COLORI.grafite, font = TESTO, b, al, dopo = 40, prima = 0, sotto, insieme }: Stile = {}) =>
  `<w:p><w:pPr>${insieme ? '<w:keepNext/>' : ''}${sotto ? `<w:pBdr><w:bottom w:val="single" w:sz="8" w:space="3" w:color="${senza(COLORI.green)}"/></w:pBdr>` : ''}<w:spacing w:before="${prima}" w:after="${dopo}"/>${al ? `<w:jc w:val="${al}"/>` : ''}</w:pPr><w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>${b ? '<w:b/>' : ''}<w:color w:val="${senza(col)}"/><w:sz w:val="${mis * 2}"/></w:rPr><w:t xml:space="preserve">${xml(testo)}</w:t></w:r></w:p>`;
const cella = (larga: number, dentro: string, { fondo = '', filo = false } = {}) =>
  `<w:tc><w:tcPr><w:tcW w:w="${larga}" w:type="dxa"/>${filo ? `<w:tcBorders><w:bottom w:val="single" w:sz="4" w:space="0" w:color="${senza(COLORI.sabbia)}"/></w:tcBorders>` : ''}${fondo ? `<w:shd w:val="clear" w:color="auto" w:fill="${senza(fondo)}"/>` : ''}<w:tcMar><w:left w:w="110" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tcMar></w:tcPr>${dentro}</w:tc>`;
const riga = (...celle: string[]) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${celle.join('')}</w:tr>`;
const tabella = (larghe: number[], righe: string) =>
  `<w:tbl><w:tblPr><w:tblW w:w="${larghe.reduce((a, b) => a + b)}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${larghe.map(l => `<w:gridCol w:w="${l}"/>`).join('')}</w:tblGrid>${righe}</w:tbl>`;

/** Numero di pagina, che Word calcola da solo. */
const campo = (nome: string) => `<w:fldSimple w:instr=" ${nome} "><w:r><w:rPr><w:rFonts w:ascii="${TESTO}" w:hAnsi="${TESTO}" w:cs="${TESTO}"/><w:color w:val="${senza(COLORI.grafite)}"/><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>`;

const LARGA = 9860;
const logo = (larga: number) => `<w:p><w:pPr><w:spacing w:after="160"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${larga}" cy="${Math.round(larga / LOGO_PROPORZIONE)}"/><wp:docPr id="1" name="Logo" descr="Spindox"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="Logo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${larga}" cy="${Math.round(larga / LOGO_PROPORZIONE)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
const LOGO = logo(1440000);

/** Standard Spindox: formato europeo completo, con il logo in testata e le etichette nella colonna di sinistra. */
function standard(): string {
  const sx = 2900, dx = LARGA - sx, lingua = 3200, col = COLORI.newgreen;
  const due = (a: string, b: string) => riga(cella(sx, a), cella(dx, b));
  const etichetta = (t: string) => p(t, { mis: 9, al: 'right', col });
  const titolo = (t: string) => due(p(t.toUpperCase(), { mis: 9, al: 'right', col: COLORI.green, b: true, prima: 220, dopo: 80, insieme: true }), p('', { mis: 9, prima: 220, dopo: 80, sotto: true, insieme: true }));
  const segna = (t: string) => due(p(t), p(''));
  const se = (nome: string, righe: string) => segna(`{{#ha_${nome}}}`) + righe + segna(`{{/ha_${nome}}}`);
  const voce = (elenco: string, quando: string, nome: string, coda = '') => due(etichetta(`{{#${elenco}}}{{${quando}}}`), p(`{{${nome}}}`, { mis: 11, b: true, col: COLORI.green, dopo: 10, insieme: true }) + (coda
    ? p('{{#ha_contesto}}{{contesto_esteso}}{{/ha_contesto}}', { mis: 9, col, dopo: 50, insieme: true }) + p(`{{${coda}}}{{/${elenco}}}`, { dopo: 160 })
    : p(`{{#ha_contesto}}{{contesto_esteso}}{{/ha_contesto}}{{/${elenco}}}`, { mis: 9, col, dopo: 120 })));
  const capo = (t: string) => p(t, { mis: 8.5, b: true, col: COLORI.green });
  const tre = (a: string, b: string, c: string, come: { fondo?: string; filo?: boolean }) => riga(cella(sx, a), cella(lingua, b, come), cella(dx - lingua, c, come));
  const lingue = tre(p(''), capo('Altre lingue'), capo('Livello QCER'), { fondo: COLORI.sabbia }) + tre(p('{{#altre_lingue}}'), p('{{lingua}}'), p('{{livello}}{{/altre_lingue}}'), { filo: true });
  const blocco = (righe: string) => tabella([sx, dx], righe);
  const senzaSpazio = p('', { mis: 1, dopo: 0 });
  return blocco(due(logo(1300000), p('Curriculum vitae', { mis: 11, col, dopo: 0 }) + p('{{nome}}', { mis: 24, font: SERIF, col: COLORI.green, dopo: 60 })) +
      titolo('Informazioni personali') + due(etichetta('Nome e cognome'), p('{{nome}}')) + se('ruolo', due(etichetta('Ruolo'), p('{{ruolo}}'))) + se('email', due(etichetta('Email'), p('{{email}}'))) +
      se('sintesi', titolo('Profilo') + due(p(''), p('{{sintesi}}'))) +
      se('esperienze', titolo('Esperienza professionale') + voce('esperienze', 'periodo', 'ruolo', 'descrizione')) +
      se('istruzione', titolo('Istruzione e formazione') + voce('istruzione', 'anno', 'titolo')) +
      se('competenze', titolo('Competenze')) + se('madrelingua', due(etichetta('Madrelingua (C2)'), p('{{madrelingua}}', { dopo: 80 })))) +
    // Le lingue hanno tre colonne: stanno in una tabella propria, allineata alle altre.
    p('{{#ha_altre_lingue}}', { mis: 1, dopo: 0 }) + tabella([sx, lingua, dx - lingua], lingue) + p('{{/ha_altre_lingue}}', { mis: 1, dopo: 0 }) + senzaSpazio +
    blocco(se('soft', due(etichetta('Competenze trasversali'), p('{{elenco_soft}}', { prima: 60, dopo: 80 }))) + se('tecniche', due(etichetta('{{#domini}}{{dominio}}'), p('{{elenco}}{{/domini}}', { dopo: 80 }))) +
      se('certificazioni', titolo('Certificazioni') + voce('certificazioni', 'conseguita', 'certificazione')));
}

/** Formato europeo: etichette e date nella colonna di sinistra, contenuto a destra. */
function europeo(): string {
  const sx = 2760, dx = LARGA - sx, col = COLORI.newgreen;
  const due = (a: string, b: string) => riga(cella(sx, a), cella(dx, b));
  const etichetta = (t: string) => p(t, { mis: 9, al: 'right', col });
  const titolo = (t: string) => due(p(t.toUpperCase(), { mis: 9, al: 'right', col, b: true, prima: 200, insieme: true }), p('', { mis: 9, prima: 200, sotto: true, insieme: true }));
  const segna = (t: string) => due(p(t), p(''));
  const parte = (nome: string, t: string, righe: string) => segna(`{{#ha_${nome}}}`) + titolo(t) + righe + segna(`{{/ha_${nome}}}`);
  return tabella([sx, dx], [
    due(p('Curriculum vitae', { mis: 12, al: 'right', col, b: true, prima: 60 }), p('{{nome}}', { mis: 22, font: SERIF, col: COLORI.green, dopo: 20 }) + p('{{ruolo}}', { mis: 12 }) + p('{{email}}', { mis: 9 })),
    parte('sintesi', 'Profilo', due(p(''), p('{{sintesi}}'))),
    parte('esperienze', 'Esperienza professionale', due(etichetta('{{#esperienze}}{{periodo}}'), p('{{ruolo}}', { mis: 11, b: true, col: COLORI.green, insieme: true }) + p('{{contesto}}', { mis: 9 }) + p('{{descrizione}}{{/esperienze}}', { dopo: 140 }))),
    parte('istruzione', 'Istruzione e formazione', due(etichetta('{{#istruzione}}{{anno}}'), p('{{titolo}}', { mis: 11, b: true, col: COLORI.green, insieme: true }) + p('{{contesto}}{{/istruzione}}', { mis: 9, dopo: 120 }))),
    parte('lingue', 'Competenze linguistiche', due(etichetta('{{#lingue}}{{lingua}}'), p('{{livello}}{{/lingue}}'))),
    parte('soft', 'Competenze personali', due(p(''), p('{{elenco_soft}}'))),
    parte('tecniche', 'Competenze tecniche', due(etichetta('{{#domini}}{{dominio}}'), p('{{elenco}}{{/domini}}', { dopo: 80 }))),
    parte('certificazioni', 'Certificazioni', due(etichetta('{{#certificazioni}}{{conseguita}}'), p('{{certificazione}}', { b: true, col: COLORI.green }) + p('{{contesto}}{{/certificazioni}}', { mis: 9, dopo: 100 })))
  ].join(''));
}

const titolo = (t: string) => p(t, { mis: 14, font: SERIF, col: COLORI.green, prima: 220, dopo: 80, sotto: true, insieme: true });
const parte = (nome: string, t: string, dentro: string) => p(`{{#ha_${nome}}}`) + titolo(t) + dentro + p(`{{/ha_${nome}}}`);
const data = 2100, resto = LARGA - data;
const conData = (elenco: string, quando: string, destra: string) => tabella([data, resto], riga(cella(data, p(`{{#${elenco}}}{{${quando}}}`, { mis: 9, col: COLORI.newgreen })), cella(resto, destra))) + p('', { mis: 2, dopo: 0 });

function sintetico(): string {
  return LOGO +
    tabella([LARGA], riga(cella(LARGA, p('{{nome}}', { mis: 22, font: SERIF, col: COLORI.bone, prima: 120, dopo: 20 }) + p('{{ruolo}}', { mis: 11, col: COLORI.aqua, dopo: 120 }), { fondo: COLORI.green }))) +
    parte('sintesi', 'Profilo', p('{{sintesi}}')) +
    parte('tecniche', 'Competenze tecniche', tabella([data, resto], riga(cella(data, p('{{#domini}}{{dominio}}', { mis: 9, col: COLORI.newgreen })), cella(resto, p('{{elenco}}{{/domini}}')))) + p('', { mis: 2, dopo: 0 })) +
    parte('esperienze', 'Esperienza professionale', conData('esperienze', 'periodo', p('{{ruolo}}', { b: true, col: COLORI.green, dopo: 0 }) + p('{{contesto}}{{/esperienze}}', { mis: 9, dopo: 60 }))) +
    parte('certificazioni', 'Certificazioni', conData('certificazioni', 'conseguita', p('{{certificazione}}', { b: true, col: COLORI.green, dopo: 0 }) + p('{{contesto}}{{/certificazioni}}', { mis: 9, dopo: 60 }))) +
    parte('lingue', 'Competenze linguistiche', p('{{elenco_lingue}}')) +
    parte('istruzione', 'Istruzione e formazione', conData('istruzione', 'anno', p('{{titolo}}', { b: true, col: COLORI.green, dopo: 0 }) + p('{{contesto}}{{/istruzione}}', { mis: 9, dopo: 60 })));
}

function competenze(): string {
  const griglia = (elenco: string, a: string, b: string, campo: string) => {
    const [x, y] = [6400, LARGA - 6400], capo = (t: string) => p(t.toUpperCase(), { mis: 8, b: true, col: COLORI.green });
    return tabella([x, y], riga(cella(x, capo(a), { fondo: COLORI.sabbia }), cella(y, capo(b), { fondo: COLORI.sabbia })) + riga(cella(x, p(`{{#${elenco}}}{{${campo}}}`), { filo: true }), cella(y, p(`{{livello}}{{/${elenco}}}`), { filo: true }))) + p('', { mis: 2, dopo: 0 });
  };
  return LOGO + p('{{nome}}', { mis: 24, font: SERIF, col: COLORI.green, dopo: 20 }) + p('{{ruolo}}', { mis: 12, dopo: 120 }) +
    parte('sintesi', 'Profilo', p('{{sintesi}}')) +
    parte('tecniche', 'Competenze tecniche', griglia('tecniche', 'Competenza', 'Livello', 'competenza')) +
    parte('certificazioni', 'Certificazioni', conData('certificazioni', 'conseguita', p('{{certificazione}}', { b: true, col: COLORI.green, dopo: 0 }) + p('{{contesto}}{{/certificazioni}}', { mis: 9, dopo: 60 }))) +
    parte('lingue', 'Competenze linguistiche', griglia('lingue', 'Lingua', 'Livello', 'lingua')) +
    parte('soft', 'Competenze personali', p('{{elenco_soft}}')) +
    parte('esperienze', 'Esperienza professionale', conData('esperienze', 'periodo', p('{{ruolo}}', { mis: 11, b: true, col: COLORI.green, dopo: 0 }) + p('{{contesto}}', { mis: 9 }) + p('{{descrizione}}{{/esperienze}}', { dopo: 100 }))) +
    parte('istruzione', 'Istruzione e formazione', conData('istruzione', 'anno', p('{{titolo}}', { b: true, col: COLORI.green, dopo: 0 }) + p('{{contesto}}{{/istruzione}}', { mis: 9, dopo: 60 })));
}

const CORPO: Record<ModelloBase, () => string> = { standard, europeo, sintetico, competenze };
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const TESTA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

export async function wordConSegnaposto(modello: ModelloBase): Promise<Uint8Array> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  // Senza voci per le cartelle, che alcuni servizi cloud non accettano nei file Word.
  const metti = (nome: string, dati: string, base64 = false) => zip.file(nome, dati, { base64, createFolders: false });
  metti('[Content_Types].xml', `${TESTA}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/></Types>`);
  metti('_rels/.rels', `${TESTA}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`);
  metti('word/_rels/document.xml.rels', `${TESTA}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/footer" Target="footer1.xml"/><Relationship Id="rId2" Type="${REL}/image" Target="media/logo.png"/><Relationship Id="rId3" Type="${REL}/fontTable" Target="fontTable.xml"/></Relationships>`);
  metti('word/media/logo.png', LOGO_DARK.split(',')[1], true);
  // Se i caratteri aziendali non sono installati, Word usa quelli indicati qui.
  metti('word/fontTable.xml', `${TESTA}<w:fonts ${NS}><w:font w:name="${SERIF}"><w:altName w:val="Georgia"/><w:family w:val="roman"/></w:font><w:font w:name="${TESTO}"><w:altName w:val="Calibri"/><w:family w:val="swiss"/></w:font></w:fonts>`);
  const piede = modello === 'standard'
    ? p('Curriculum vitae di {{nome}}, estratto il {{data_estrazione}}, pagina ', { mis: 8, al: 'right' }).replace('</w:p>', `${campo('PAGE')}${p(' di ', { mis: 8 }).match(/<w:r>.*<\/w:r>/)![0]}${campo('NUMPAGES')}</w:p>`)
    : p('{{nome}} · CV estratto il {{data_estrazione}}', { mis: 8, al: 'right' });
  metti('word/footer1.xml', `${TESTA}<w:ftr ${NS}>${piede}</w:ftr>`);
  metti('word/document.xml', `${TESTA}<w:document ${NS}><w:body>${CORPO[modello]()}${p('', { mis: 2, dopo: 0 })}<w:sectPr><w:footerReference w:type="default" r:id="rId1"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1020" w:right="1020" w:bottom="1020" w:left="1020" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
