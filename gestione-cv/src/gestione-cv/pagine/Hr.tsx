/* Pagine riservate a HR: richieste di nuove voci, liste validate, modelli di CV. */
import { useMemo, useState } from 'react';
import { accendiModello, aggiungiModello, approvaRichiesta, respingiRichiesta, richiesteVisibili, sostituisciListe, togliModello, useArchivio, voceInLista } from '../archivio';
import { ETICHETTA_LISTA, GRUPPO_LISTA, gruppiDi } from '../campi';
import { leggiFileListe, riepilogo, type Importazione } from '../dati/importaListe';
import { trovaPersona } from '../gerarchia';
import { valoriPer } from '../modelli/contenuto';
import { MODELLI_BASE, scarica, tuttiIModelli, type Modello } from '../modelli/modelli';
import { chiave, conta, giorno, numero, simili } from '../testo';
import { NOMI_LISTE, nuovoId, type DocumentoCv, type Liste, type NomeLista, type Richiesta } from '../tipi';
import { Errore, Finestra, Riga, Testata, Vuoto, ZonaFile, messaggio, useAvviso } from '../ui';
import { Anteprima } from './Estrazione';

/* Richieste */

export function RichiestePage({ chi }: { chi: string }) {
  const { persone } = useArchivio(), avvisa = useAvviso();
  const [concluse, setConcluse] = useState(false), [aperta, setAperta] = useState<{ r: Richiesta; azione: 'approva' | 'respingi' } | null>(null);
  const tutte = richiesteVisibili(chi), righe = tutte.filter(r => (r.stato === 'attesa') !== concluse);
  const nome = (email: string) => trovaPersona(persone, email)?.nome ?? email;
  return <>
    <Testata sopra="Gestione HR" prima="Richieste in" parola="attesa" />
    <p className="hub-hint">Voci che le persone hanno proposto perché mancano nelle liste. Dopo l’approvazione una voce si può selezionare da tutti; nel profilo la aggiunge solo l’interessato.</p>
    <div className="cv-schede" role="group" aria-label="Stato delle richieste">{([[false, 'In attesa'], [true, 'Concluse']] as const).map(([c, t]) => <button key={t} type="button" aria-pressed={concluse === c} onClick={() => setConcluse(c)}>{t} ({tutte.filter(r => (r.stato === 'attesa') !== c).length})</button>)}</div>
    <div className="hub-table-card">{righe.length ? <table className="hub-table">
      <thead><tr><th>Voce proposta</th><th>Lista</th><th>Chi e perché</th><th>{concluse ? 'Esito' : 'Inviata'}</th>{!concluse && <th><span className="hub-sr">Azioni</span></th>}</tr></thead>
      <tbody>{righe.map(r => <tr key={r.id}>
        <td className="client">{r.nome}</td><td>{ETICHETTA_LISTA[r.lista]}{r.gruppo && <div className="cv-dettaglio">{r.gruppo}</div>}</td><td>{nome(r.da)}<div className="cv-dettaglio">{r.motivo || 'Nessun motivo indicato'}</div></td>
        <td>{concluse ? <>{r.stato === 'approvata' ? `Approvata come «${r.nomeFinale}»` : `Non approvata: ${r.nota}`}<div className="cv-dettaglio">{giorno(r.decisaIl)}</div></> : giorno(r.creata)}</td>
        {!concluse && <td className="act"><button type="button" className="hub-row-btn ghost" onClick={() => setAperta({ r, azione: 'respingi' })}>Non approvare<span className="hub-sr"> {r.nome}</span></button><button type="button" className="hub-row-btn" onClick={() => setAperta({ r, azione: 'approva' })}>Approva<span className="hub-sr"> {r.nome}</span></button></td>}
      </tr>)}</tbody></table> : <Vuoto>{concluse ? 'Non ci sono ancora richieste concluse.' : 'Nessuna richiesta in attesa. Quando una persona propone una voce, la trovi qui.'}</Vuoto>}</div>
    {aperta && <Decisione key={aperta.r.id} {...aperta} chi={chi} onChiudi={() => setAperta(null)} onFatto={t => { setAperta(null); avvisa(t); }} />}
  </>;
}

