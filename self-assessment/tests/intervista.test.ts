import { describe, expect, it } from 'vitest';
import { leggiMinuti, leggiVolume, leggiAutomazione, rispondi, ripresa, domanda } from '../src/app/intervista';
import { oreProcesso } from '../src/app/calcoli';
import type { Processo } from '../src/app/tipi';

const vuoto = (): Processo => ({ id: 'p1', area: 'bid', nome: 'Gestione offerte', descrizione: '', referente: 'Bid manager', attivita: [], stato: 'da compilare', versione: 1, commenti: [], proposto: false, creato: '', creatoDa: '', aggiornato: '', aggiornatoDa: '', inviato: '' });

describe('lettura delle risposte', () => {
  it('tempi', () => {
    expect(leggiMinuti('15 minuti')).toBe(15);
    expect(leggiMinuti("mezz'ora")).toBe(30);
    expect(leggiMinuti('1 ora e 30')).toBe(90);
    expect(leggiMinuti('2 ore')).toBe(120);
    expect(leggiMinuti("un'ora")).toBe(60);
    expect(leggiMinuti('1,5 h')).toBe(90);
    expect(leggiMinuti('dieci minuti')).toBe(10);
    expect(leggiMinuti('boh')).toBeNull();
  });
  it('volumi e periodi', () => {
    expect(leggiVolume('20 al giorno')).toEqual({ volume: 20, frequenza: 'giorno' });
    expect(leggiVolume('3 a settimana')).toEqual({ volume: 3, frequenza: 'settimana' });
    expect(leggiVolume('tutti i giorni')).toEqual({ volume: 1, frequenza: 'giorno' });
    expect(leggiVolume('una volta al mese')).toEqual({ volume: 1, frequenza: 'mese' });
    expect(leggiVolume('40')).toEqual({ volume: 40, frequenza: null });
  });
  it('automazione', () => {
    expect(leggiAutomazione('A mano')).toBe('manuale');
    expect(leggiAutomazione('In parte automatico')).toBe('parziale');
    expect(leggiAutomazione('Automatico')).toBe('automatica');
  });
});

describe('intervista guidata', () => {
  it('costruisce un processo completo con risposte rapide', () => {
    let p = vuoto(), t = ripresa(p);
    const dì = (r: string) => { const e = rispondi(p, t, r); p = e.p; t = e.turno; return e; };
    expect(t.campo).toBe('avvio');
    dì('Arriva una richiesta di offerta');
    expect(t.campo).toBe('nome');
    dì('registro la richiesta');
    expect(p.attivita[0].nome).toBe('Registro la richiesta');
    expect(t.campo).toBe('chi');
    dì('Io'); expect(p.attivita[0].chi).toBe('Bid manager');
    dì('15 minuti');
    dì('40'); expect(t.campo).toBe('periodo');
    dì('Al mese');
    dì('A mano'); dì('Excel'); dì('No, fila liscio');
    expect(t.campo).toBe('prossimo');
    dì('Preparo la bozza');
    dì('Bid manager'); dì('2 ore'); dì('40 al mese'); dì('In parte automatico'); dì('Word'); dì('Mancano spesso dati, 20%');
    expect(p.attivita[1].rilavorazioni).toBe(20);
    dì('Il processo finisce qui'); expect(t.campo).toBe('fine');
    dì('Invio al cliente'); expect(t.campo).toBe('chiuso');
    expect(p.descrizione).toContain('Si chiude: Invio al cliente');
    expect(p.attivita).toHaveLength(2);
    expect(oreProcesso(p)).toBeCloseTo((15 * 480 + 120 * 480) / 60);
    expect(domanda(p, t).testo).toContain('Tutti i dati indispensabili');
  });
  it('chiede di nuovo se il tempo non si capisce e riprende dai dati mancanti', () => {
    let p = vuoto(); p = { ...p, descrizione: 'Parte quando: x' };
    let e = rispondi(p, { campo: 'nome' }, 'controllo');
    e = rispondi(e.p, e.turno, 'Analista');
    const r = rispondi(e.p, e.turno, 'abbastanza');
    expect(r.turno.campo).toBe('tempo');
    expect(r.conferma).toMatch(/Non ho capito/);
    expect(ripresa(r.p)).toEqual({ campo: 'tempo', att: r.p.attivita[0].id });
  });
});

describe('ruolo di chi compila', () => {
  it('chiede il ruolo una volta se il referente non c’è', () => {
    const p: Processo = { ...vuoto(), referente: '', descrizione: 'Parte quando: x' };
    let e = rispondi(p, { campo: 'nome' }, 'controllo');
    e = rispondi(e.p, e.turno, 'io');
    expect(e.turno.campo).toBe('ruolo');
    e = rispondi(e.p, e.turno, 'addetto paghe');
    expect(e.p.referente).toBe('Addetto paghe');
    expect(e.p.attivita[0].chi).toBe('Addetto paghe');
    expect(e.turno.campo).toBe('tempo');
  });
});
