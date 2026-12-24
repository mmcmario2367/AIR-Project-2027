/* PDF dei modelli dell'applicazione, composto nel browser con i caratteri di base del formato PDF. */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import { giorno, oggi } from '../testo';
import type { DocumentoCv, Liste } from '../tipi';
import { componi } from './contenuto';
import { LOGO_DARK, LOGO_PROPORZIONE } from './logo';
import { COLORI, type ModelloBase } from './modelli';

const colore = (hex: string): RGB => rgb(...([1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]));
const [GREEN, NEWGREEN, AQUA, GRAFITE, SABBIA, BONE] = [COLORI.green, COLORI.newgreen, COLORI.aqua, COLORI.grafite, COLORI.sabbia, COLORI.bone].map(colore);
const [L, A, M, FONDO] = [595.28, 841.89, 51, 60];

export async function creaPdf(modello: ModelloBase, cv: DocumentoCv, liste: Liste): Promise<Blob> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`CV ${cv.nome}`);
  const [testo, grassetto, serif] = await Promise.all([StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.TimesRoman].map(f => pdf.embedFont(f)));
  const ammessi = new Set(testo.getCharacterSet());
  // I caratteri di base coprono le lingue dell'Europa occidentale: gli altri segni si riducono alla lettera senza accento.
  const scrivibile = (s: string) => [...s.replace(/\t/g, ' ')].map(c => (ammessi.has(c.codePointAt(0)!) ? c : [...c.normalize('NFD')].filter(x => ammessi.has(x.codePointAt(0)!)).join('') || '?')).join('');

  let pagina: PDFPage = pdf.addPage([L, A]), y = A - M;
  const spazio = (serve: number) => { if (y - serve < FONDO) { pagina = pdf.addPage([L, A]); y = A - M; } };

  function righe(s: string, font: PDFFont, mis: number, larga: number): string[] {
    return s.split(/\r?\n/).map(scrivibile).flatMap(par => {
      const out: string[] = [];
      let riga = '';
      for (let parola of par.split(' ')) {
        while (font.widthOfTextAtSize(parola, mis) > larga) {
          let n = parola.length - 1;
          while (n > 1 && font.widthOfTextAtSize(parola.slice(0, n), mis) > larga) n--;
          if (riga) { out.push(riga); riga = ''; }
          out.push(parola.slice(0, n));
          parola = parola.slice(n);
        }
        const prova = riga ? `${riga} ${parola}` : parola;
        if (font.widthOfTextAtSize(prova, mis) > larga) { out.push(riga); riga = parola; } else riga = prova;
      }
      return [...out, riga];
    });
  }
  interface Tratto { s: string; font: PDFFont; mis: number; col: RGB; destra?: boolean }
  /** Scrive uno o più testi uno sotto l'altro in una colonna e restituisce la quota finale. */
  function colonna(tratti: Tratto[], x: number, larga: number, inizio: number, segue = false): number {
    let q = inizio;
    for (const t of tratti) if (t.s) for (const r of righe(t.s, t.font, t.mis, larga)) {
      if (segue && q - t.mis * 1.4 < FONDO) { spazio(A); q = y; }
      q -= t.mis * 1.35;
      pagina.drawText(r, { x: t.destra ? x + larga - t.font.widthOfTextAtSize(r, t.mis) : x, y: q, size: t.mis, font: t.font, color: t.col });
    }
    return q;
  }
  const larga = L - 2 * M, standard = modello === 'standard', eu = standard || modello === 'europeo', sx = eu ? 135 : 100, tra = 14;

  /* Testata */
  if (standard) {
    const logo = await pdf.embedPng(LOGO_DARK);
    pagina.drawImage(logo, { x: M, y: y - 6 - 102 / LOGO_PROPORZIONE, width: 102, height: 102 / LOGO_PROPORZIONE });
    y = colonna([{ s: 'Curriculum vitae', font: testo, mis: 11, col: NEWGREEN }, { s: cv.nome, font: serif, mis: 24, col: GREEN }], M + sx + tra, larga - sx - tra, y + 4) - 8;
  } else if (eu) {
    colonna([{ s: 'Curriculum vitae', font: grassetto, mis: 11, col: NEWGREEN, destra: true }], M, sx, y - 6);
    y = colonna([{ s: cv.nome, font: serif, mis: 23, col: GREEN }, { s: cv.ruolo, font: testo, mis: 11, col: GRAFITE }, { s: cv.email, font: testo, mis: 9, col: GRAFITE }], M + sx + tra, larga - sx - tra, y + 6) - 10;
  } else {
    const logo = await pdf.embedPng(LOGO_DARK);
    pagina.drawImage(logo, { x: M, y: y - 110 / LOGO_PROPORZIONE, width: 110, height: 110 / LOGO_PROPORZIONE });
    y -= 36;
    if (modello === 'sintetico') {
      const alta = 24 + righe(cv.nome, serif, 22, larga - 28).length * 30 + righe(cv.ruolo, testo, 11, larga - 28).length * 15;
      pagina.drawRectangle({ x: M, y: y - alta, width: larga, height: alta, color: GREEN });
      colonna([{ s: cv.nome, font: serif, mis: 22, col: BONE }, { s: cv.ruolo, font: testo, mis: 11, col: AQUA }], M + 14, larga - 28, y - 6);
      y -= alta + 8;
    } else y = colonna([{ s: cv.nome, font: serif, mis: 24, col: GREEN }, { s: cv.ruolo, font: testo, mis: 12, col: GRAFITE }], M, larga, y) - 8;
  }

  /* Corpo */
  for (const b of componi(modello, cv, liste)) {
    if (b.t === 'sezione') {
      spazio(90);
      y -= 14;
      if (eu) {
        const q = colonna([{ s: b.titolo.toUpperCase(), font: grassetto, mis: 8.5, col: NEWGREEN, destra: true }], M, sx, y);
        pagina.drawLine({ start: { x: M + sx + tra, y: y - 8 }, end: { x: L - M, y: y - 8 }, thickness: 1, color: GREEN });
        y = q - 5;
      } else {
        y = colonna([{ s: b.titolo, font: serif, mis: 14, col: GREEN }], M, larga, y) - 5;
        pagina.drawLine({ start: { x: M, y }, end: { x: L - M, y }, thickness: 1, color: GREEN });
        y -= 4;
      }
    } else if (b.t === 'voce') {
      const pieno = !eu && !b.sinistra && !b.titolo, x = pieno ? M : M + sx + tra, w = pieno ? larga : larga - sx - tra;
      const testata: Tratto[] = [{ s: b.titolo ?? '', font: grassetto, mis: 10.5, col: GREEN }, { s: b.sotto ?? '', font: testo, mis: 9, col: standard ? NEWGREEN : GRAFITE }];
      const capo = testata.reduce((n, t) => n + (t.s ? righe(t.s, t.font, t.mis, w).length * t.mis * 1.35 : 0), 0);
      const lato = righe(b.sinistra, testo, 9, sx).length * 9 * 1.35;
      spazio(Math.max(capo + (b.testo ? 30 : 0), lato) + 4);
      const inizio = y, foglio = pagina;
      const sinistra = colonna([{ s: b.sinistra, font: testo, mis: 9, col: NEWGREEN, destra: eu }], M, sx, inizio);
      const destra = colonna([...testata, { s: b.testo ?? '', font: testo, mis: 9.5, col: GRAFITE }], x, w, inizio, true);
      y = (foglio === pagina ? Math.min(sinistra, destra) : destra) - 6;
    } else {
      const x = eu ? M + sx + tra : M, w = eu ? larga - sx - tra : larga, prima = w * 0.65;
      const disegna = (celle: string[], capo: boolean) => {
        const mis = capo ? 8 : 9.5, font = capo ? grassetto : testo, col = capo ? GREEN : GRAFITE;
        const alta = Math.max(...celle.map((c, i) => righe(c, font, mis, (i ? w - prima : prima) - 12).length)) * mis * 1.35 + 7;
        spazio(alta);
        if (capo) pagina.drawRectangle({ x, y: y - alta, width: w, height: alta, color: SABBIA });
        else pagina.drawLine({ start: { x, y: y - alta }, end: { x: x + w, y: y - alta }, thickness: 0.7, color: SABBIA });
        celle.forEach((c, i) => colonna([{ s: c, font, mis, col }], x + 6 + (i ? prima : 0), (i ? w - prima : prima) - 12, y - 1));
        y -= alta;
      };
      disegna(b.testata.map(t => t.toUpperCase()), true);
      b.righe.forEach(r => disegna(r, false));
      y -= 4;
    }
  }

  const pagine = pdf.getPages();
  pagine.forEach((p, i) => {
    const s = scrivibile(standard ? `Curriculum vitae di ${cv.nome}, estratto il ${giorno(oggi())}, pagina ${i + 1} di ${pagine.length}` : `${cv.nome} · CV estratto il ${giorno(oggi())} · ${i + 1} di ${pagine.length}`);
    p.drawText(s, { x: L - M - testo.widthOfTextAtSize(s, 8), y: 30, size: 8, font: testo, color: GRAFITE });
  });
  return new Blob([(await pdf.save()) as BlobPart], { type: 'application/pdf' });
}