function Decisione({ r, azione, chi, onFatto, onChiudi }: { r: Richiesta; azione: 'approva' | 'respingi'; chi: string; onFatto: (t: string) => void; onChiudi: () => void }) {
  const { liste } = useArchivio(), approva = azione === 'approva';
  const [nome, setNome] = useState(r.nome), [gruppo, setGruppo] = useState(r.gruppo), [nota, setNota] = useState(''), [errore, setErrore] = useState('');
  const gia = voceInLista(liste, r.lista, nome, gruppo), vicine = gia ? [] : liste[r.lista].filter(v => simili(v.nome, nome)).slice(0, 6), etichetta = GRUPPO_LISTA[r.lista];
  const conferma = () => {
    try {
      if (approva) { approvaRichiesta(chi, r.id, nome, gruppo); onFatto(`«${nome.trim()}» è ora selezionabile.`); }
      else { respingiRichiesta(chi, r.id, nota); onFatto('Richiesta conclusa: chi l’ha inviata vedrà il motivo.'); }
    } catch (e) { setErrore(messaggio(e)); }
  };
  return (
    <Finestra titolo={approva ? 'Approva la nuova voce' : 'Non approvare la voce'} modificata={nome !== r.nome || gruppo !== r.gruppo || !!nota} onChiudi={onChiudi} piede={chiudi => <><button type="button" className="hub-chip" onClick={chiudi}>Annulla</button><button type="button" className="hub-btn primary" onClick={conferma}>{approva ? 'Approva' : 'Non approvare'}</button></>}>
      <form className="cv-modulo" onSubmit={e => { e.preventDefault(); conferma(); }}>
        {approva ? <>
          <Riga etichetta="Nome nella lista" obbligatorio larga suggerimento="Puoi correggerlo: la persona vedrà il nome approvato.">{id => <input id={id} value={nome} onChange={e => { setNome(e.target.value); setErrore(''); }} />}</Riga>
          {etichetta && <Riga etichetta={etichetta} larga>{id => <select id={id} value={gruppo} onChange={e => setGruppo(e.target.value)}><option value="">Non indicato</option>{gruppiDi(liste, r.lista).map(g => <option key={g}>{g}</option>)}</select>}</Riga>}
          {gia && <p className="hub-hint larga">Questa voce c’è già: approvando, la persona verrà indirizzata a «{gia.nome}» senza creare un doppione.</p>}
          {vicine.length > 0 && <p className="hub-hint larga">Nella lista ci sono voci simili: {vicine.map((v, i) => <span key={v.nome}>{i > 0 && ', '}<button type="button" className="cv-testo-link" onClick={() => setNome(v.nome)}>{v.nome}</button></span>)}. Sceglierne una evita un doppione.</p>}
        </> : <Riga etichetta="Motivo" obbligatorio larga suggerimento={`${r.nome}: chi l’ha proposta leggerà questo testo.`}>{id => <textarea id={id} rows={3} value={nota} onChange={e => { setNota(e.target.value); setErrore(''); }} />}</Riga>}
        {errore && <Errore>{errore}</Errore>}
      </form>
    </Finestra>
  );
}

/* Liste validate */

