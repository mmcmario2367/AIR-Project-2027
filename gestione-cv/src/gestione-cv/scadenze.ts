/* Scadenza delle certificazioni e bozza della richiesta all'ente certificatore. L'applicazione non invia nulla. */
import { mostraData } from './testo';
import type { Certificazione, Rinnovo } from './tipi';

export const GIORNI_AVVISO = 90;
const mese = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
/** Una certificazione vale fino alla fine del mese di scadenza; se c'è solo l'anno, fino a dicembre. */
export function statoScadenza(c: Pick<Certificazione, 'scadenza' | 'perpetua'>, giorni = GIORNI_AVVISO, adesso = new Date()): 'scaduta' | 'in scadenza' | '' {
  const s = c.perpetua ? '' : c.scadenza.length === 4 ? `${c.scadenza}-12` : c.scadenza;
  if (!s) return '';
  return s < mese(adesso) ? 'scaduta' : s <= mese(new Date(adesso.getTime() + giorni * 864e5)) ? 'in scadenza' : '';
}

export const bozzaEnte = (r: Rinnovo, persona: string, conseguita: string) => ({
  oggetto: `Rinnovo certificazione: ${r.voce}`,
  testo: `Buongiorno,\n\nvi chiediamo di avviare il rinnovo di questa certificazione:\n\nCertificazione: ${r.voce}\nTitolare: ${persona}${conseguita ? `\nConseguita: ${mostraData(conseguita)}` : ''}\nScadenza: ${mostraData(r.scadenza)}\n\nVi preghiamo di indicarci i passaggi necessari, i costi e i tempi.\n\nGrazie,\nRisorse Umane`
});
export const collegamentoEnte = (a: string, oggetto: string, testo: string) => `mailto:${encodeURIComponent(a.trim())}?subject=${encodeURIComponent(oggetto)}&body=${encodeURIComponent(testo.replace(/\r?\n/g, '\r\n'))}`;
