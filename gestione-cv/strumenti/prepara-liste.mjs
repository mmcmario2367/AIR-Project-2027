/* Prepara dati/liste.json dai file Excel delle liste validate.
   Uso: node strumenti/prepara-liste.mjs <file.xlsx> [altri file…]
   Il file prodotto contiene nomi di clienti: resta fuori dal codice dell'applicazione e non va in un repository pubblico. */
import { build } from 'esbuild';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const radice = new URL('..', import.meta.url).pathname;
const cartella = await mkdtemp(join(radice, 'node_modules/.liste-'));
const uscita = join(cartella, 'importa.mjs');
await build({ entryPoints: [join(radice, 'src/gestione-cv/dati/importaListe.ts')], bundle: true, format: 'esm', platform: 'node', external: ['xlsx'], outfile: uscita, logLevel: 'error' });
const { leggiFileListe } = await import(pathToFileURL(uscita).href);

const liste = { tecniche: [], soft: [], lingue: [], certificazioni: [], ruoli: [], settori: [], clienti: [], istruzione: [], livelliLingua: [], livelliIstruzione: [] };
for (const file of process.argv.slice(2)) {
  const r = await leggiFileListe(await readFile(file), basename(file));
  Object.assign(liste, r.liste);
  console.log(basename(file), Object.entries(r.liste).map(([k, v]) => `${k} ${v.length}`).join(', '));
  r.note.forEach(n => console.log('  -', n));
}
await writeFile(join(radice, 'dati/liste.json'), JSON.stringify(liste));
