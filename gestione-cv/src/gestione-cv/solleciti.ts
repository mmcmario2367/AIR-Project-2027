/* CV fermi o mai compilati e bozza della mail di sollecito. L'applicazione non invia nulla. */
import type { Profilo } from './tipi';

export const SOGLIE = [90, 180, 365];
export const ultimoAggiornamento = (p: Profilo) => Object.values(p.aggiornato).sort().pop();
/** Giorni dall'ultimo aggiornamento; null se il CV non è mai stato compilato. */
export function fermoDa(p: Profilo, adesso = new Date()): number | null {
  const u = ultimoAggiornamento(p);
  if (!u) return null;
  const giorno = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((giorno(adesso) - giorno(new Date(u))) / 864e5));
}
export const daSollecitare = (p: Profilo, soglia = SOGLIE[0], adesso = new Date()) => { const g = fermoDa(p, adesso); return g === null || g > soglia; };

export interface Bozza { oggetto: string; testo: string }
export function bozzaSollecito(profili: Profilo[], soglia: number, indirizzo = '', adesso = new Date()): Bozza {
  const mai = profili.filter(p => fermoDa(p, adesso) === null).length, fermi = profili.length - mai;
  const perche = !fermi ? 'non risulta ancora compilato' : !mai ? `non viene aggiornato da più di ${soglia} giorni` : `non risulta compilato, oppure non viene aggiornato da più di ${soglia} giorni`;
  const entro = new Date(adesso.getTime() + 14 * 864e5).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  return {
    oggetto: fermi ? 'Aggiorna il tuo CV in Gestione CV' : 'Compila il tuo CV in Gestione CV',
    testo: `Ciao,\n\nil tuo CV in Gestione CV ${perche}.\n\nTi chiediamo di controllarlo entro il ${entro}: verifica competenze, esperienze, lingue e certificazioni, e aggiungi ciò che manca. Se hai già un CV recente, puoi caricarlo da «Aggiorna da un CV» e confermare le voci trovate.${indirizzo && `\n\nLo trovi qui: ${indirizzo}`}\n\nUn CV aggiornato ci aiuta a proporti per i progetti più adatti a te.\n\nGrazie,\nRisorse Umane`
  };
}

const base64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
/** Oggetto con lettere accentate: parti da al massimo 75 caratteri, come chiede lo standard, senza spezzare un carattere. */
function intestazione(s: string): string {
  const parti: string[] = [''];
  for (const c of s.replace(/[\r\n]+/g, ' ').trim()) if (new TextEncoder().encode(parti.at(-1)! + c).length > 42) parti.push(c); else parti[parti.length - 1] += c;
  return parti.map(p => `=?UTF-8?B?${base64(p)}?=`).join('\r\n ');
}
/** File .eml: Outlook lo apre come messaggio da inviare. I destinatari sono in copia nascosta. */
export function fileEml({ oggetto, testo }: Bozza, mittente: string, destinatari: string[]): string {
  let binario = '';
  for (const b of new TextEncoder().encode(testo.replace(/\r?\n/g, '\r\n'))) binario += String.fromCharCode(b);
  return ['X-Unsent: 1', `From: ${mittente}`, `To: ${mittente}`, `Bcc: ${destinatari.join(',\r\n ')}`, `Subject: ${intestazione(oggetto)}`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', btoa(binario).match(/.{1,76}/g)?.join('\r\n') ?? '', ''].join('\r\n');
}
/** Collegamento che apre il programma di posta già compilato; vuoto se è troppo lungo per essere gestito ovunque. */
export function collegamentoPosta({ oggetto, testo }: Bozza, mittente: string, destinatari: string[]): string {
  const url = `mailto:${encodeURIComponent(mittente)}?bcc=${destinatari.map(encodeURIComponent).join(',')}&subject=${encodeURIComponent(oggetto)}&body=${encodeURIComponent(testo.replace(/\r?\n/g, '\r\n'))}`;
  return url.length <= 2000 ? url : '';
}
