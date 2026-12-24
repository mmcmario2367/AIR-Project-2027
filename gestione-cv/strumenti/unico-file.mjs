/* Riunisce la compilazione «anteprima» in una sola pagina HTML, che si apre anche con un doppio clic. */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const radice = new URL('..', import.meta.url).pathname, base = join(radice, 'node_modules/.anteprima');
const file = await readdir(join(base, 'assets'));
const leggi = async est => (await Promise.all(file.filter(f => f.endsWith(est)).map(f => readFile(join(base, 'assets', f), 'utf8')))).join('\n');
if (file.filter(f => f.endsWith('.js')).length !== 1) throw new Error('Mi aspettavo un solo file JavaScript.');
const js = (await leggi('.js')).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'), css = await leggi('.css');
const pagina = (await readFile(join(base, 'index.html'), 'utf8')).replace(/\s*<script type="module"[^>]*><\/script>/, '').replace(/\s*<link rel="stylesheet"[^>]*>/, () => `\n<style>${css}</style>`).replace('</body>', () => `<script type="module">${js}</script>\n</body>`);
await mkdir(join(radice, 'anteprima'), { recursive: true });
await writeFile(join(radice, 'anteprima/gestione-cv.html'), pagina);
console.log(`anteprima/gestione-cv.html: ${(pagina.length / 1e6).toFixed(1)} MB`);
