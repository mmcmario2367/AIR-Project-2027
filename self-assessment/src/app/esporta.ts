/* Esportazione in Excel per le analisi dei consulenti. */
import { completezza, misura, occorrenzeAnno, oreAnnue, oreProcesso, segnalazioni } from './calcoli';
import type { Dati } from './tipi';

const r1 = (n: number | null | undefined) => (n == null ? '' : Math.round(n * 10) / 10);

export async function esportaExcel(dati: Dati, area?: string) {
  const XLSX = await import('xlsx');
  const nomeArea = (id: string) => dati.aree.find(a => a.id === id)?.nome ?? id;
  const processi = dati.processi.filter(p => !area || p.area === area);
  const attivita = processi.flatMap(p => p.attivita.map(a => {
    const m = misura(a, dati.diario);
    return {
      Area: nomeArea(p.area), Processo: p.nome, Stato: p.stato, Attività: a.nome, Descrizione: a.descrizione, Chi: a.chi, Sistemi: a.sistemi,
      'Minuti ogni volta': r1(a.minuti), 'Quante volte': r1(a.volume), Periodo: a.frequenza, 'Volte l’anno': r1(occorrenzeAnno(a)), 'Ore l’anno': r1(oreAnnue(a)),
      Automazione: a.automazione, Criticità: a.criticita, 'Rilavorazioni %': r1(a.rilavorazioni), Problemi: a.problemi, Idee: a.idee,
      'Pratiche nel diario': m?.pratiche ?? '', 'Minuti medi nel diario': r1(m?.minutiMedi), 'Scarto dalla stima %': m?.scarto != null ? Math.round(m.scarto * 100) : ''
    };
  }));
  const fogli: [string, object[]][] = [
    ['Processi', processi.map(p => ({ Area: nomeArea(p.area), Processo: p.nome, Stato: p.stato, Attività: p.attivita.length, 'Completezza %': completezza(p), 'Ore l’anno': r1(oreProcesso(p)), Referente: p.referente, Aggiornato: p.aggiornato.slice(0, 10) }))],
    ['Attività', attivita],
    ['Segnalazioni', segnalazioni(processi, dati.diario).map(s => ({ Gravità: s.gravita, Area: nomeArea(s.processo.area), Processo: s.processo.nome, Attività: s.attivita?.nome ?? '', Segnalazione: s.testo }))],
    ['Use case', (dati.usecase ?? []).filter(u => !area || u.area === area).map(u => {
      const att = dati.processi.flatMap(p => p.attivita).filter(a => u.attivita.includes(a.id));
      const base = att.reduce((s, a) => s + (oreAnnue(a) ?? 0), 0);
      return { 'Use case': u.nome, Area: nomeArea(u.area), Leva: u.leva, 'Attività coinvolte': att.map(a => a.nome).join('; '), 'Ore l’anno di base': r1(base), 'Riduzione stimata %': u.riduzione, 'Ore liberate': r1(base * u.riduzione / 100), Descrizione: u.descrizione, Note: u.note };
    })]
  ];
  const wb = XLSX.utils.book_new();
  for (const [nome, righe] of fogli) {
    const ws = XLSX.utils.json_to_sheet(righe.length ? righe : [{ '': 'Nessun dato' }]);
    const chiavi = Object.keys(righe[0] ?? {});
    ws['!cols'] = chiavi.map(k => ({ wch: Math.min(60, Math.max(k.length + 2, ...righe.map(r => String((r as Record<string, unknown>)[k] ?? '').length))) }));
    XLSX.utils.book_append_sheet(wb, ws, nome);
  }
  const giorno = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `AIR_self-assessment_${area ? nomeArea(area).replace(/\W+/g, '-') + '_' : ''}${giorno}.xlsx`);
}