export function ListePage({ chi }: { chi: string }) {
  const { liste } = useArchivio(), avvisa = useAvviso();
  const [lista, setLista] = useState<NomeLista>('tecniche'), [cerca, setCerca] = useState(''), [gruppo, setGruppo] = useState('');
  const [leggo, setLeggo] = useState(''), [errore, setErrore] = useState(''), [letta, setLetta] = useState<Importazione | null>(null);
  const voci = liste[lista].filter(v => (!gruppo || v.gruppi?.includes(gruppo)) && chiave(v.nome).includes(chiave(cerca))), etichetta = GRUPPO_LISTA[lista];
  const leggi = async (files: File[]) => {
    setErrore(''); setLeggo('Leggo le liste…');
    const insieme: Importazione = { liste: {}, note: [] }, ignoti: string[] = [];
    for (const f of files) {
      try {
        const r = await leggiFileListe(await f.arrayBuffer(), f.name);
        if (!Object.keys(r.liste).length) ignoti.push(f.name);
        Object.assign(insieme.liste, r.liste); insieme.note.push(...r.note);
      } catch { ignoti.push(f.name); }
    }
    setLeggo('');
    if (ignoti.length) setErrore(`Non ho riconosciuto le colonne di: ${ignoti.join(', ')}. Per le soft skill serve un foglio con la colonna «Soft Skill».`);
    if (Object.keys(insieme.liste).length) setLetta(insieme);
  };
  const scaricaLista = async () => {
    const XLSX = await import('xlsx'), libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([['Voce', ...(etichetta ? [etichetta] : [])], ...liste[lista].map(v => [v.nome, ...(etichetta ? [(v.gruppi ?? []).join('; ')] : [])])]), 'Lista');
    scarica(new Blob([XLSX.write(libro, { type: 'array', bookType: 'xlsx' })]), `Lista_${ETICHETTA_LISTA[lista].replace(/ /g, '_')}.xlsx`);
  };
  return <>
    <Testata sopra="Gestione HR" prima="Liste" parola="validate"><button type="button" className="hub-chip" onClick={scaricaLista}>Scarica questa lista</button></Testata>
    <p className="hub-hint">I valori che le persone possono selezionare. Per aggiornarli carica i file Excel: l’applicazione mostra che cosa cambia prima di sostituire una lista.</p>
    <ZonaFile accetta=".xlsx" piu testo="Trascina qui uno o più file Excel delle liste" occupata={leggo} onFile={leggi} />
    {errore && <Errore>{errore}</Errore>}
    <div className="hub-tools">
      <select className="hub-filter" aria-label="Lista" value={lista} onChange={e => { setLista(e.target.value as NomeLista); setGruppo(''); setCerca(''); }}>{NOMI_LISTE.map(l => <option key={l} value={l}>{ETICHETTA_LISTA[l]} ({numero(liste[l].length)})</option>)}</select>
      {etichetta && <select className="hub-filter" aria-label={etichetta} value={gruppo} onChange={e => setGruppo(e.target.value)}><option value="">{etichetta}: tutti</option>{gruppiDi(liste, lista).map(g => <option key={g}>{g}</option>)}</select>}
      <input className="hub-search" type="search" aria-label="Cerca nella lista" placeholder="Cerca una voce…" value={cerca} onChange={e => setCerca(e.target.value)} />
    </div>
    <div className="hub-table-card">{voci.length ? <table className="hub-table"><thead><tr><th>Voce</th>{etichetta && <th>{etichetta}</th>}</tr></thead><tbody>{voci.slice(0, 100).map(v => <tr key={v.nome}><td className="client">{v.nome}</td>{etichetta && <td>{v.gruppi?.join(', ')}</td>}</tr>)}</tbody></table> : <Vuoto>{liste[lista].length ? 'Nessuna voce corrisponde alla ricerca.' : 'Questa lista è vuota: carica il file Excel corrispondente.'}</Vuoto>}</div>
    <p className="hub-hint" role="status">{conta(voci.length, 'voce', 'voci')}{voci.length > 100 && ', mostro le prime 100: usa la ricerca per trovare le altre'}.</p>
    {letta && <ConfermaListe letta={letta} attuali={liste} onChiudi={() => setLetta(null)} onConferma={() => { const tenute = sostituisciListe(chi, letta.liste); setLetta(null); avvisa(`Liste aggiornate.${tenute.length ? ` Ho mantenuto ${conta(tenute.length, 'voce approvata che non era', 'voci approvate che non erano')} nel file: ${tenute.join(', ')}.` : ''}`); }} />}
  </>;
}
function ConfermaListe({ letta, attuali, onConferma, onChiudi }: { letta: Importazione; attuali: Liste; onConferma: () => void; onChiudi: () => void }) {
  const cambi = NOMI_LISTE.filter(l => letta.liste[l]).map(l => {
    const prima = new Set(attuali[l].map(v => chiave(v.nome))), dopo = new Set(letta.liste[l]!.map(v => chiave(v.nome)));
    return { l, nuove: [...dopo].filter(x => !prima.has(x)).length, tolte: [...prima].filter(x => !dopo.has(x)).length };
  }).filter(c => c.nuove || c.tolte);
  return (
    <Finestra titolo="Sostituire le liste?" onChiudi={onChiudi} piede={chiudi => <><button type="button" className="hub-chip" onClick={chiudi}>Annulla</button><button type="button" className="hub-btn primary" onClick={onConferma}>Sostituisci le liste</button></>}>
      <p className="cv-testo">{riepilogo(letta.liste, ETICHETTA_LISTA) || 'Livelli aggiornati.'}</p>
      {cambi.map(c => <p key={c.l} className="cv-testo">{ETICHETTA_LISTA[c.l]}: {conta(c.nuove, 'voce nuova', 'voci nuove')}, {conta(c.tolte, 'voce non più presente', 'voci non più presenti')}.</p>)}
      {!cambi.length && <p className="cv-testo">I nomi sono gli stessi già in uso: possono cambiare solo i gruppi e i livelli.</p>}
      {letta.note.map(n => <p key={n} className="hub-hint">{n}</p>)}
      <p className="hub-hint">Nei profili le voci già scritte restano, anche se non sono più nella lista.</p>
    </Finestra>
  );
}

