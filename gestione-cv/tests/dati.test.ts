import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { Liste, NomeLista } from '../src/gestione-cv/tipi';
import { datiDiProva } from '../src/prova/dati';
import { SOFT_PROVVISORIE } from '../src/prova/softskill';

it('i profili di prova usano solo voci delle liste e nessun cliente', () => {
  const liste = JSON.parse(readFileSync('dati/liste-prova.json', 'utf8')) as Liste;
  if (!liste.soft.length) liste.soft = SOFT_PROVVISORIE;
  const manca: string[] = [];
  const serve = (lista: NomeLista, nome: string, gruppo?: string) => {
    const v = liste[lista].find(x => x.nome === nome);
    if (!v || (gruppo && !v.gruppi?.includes(gruppo))) manca.push(`${lista}: ${nome} ${gruppo ?? ''}`);
  };
  for (const p of datiDiProva(liste).profili) {
    serve('ruoli', p.ruolo);
    p.tecniche.forEach(x => serve('tecniche', x.voce));
    p.soft.forEach(x => serve('soft', x.voce));
    p.lingue.forEach(x => { serve('lingue', x.voce); expect(liste.livelliLingua).toContain(x.livello); });
    p.certificazioni.forEach(x => serve('certificazioni', x.voce));
    p.esperienze.forEach(x => { serve('ruoli', x.voce); serve('settori', x.settore); expect(x.cliente).toBe(''); });
    p.istruzione.forEach(x => serve('istruzione', x.voce, x.livello));
  }
  expect(manca).toEqual([]);
});
