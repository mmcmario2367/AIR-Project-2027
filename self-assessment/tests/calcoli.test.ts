import { describe, expect, it } from 'vitest';
import { candidata, completezza, mancanti, misura, oreAnnue, segnalazioni } from '../src/app/calcoli';
import type { Attivita, Processo } from '../src/app/tipi';

const att = (x: Partial<Attivita>): Attivita => ({ id: 'a1', nome: 'Compilazione del DGUE', descrizione: '', chi: '', minuti: 120, volume: 10, frequenza: 'mese', sistemi: '', automazione: 'manuale', criticita: 'alta', rilavorazioni: null, problemi: '', idee: '', ...x });
const proc = (attivita: Attivita[], stato: Processo['stato'] = 'inviato'): Processo => ({ id: 'p1', area: 'bid', nome: 'Documentazione', descrizione: '', referente: '', attivita, stato, versione: 1, commenti: [], proposto: false, creato: '', creatoDa: '', aggiornato: '', aggiornatoDa: '', inviato: '' });

describe('ore annue', () => {
  it('moltiplica minuti, volume e periodi', () => {
    expect(oreAnnue(att({}))).toBe(240);
    expect(oreAnnue(att({ minuti: 15, volume: 3, frequenza: 'giorno' }))).toBeCloseTo(165);
    expect(oreAnnue(att({ minuti: 60, volume: 2, frequenza: 'settimana' }))).toBe(92);
  });
  it('restituisce null se manca un dato', () => {
    expect(oreAnnue(att({ volume: null }))).toBeNull();
    expect(oreAnnue(att({ frequenza: '' }))).toBeNull();
  });
});

describe('completezza', () => {
  it('conta i cinque campi indispensabili', () => {
    expect(mancanti(att({ minuti: null, automazione: '' }))).toEqual(['tempo', 'automazione']);
    expect(completezza(proc([att({}), att({ id: 'a2', minuti: null, volume: null, frequenza: '', automazione: '', nome: '' })]))).toBe(50);
  });
});

describe('segnalazioni', () => {
  it('segnala un’attività da più di un FTE, come il controllo delle note spese', () => {
    const s = segnalazioni([proc([att({ nome: 'Controllo note spese', minuti: 120, volume: 1800, frequenza: 'anno' })])], []);
    expect(s[0].gravita).toBe('alta');
    expect(s[0].testo).toContain('3.600');
  });
  it('segnala lo scarto tra diario e stima', () => {
    const diario = [{ id: 'd', processo: 'p1', attivita: 'a1', autore: 'x', data: '2026-12-15', minuti: 450, quantita: 3, nota: '', creato: '' }];
    expect(misura(att({}), diario)?.scarto).toBeCloseTo(0.25);
    expect(segnalazioni([proc([att({ minuti: 100 })])], diario).some(s => s.testo.includes('Il diario'))).toBe(true);
  });
  it('non segnala campi vuoti finché il processo è in compilazione', () => {
    expect(segnalazioni([proc([att({ minuti: null })], 'in compilazione')], [])).toEqual([]);
  });
});

describe('candidate', () => {
  it('esclude le attività già automatiche', () => {
    expect(candidata(att({}))).toBe(true);
    expect(candidata(att({ automazione: 'automatica' }))).toBe(false);
    expect(candidata(att({ minuti: 5, volume: 1, rilavorazioni: 25 }))).toBe(true);
  });
});