/* Modelli */

/** CV inventato, per mostrare un modello e controllare i segnaposto. */
export const CV_ESEMPIO: DocumentoCv = {
  nome: 'Mario Rossi', ruolo: 'Developer Sr', email: 'mario.rossi@example.com', sintesi: 'Sviluppo servizi web e accompagno il gruppo dall’analisi al rilascio.',
  tecniche: [{ id: '1', voce: 'Java', livello: 'Esperto' }, { id: '2', voce: 'SQL', livello: 'Avanzato' }, { id: '3', voce: 'Docker', livello: 'Intermedio' }],
  soft: [{ id: '1', voce: 'Problem solving' }, { id: '2', voce: 'Lavoro di squadra' }],
  lingue: [{ id: '1', voce: 'Italiano', livello: 'C2 - Madrelingua' }, { id: '2', voce: 'Inglese', livello: 'B2' }],
  certificazioni: [{ id: '1', voce: 'Professional Scrum Master I', ente: 'Scrum.org', conseguita: '2024-05', scadenza: '' }],
  esperienze: [{ id: '1', voce: 'Developer Sr', azienda: 'Azienda di prova Alfa', settore: 'Utility', cliente: '', dal: '2021-03', al: '', descrizione: 'Sviluppo di servizi e definizione delle prove automatiche.' }, { id: '2', voce: 'Developer', azienda: 'Società di prova Beta', settore: 'Media', cliente: '', dal: '2016-09', al: '2021-02', descrizione: 'Sviluppo di applicazioni web.' }],
  istruzione: [{ id: '1', voce: 'Informatica', livello: 'Secondo Ciclo (Laurea Magistrale)', istituto: 'Università di Esempio', anno: '2016' }]
};

