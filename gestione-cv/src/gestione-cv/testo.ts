/* Confronto tra testi e date: usato dalle liste, dalla ricerca e dalla lettura dei CV. */

export const pulisci = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();
/** Minuscolo e senza accenti: due testi con la stessa chiave si considerano uguali. */
export const chiave = (s: string) => pulisci(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'").toLowerCase();
export const perNome = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, 'it', { sensitivity: 'base' });
export const numero = (n: number) => n.toLocaleString('it-IT');
/** Singolare o plurale con il numero davanti: conta(1, 'voce', 'voci') → «1 voce». */
export const conta = (n: number, uno: string, molti: string) => `${numero(n)} ${n === 1 ? uno : molti}`;

/** Da «AAAA-MM» o «AAAA» a «MM/AAAA» o «AAAA». */
export const mostraData = (d: string) => (/^\d{4}-\d{2}$/.test(d) ? `${d.slice(5)}/${d.slice(0, 4)}` : d);
/** Da «MM/AAAA» o «AAAA» alla forma conservata; null se la data non è valida. */
export function leggiData(s: string): string | null {
  const t = pulisci(s);
  if (!t) return '';
  const m = t.match(/^(?:(\d{1,2})[/.-])?((?:19|20)\d{2})$/);
  if (!m) return null;
  if (!m[1]) return m[2];
  const mese = Number(m[1]);
  return mese >= 1 && mese <= 12 ? `${m[2]}-${String(mese).padStart(2, '0')}` : null;
}
export const oggi = () => new Date().toISOString();
export const giorno = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('it-IT') : 'mai');
export const periodo = (dal: string, al: string) => (dal || al ? `${mostraData(dal) || '…'} – ${al ? mostraData(al) : 'in corso'}` : '');

/** Vero se i due testi si somigliano: uno contiene l'altro, oppure differiscono per pochi caratteri. */
export function simili(a: string, b: string): boolean {
  const x = chiave(a).replace(/[^a-z0-9+#]/g, ''), y = chiave(b).replace(/[^a-z0-9+#]/g, '');
  if (!x || !y) return false;
  if (x === y) return true;
  const corto = Math.min(x.length, y.length);
  if (corto >= 4 && (x.includes(y) || y.includes(x))) return true;
  const limite = corto >= 9 ? 2 : corto >= 5 ? 1 : 0;
  if (!limite || Math.abs(x.length - y.length) > limite) return false;
  let riga = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) {
    const nuova = [i];
    for (let j = 1; j <= y.length; j++) nuova[j] = Math.min(riga[j] + 1, nuova[j - 1] + 1, riga[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    riga = nuova;
  }
  return riga[y.length] <= limite;
}
