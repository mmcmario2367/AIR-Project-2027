/* Scheda di un processo: il compilatore lo racconta in una conversazione, il flowchart si costruisce mentre risponde;
   l'elenco delle attività resta disponibile per chi preferisce compilare i campi. */
import { useEffect, useRef, useState } from 'react';
import { FREQUENZE, fmt, fte, mancanti, misura, occorrenzeAnno, oreAnnue, oreProcesso } from './calcoli';
import { commenta, eliminaProcesso, salvaProcesso } from './api';
import { Flusso } from './Flusso';
import { Intervista } from './Intervista';
import { nuovaAttivita } from './intervista';
import type { Attivita, Dati, Processo as P, VoceDiario } from './tipi';
import { Badge, Campo, Errore, Nota, Pagina, Riquadro, Testata, data, messaggio } from './ui';

const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));
type Vista = 'racconta' | 'flowchart' | 'elenco';

export function Processo({ dati, processo, onIndietro, onCambio, onTolto }: { dati: Dati; processo: P; onIndietro: () => void; onCambio: (p: P) => void; onTolto: (id: string) => void }) {
  const io = dati.utente, cons = io.ruolo !== 'compilatore';
  const [p, setP] = useState(processo), [sporco, setSporco] = useState(false), [errore, setErrore] = useState(''), [esito, setEsito] = useState(''), [occupato, setOccupato] = useState(false);
  const bloccato = !cons && p.stato === 'validato';
  const [vista, setVista] = useState<Vista>(cons || bloccato ? 'flowchart' : 'racconta');
  const [aperta, setAperta] = useState<string | null>(null);
  const [auto, setAuto] = useState<'' | 'salvo' | 'salvato'>('');
  const corrente = useRef(p), modifiche = useRef(0), timer = useRef<number>();
  corrente.current = p;

  const cambia = (x: Partial<P>, subito = false) => {
    setP(q => ({ ...q, ...x })); setSporco(true); setEsito(''); modifiche.current++;
    if (subito && !bloccato && p.nome) { window.clearTimeout(timer.current); timer.current = window.setTimeout(salvaAuto, 1200); }
  };
  // Salvataggio automatico durante la conversazione: nessuna risposta va persa se si chiude la pagina.
  const salvaAuto = async () => {
    const giro = modifiche.current, q = corrente.current;
    setAuto('salvo');
    try {
      const n = await salvaProcesso(q);
      const unito = { ...corrente.current, versione: n.versione, stato: n.stato, aggiornato: n.aggiornato, aggiornatoDa: n.aggiornatoDa, inviato: n.inviato, commenti: n.commenti };
      setP(unito); onCambio(unito);
      if (giro === modifiche.current) setSporco(false);
      setAuto('salvato');
    } catch (e) { setErrore(messaggio(e)); setAuto(''); }
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const cambiaAtt = (id: string, x: Partial<Attivita>) => cambia({ attivita: p.attivita.map(a => (a.id === id ? { ...a, ...x } : a)) });
  const sposta = (i: number, d: number) => { const l = [...p.attivita]; [l[i], l[i + d]] = [l[i + d], l[i]]; cambia({ attivita: l }); };
  const aggiungiDopo = (i: number) => { const a = nuovaAttivita(); const l = [...p.attivita]; l.splice(i + 1, 0, a); cambia({ attivita: l }); setAperta(a.id); };
  const elimina = (id: string) => { if (confirm('Eliminare questa attività?')) { cambia({ attivita: p.attivita.filter(x => x.id !== id) }); setAperta(null); } };

  const fai = async (azione: () => Promise<P | void>, testo: string) => {
    setOccupato(true); setErrore(''); setEsito('');
    try { const nuovo = await azione(); if (nuovo) { setP(nuovo); onCambio(nuovo); setSporco(false); } setEsito(testo); }
    catch (e) { setErrore(messaggio(e)); }
    setOccupato(false);
  };
  const salva = (invia = false) => { window.clearTimeout(timer.current); return fai(() => salvaProcesso({ ...corrente.current, invia }), invia ? 'Processo inviato ai consulenti AIR. Riceverai qui eventuali domande.' : 'Bozza salvata.'); };
  const indietro = () => { if (!sporco || confirm('Ci sono modifiche non salvate. Uscire comunque?')) onIndietro(); };
  const ore = oreProcesso(p);
  const incomplete = p.attivita.filter(a => mancanti(a).length).length;
  const sel = p.attivita.findIndex(a => a.id === aperta);
  const scheda = (a: Attivita, i: number) => (
    <SchedaAttivita a={a} i={i} n={p.attivita.length} bloccato={bloccato} diario={dati.diario}
      onCambia={x => cambiaAtt(a.id, x)} onSposta={d => sposta(i, d)} onDopo={() => aggiungiDopo(i)} onElimina={() => elimina(a.id)} onChiudi={() => setAperta(null)} />
  );

  return (
    <Pagina>
      <button type="button" className="hub-link" onClick={indietro}>Torna all’elenco</button>
      <Testata sopra={dati.aree.find(a => a.id === p.area)?.nome ?? 'Processo'} titolo={p.nome || 'Nuovo processo'}>
        <Badge stato={p.stato} />
      </Testata>
      {p.stato === 'da chiarire' && !cons && <div className="sa-avviso">I consulenti ti hanno chiesto un chiarimento: lo trovi in fondo alla pagina. Rispondi lì e, se serve, correggi le attività.</div>}
      {bloccato && <div className="sa-avviso">Il processo è validato. Per modificarlo scrivi ai consulenti in fondo alla pagina.</div>}

      <div className="sa-sommario">
        <div><strong>{p.attivita.length}</strong><span>passi</span></div>
        <div><strong>{fmt(ore)}</strong><span>ore l’anno</span></div>
        <div><strong>{fte(ore)}</strong><span>FTE (1.650 ore)</span></div>
        <div><strong>{incomplete}</strong><span>passi da completare</span></div>
      </div>

      <div className="sa-schede" role="tablist" aria-label="Come vuoi lavorare">
        {(!bloccato ? (['racconta', 'flowchart', 'elenco'] as Vista[]) : (['flowchart', 'elenco'] as Vista[])).map(v => (
          <button key={v} type="button" role="tab" aria-selected={vista === v} className={vista === v ? 'on' : ''} onClick={() => setVista(v)}>
            {v === 'racconta' ? 'Racconta' : v === 'flowchart' ? 'Flowchart' : 'Elenco dei campi'}
          </button>
        ))}
        {auto && vista === 'racconta' && <span className="hub-count" role="status">{auto === 'salvo' ? 'Salvataggio…' : 'Salvato automaticamente'}</span>}
      </div>

      {vista === 'racconta' && (
        <div className="sa-racconta">
          <Intervista p={p} ai={dati.ai.ai} onCambio={q => { const l = q.intervista ?? []; cambia({ descrizione: q.descrizione, referente: q.referente, attivita: q.attivita, intervista: l }, !cons && l.length > 1 && l[l.length - 1].da === 'sa'); }} />
          <div className="sa-racconta-flusso">
            <Flusso p={p} selezionata={aperta} onSeleziona={id => { setAperta(id); setVista('flowchart'); }} compatto />
            <Nota>Il flowchart si costruisce mentre rispondi. Clicca su un passo per correggerlo.</Nota>
          </div>
        </div>
      )}

      {vista === 'flowchart' && (
        <Riquadro titolo="Flowchart del processo" azioni={!bloccato && <button type="button" className="hub-row-btn" onClick={() => aggiungiDopo(p.attivita.length - 1)}>Aggiungi un passo</button>}>
          {!p.attivita.length && <Nota>Ancora nessun passo. Raccontalo nella scheda «Racconta», oppure aggiungi i passi qui.</Nota>}
          <Flusso p={p} selezionata={aperta} onSeleziona={setAperta} />
          {sel >= 0 ? scheda(p.attivita[sel], sel) : p.attivita.length > 0 && <Nota>Clicca su un passo per vederne e modificarne i dati.</Nota>}
          <Campo etichetta="Da che cosa parte e come si chiude" largo aiuto="Prima riga «Parte quando: …», seconda «Si chiude: …»: compaiono vicino a inizio e fine.">
            {id => <textarea id={id} rows={2} value={p.descrizione} disabled={bloccato} onChange={e => cambia({ descrizione: e.target.value })} />}
          </Campo>
        </Riquadro>
      )}

      {vista === 'elenco' && (<>
        <Riquadro titolo="Il processo">
          <div className="sa-griglia">
            <Campo etichetta="Nome">{id => <input id={id} value={p.nome} disabled={bloccato} onChange={e => cambia({ nome: e.target.value })} />}</Campo>
            <Campo etichetta="Chi ne è il riferimento" aiuto="Ruolo o nome della persona che lo conosce meglio.">{id => <input id={id} value={p.referente} disabled={bloccato} onChange={e => cambia({ referente: e.target.value })} />}</Campo>
            <Campo etichetta="A che cosa serve e quando parte" largo aiuto="Da che cosa inizia, con che cosa finisce, chi ne riceve il risultato.">{id => <textarea id={id} rows={3} value={p.descrizione} disabled={bloccato} onChange={e => cambia({ descrizione: e.target.value })} />}</Campo>
          </div>
        </Riquadro>
        <Riquadro titolo="Attività" azioni={!bloccato && <button type="button" className="hub-row-btn" onClick={() => aggiungiDopo(p.attivita.length - 1)}>Aggiungi un’attività</button>}>
          {!p.attivita.length && <Nota>Elenca i passi del processo nell’ordine in cui li svolgi. Per ciascuno indica quanto tempo richiede ogni volta e quante volte capita. Va bene una stima: il diario delle pratiche servirà a verificarla.</Nota>}
          <ol className="sa-attivita">
            {p.attivita.map((a, i) => {
              const o = oreAnnue(a), manca = mancanti(a), su = aperta === a.id;
              return (
                <li key={a.id} className={su ? 'aperta' : ''}>
                  <button type="button" className="sa-att-capo" aria-expanded={su} onClick={() => setAperta(su ? null : a.id)}>
                    <span className="sa-att-n">{i + 1}</span>
                    <span className="sa-att-nome">{a.nome || 'Attività senza nome'}</span>
                    <span className="sa-att-dati">{o != null ? `${fmt(o)} ore l’anno` : manca.length ? `manca: ${manca.join(', ')}` : ''}</span>
                  </button>
                  {su && scheda(a, i)}
                </li>
              );
            })}
          </ol>
        </Riquadro>
      </>)}

      <Errore>{errore}</Errore>
      {esito && <p className="hub-hint" role="status">{esito}</p>}
      {!bloccato && (
        <div className="sa-azioni">
          {(cons || p.creatoDa === io.id) && (p.stato === 'da compilare' || p.stato === 'in compilazione' || cons) && (
            <button type="button" className="hub-row-btn ghost" disabled={occupato} onClick={() => { if (confirm('Eliminare il processo e il suo diario?')) void fai(async () => { await eliminaProcesso(p.id); onTolto(p.id); }, ''); }}>Elimina il processo</button>
          )}
          <button type="button" className="hub-btn" disabled={occupato || !sporco} onClick={() => salva()}>Salva la bozza</button>
          {!cons && <button type="button" className="hub-btn primary" disabled={occupato || !p.attivita.length} onClick={() => { if (!incomplete || confirm(`${incomplete} passi hanno dati mancanti. Inviare comunque?`)) void salva(true); }}>Invia ai consulenti</button>}
          {cons && sporco && <span className="hub-count">Stai modificando come consulente: salva prima di cambiare lo stato.</span>}
        </div>
      )}

      <Dialogo dati={dati} p={p} sporco={sporco} onCambio={x => { setP(x); onCambio(x); }} />
    </Pagina>
  );
}

function SchedaAttivita({ a, i, n, bloccato, diario, onCambia, onSposta, onDopo, onElimina, onChiudi }: {
  a: Attivita; i: number; n: number; bloccato: boolean; diario: VoceDiario[];
  onCambia: (x: Partial<Attivita>) => void; onSposta: (d: number) => void; onDopo: () => void; onElimina: () => void; onChiudi: () => void;
}) {
  const o = oreAnnue(a), m = misura(a, diario), occ = occorrenzeAnno(a);
  return (
    <div className="sa-att-corpo">
      <div className="sa-griglia">
        <Campo etichetta={`Passo ${i + 1}: nome`} largo>{id => <input id={id} value={a.nome} disabled={bloccato} onChange={e => onCambia({ nome: e.target.value })} placeholder="Per esempio: Verifica dei documenti ricevuti" />}</Campo>
        <Campo etichetta="Chi lo svolge" aiuto="Ruolo, non il nome: diventa la corsia del flowchart.">{id => <input id={id} value={a.chi} disabled={bloccato} onChange={e => onCambia({ chi: e.target.value })} />}</Campo>
        <Campo etichetta="Sistemi e strumenti" aiuto="Per esempio Excel, Geco, ADP, email, portali.">{id => <input id={id} value={a.sistemi} disabled={bloccato} onChange={e => onCambia({ sistemi: e.target.value })} />}</Campo>
        <Campo etichetta="Minuti ogni volta" aiuto="Tempo di lavoro effettivo per una pratica, senza le attese.">{id => <input id={id} type="number" min="0" inputMode="decimal" value={a.minuti ?? ''} disabled={bloccato} onChange={e => onCambia({ minuti: num(e.target.value) })} />}</Campo>
        <Campo etichetta="Quante volte" aiuto="Numero di pratiche nel periodo scelto a destra.">{id => <input id={id} type="number" min="0" inputMode="decimal" value={a.volume ?? ''} disabled={bloccato} onChange={e => onCambia({ volume: num(e.target.value) })} />}</Campo>
        <Campo etichetta="Periodo">{id => <select id={id} value={a.frequenza} disabled={bloccato} onChange={e => onCambia({ frequenza: e.target.value as Attivita['frequenza'] })}><option value="">Scegli</option>{FREQUENZE.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>}</Campo>
        <Campo etichetta="Come si svolge oggi">{id => <select id={id} value={a.automazione} disabled={bloccato} onChange={e => onCambia({ automazione: e.target.value as Attivita['automazione'] })}><option value="">Scegli</option><option value="manuale">a mano</option><option value="parziale">in parte automatica</option><option value="automatica">automatica</option></select>}</Campo>
        <Campo etichetta="Quanto è critica" aiuto="Impatto di un errore o di un ritardo.">{id => <select id={id} value={a.criticita} disabled={bloccato} onChange={e => onCambia({ criticita: e.target.value as Attivita['criticita'] })}><option value="">Scegli</option><option value="bassa">bassa</option><option value="media">media</option><option value="alta">alta</option></select>}</Campo>
        <Campo etichetta="Pratiche da rifare, in %" aiuto="Quante su cento tornano indietro per errori o dati mancanti.">{id => <input id={id} type="number" min="0" max="100" value={a.rilavorazioni ?? ''} disabled={bloccato} onChange={e => onCambia({ rilavorazioni: num(e.target.value) })} />}</Campo>
        <Campo etichetta="Problemi" largo aiuto="Che cosa fa perdere tempo o causa errori.">{id => <textarea id={id} rows={2} value={a.problemi} disabled={bloccato} onChange={e => onCambia({ problemi: e.target.value })} />}</Campo>
        <Campo etichetta="Idee per migliorare" largo>{id => <textarea id={id} rows={2} value={a.idee} disabled={bloccato} onChange={e => onCambia({ idee: e.target.value })} />}</Campo>
      </div>
      <p className="sa-calcolo">
        {o != null ? `${fmt(occ ?? 0)} volte l’anno × ${fmt(a.minuti ?? 0)} minuti = ${fmt(o)} ore l’anno.` : 'Inserisci minuti, quante volte e periodo per calcolare le ore l’anno.'}
        {m && ` Diario: ${fmt(m.minutiMedi, 1)} minuti a pratica su ${fmt(m.pratiche)} pratiche registrate.`}
      </p>
      {!bloccato && (
        <div className="sa-card-capo"><span />
          <div className="hub-tools">
            {i > 0 && <button type="button" className="hub-row-btn ghost" onClick={() => onSposta(-1)}>Sposta prima</button>}
            {i < n - 1 && <button type="button" className="hub-row-btn ghost" onClick={() => onSposta(1)}>Sposta dopo</button>}
            <button type="button" className="hub-row-btn ghost" onClick={onDopo}>Aggiungi un passo dopo</button>
            <button type="button" className="hub-row-btn ghost" onClick={onElimina}>Elimina</button>
            <button type="button" className="hub-row-btn" onClick={onChiudi}>Chiudi</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Dialogo({ dati, p, sporco, onCambio }: { dati: Dati; p: P; sporco: boolean; onCambio: (p: P) => void }) {
  const cons = dati.utente.ruolo !== 'compilatore';
  const [testo, setTesto] = useState(''), [errore, setErrore] = useState(''), [occupato, setOccupato] = useState(false);
  const manda = async (stato?: string) => {
    setOccupato(true); setErrore('');
    try { onCambio(await commenta(p.id, testo, stato)); setTesto(''); }
    catch (e) { setErrore(messaggio(e)); }
    setOccupato(false);
  };
  return (
    <Riquadro titolo={cons ? 'Dialogo con il compilatore' : 'Domande e risposte con i consulenti'}>
      <ul className="sa-commenti">
        {p.commenti.map((c, i) => <li key={i} className={c.evento ? 'evento' : ''}><span>{c.nome}, {data(c.data)}</span>{c.testo}</li>)}
        {!p.commenti.length && <li className="evento">Nessun messaggio.</li>}
      </ul>
      <textarea className="sa-largo" rows={3} value={testo} onChange={e => setTesto(e.target.value)} placeholder={cons ? 'Domanda o nota per chi ha compilato' : 'Scrivi ai consulenti AIR'} />
      <Errore>{errore}</Errore>
      <div className="sa-card-capo"><span />
        <div className="hub-tools">
          <button type="button" className="hub-row-btn ghost" disabled={occupato || !testo.trim()} onClick={() => manda()}>Invia il messaggio</button>
          {cons && <>
            <button type="button" className="hub-row-btn" disabled={occupato || sporco || !testo.trim()} onClick={() => manda('da chiarire')}>Chiedi un chiarimento</button>
            {p.stato !== 'validato' ? <button type="button" className="hub-row-btn" disabled={occupato || sporco || !p.attivita.length} onClick={() => manda('validato')}>Valida il processo</button>
              : <button type="button" className="hub-row-btn" disabled={occupato} onClick={() => manda('in compilazione')}>Riapri</button>}
          </>}
        </div>
      </div>
    </Riquadro>
  );
}