export function ModelliPage({ chi }: { chi: string }) {
  const { modelli, modelliSpenti, liste } = useArchivio(), avvisa = useAvviso(), tutti = useMemo(() => tuttiIModelli(modelli), [modelli]);
  const [leggo, setLeggo] = useState(''), [errori, setErrori] = useState<string[]>([]), [scelto, setScelto] = useState('standard'), [daTogliere, setDaTogliere] = useState<Modello | null>(null);
  const mostrato = tutti.find(m => m.id === scelto) ?? tutti[0], accesi = tutti.filter(m => !modelliSpenti.includes(m.id)).length;
  const carica = async ([file]: File[]) => {
    setErrori([]); setLeggo(`Controllo ${file.name}…`);
    try {
      const { controllaModello } = await import('../modelli/segnaposto');
      const dati = new Uint8Array(await file.arrayBuffer()), problemi = await controllaModello(dati, valoriPer(CV_ESEMPIO, liste));
      if (problemi.length) setErrori(problemi);
      else { const id = nuovoId(); aggiungiModello(chi, { id, nome: file.name.replace(/\.docx$/i, ''), file: dati }); setScelto(id); avvisa('Modello caricato: ora si può scegliere.'); }
    } catch (e) { setErrori([messaggio(e)]); }
    setLeggo('');
  };
  const scaricaBase = async (m: Modello) => scarica(new Blob([((m.file ?? await (await import('../modelli/word')).wordConSegnaposto(m.base!)) as BlobPart)]), `Modello_${m.nome.replace(/\s+/g, '_')}.docx`);
  return <>
    <Testata sopra="Gestione HR" prima="Modelli di" parola="CV" />
    <p className="hub-hint">Un modello è un file Word con segnaposto come {'{{nome}}'}. Il modo più semplice per crearne uno è scaricare un modello esistente, cambiarne l’aspetto in Word e caricarlo qui.</p>
    <ZonaFile accetta=".docx" testo="Trascina qui un modello Word" occupata={leggo} onFile={carica} />
    {errori.length > 0 && <Errore>Il modello non è stato caricato. {errori.join(' ')}</Errore>}
    <div className="hub-table-card"><table className="hub-table"><thead><tr><th>Modello</th><th>Disponibile</th><th><span className="hub-sr">Azioni</span></th></tr></thead><tbody>{tutti.map(m => {
      const acceso = !modelliSpenti.includes(m.id);
      return <tr key={m.id}><td><div className="cv-voce">{m.nome}</div><div className="cv-dettaglio">{m.descrizione}</div></td>
        <td><label className="cv-spunta"><input type="checkbox" checked={acceso} disabled={acceso && accesi === 1} onChange={e => accendiModello(chi, m.id, e.target.checked)} /> {acceso ? 'Sì' : 'No'}<span className="hub-sr">, {m.nome}</span></label></td>
        <td className="act">{!MODELLI_BASE.some(b => b.id === m.id) && <button type="button" className="hub-row-btn ghost" disabled={acceso && accesi === 1} onClick={() => setDaTogliere(m)}>Togli</button>}<button type="button" className="hub-row-btn ghost" onClick={() => scaricaBase(m)}>Scarica<span className="hub-sr"> {m.nome}</span></button><button type="button" className="hub-row-btn" aria-pressed={m === mostrato} onClick={() => setScelto(m.id)}>Anteprima<span className="hub-sr"> {m.nome}</span></button></td></tr>;
    })}</tbody></table></div>
    <section><h2 className="cv-titolo">Anteprima: {mostrato.nome}</h2><Anteprima modello={mostrato} cv={CV_ESEMPIO} /></section>
    {daTogliere && <Finestra titolo="Togliere questo modello?" onChiudi={() => setDaTogliere(null)} piede={chiudi => <><button type="button" className="hub-chip" onClick={chiudi}>Annulla</button><button type="button" className="hub-btn primary" onClick={() => { togliModello(chi, daTogliere.id); setDaTogliere(null); avvisa('Modello tolto.'); }}>Togli il modello</button></>}><p className="cv-testo">«{daTogliere.nome}» non sarà più disponibile. I CV già scaricati non cambiano.</p></Finestra>}
  </>;
}
