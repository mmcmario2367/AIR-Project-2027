/* Scheda di un processo: attività con tempi, volumi e frequenze, aiuto di Claude, dialogo con i consulenti. */
import { useState } from 'react';
import { FREQUENZE, fmt, fte, mancanti, misura, occorrenzeAnno, oreAnnue, oreProcesso } from './calcoli';
import { commenta, eliminaProcesso, proponiAttivita, salvaProcesso, type PropostaAttivita } from './api';
import type { Attivita, Dati, Processo as P } from './tipi';
import { Badge, Campo, Errore, Nota, Pagina, Riquadro, Testata, data, messaggio } from './ui';

const vuota = (): Attivita => ({ id: 'a-' + Math.random().toString(16).slice(2, 12), nome: '', descrizione: '', chi: '', minuti: null, volume: null, frequenza: '', sistemi: '', automazione: '', criticita: '', rilavorazioni: null, problemi: '', idee: '' });
const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));

export function Processo({ dati, processo, onIndietro, onCambio, onTolto }: { dati: Dati; processo: P; onIndietro: () => void; onCambio: (p: P) => void; onTolto: (id: string) => void }) {
  const io = dati.utente, cons = io.ruolo !== 'compilatore';
  const [p, setP] = useState(processo), [sporco, setSporco] = useState(false), [errore, setErrore] = useState(''), [esito, setEsito] = useState(''), [occupato, setOccupato] = useState(false);
  const [aperta, setAperta] = useState<string | null>(processo.attivita.length ? null : 'nuova');
  const bloccato = !cons && p.stato === 'validato';
  const cambia = (x: Partial<P>) => { setP({ ...p, ...x }); setSporco(true); setEsito(''); };
  const cambiaAtt = (id: string, x: Partial<Attivita>) => cambia({ attivita: p.attivita.map(a => (a.id === id ? { ...a, ...x } : a)) });
  const sposta = (i: number, d: number) => { const l = [...p.attivita]; [l[i], l[i + d]] = [l[i + d], l[i]]; cambia({ attivita: l }); };
  const aggiungi = () => { const a = vuota(); cambia({ attivita: [...p.attivita, a] }); setAperta(a.id); };

  const fai = async (azione: () => Promise<P | void>, testo: string) => {
    setOccupato(true); setErrore(''); setEsito('');
    try { const nuovo = await azione(); if (nuovo) { setP(nuovo); onCambio(nuovo); setSporco(false); } setEsito(testo); }
    catch (e) { setErrore(messaggio(e)); }
    setOccupato(false);
  };
  const salva = (invia = false) => fai(() => salvaProcesso({ ...p, invia }), invia ? 'Processo inviato ai consulenti AIR. Riceverai qui eventuali domande.' : 'Bozza salvata.');
  const indietro = () => { if (!sporco || confirm('Ci sono modifiche non salvate. Uscire comunque?')) onIndietro(); };
  const ore = oreProcesso(p);
  const incomplete = p.attivita.filter(a => mancanti(a).length).length;

  return (
    <Pagina>
      <button type="button" className="hub-link" onClick={indietro}>Torna all’elenco</button>
      <Testata sopra={dati.aree.find(a => a.id === p.area)?.nome ?? 'Processo'} titolo={p.nome || 'Nuovo processo'}>
        <Badge stato={p.stato} />
      </Testata>
      {p.stato === 'da chiarire' && !cons && <div className="sa-avviso">I consulenti ti hanno chiesto un chiarimento: lo trovi in fondo alla pagina. Rispondi lì e, se serve, correggi le attività.</div>}
      {bloccato && <div className="sa-avviso">Il processo è validato. Per modificarlo scrivi ai consulenti in fondo alla pagina.</div>}

      <Riquadro titolo="Il processo">
        <div className="sa-griglia">
          <Campo etichetta="Nome">{id => <input id={id} value={p.nome} disabled={bloccato} onChange={e => cambia({ nome: e.target.value })} />}</Campo>
          <Campo etichetta="Chi ne è il riferimento" aiuto="Ruolo o nome della persona che lo conosce meglio.">{id => <input id={id} value={p.referente} disabled={bloccato} onChange={e => cambia({ referente: e.target.value })} />}</Campo>
          <Campo etichetta="A che cosa serve e quando parte" largo aiuto="Da che cosa inizia, con che cosa finisce, chi ne riceve il risultato.">{id => <textarea id={id} rows={3} value={p.descrizione} disabled={bloccato} onChange={e => cambia({ descrizione: e.target.value })} />}</Campo>
        </div>
      </Riquadro>

      <div className="sa-sommario">
        <div><strong>{p.attivita.length}</strong><span>attività</span></div>
        <div><strong>{fmt(ore)}</strong><span>ore l’anno</span></div>
        <div><strong>{fte(ore)}</strong><span>FTE (1.650 ore)</span></div>
        <div><strong>{incomplete}</strong><span>attività incomplete</span></div>
      </div>

      {dati.ai.ai && !bloccato && <AiutoClaude processo={p.nome} onAggiungi={nuove => { cambia({ attivita: [...p.attivita, ...nuove] }); setAperta(null); }} />}

      <Riquadro titolo="Attività" azioni={!bloccato && <button type="button" className="hub-row-btn" onClick={aggiungi}>Aggiungi un’attività</button>}>
        {!p.attivita.length && <Nota>Elenca i passi del processo nell’ordine in cui li svolgi. Per ciascuno indica quanto tempo richiede ogni volta e quante volte capita. Va bene una stima: il diario delle pratiche servirà a verificarla.</Nota>}
        <ol className="sa-attivita">
          {p.attivita.map((a, i) => {
            const o = oreAnnue(a), m = misura(a, dati.diario), manca = mancanti(a), occ = occorrenzeAnno(a);
            const su = aperta === a.id;
            return (
              <li key={a.id} className={su ? 'aperta' : ''}>
                <button type="button" className="sa-att-capo" aria-expanded={su} onClick={() => setAperta(su ? null : a.id)}>
                  <span className="sa-att-n">{i + 1}</span>
                  <span className="sa-att-nome">{a.nome || 'Attività senza nome'}</span>
                  <span className="sa-att-dati">{o != null ? `${fmt(o)} ore l’anno` : manca.length ? `manca: ${manca.join(', ')}` : ''}</span>
                </button>
                {su && (
                  <div className="sa-att-corpo">
                    <div className="sa-griglia">
                      <Campo etichetta="Nome dell’attività" largo>{id => <input id={id} value={a.nome} disabled={bloccato} onChange={e => cambiaAtt(a.id, { nome: e.target.value })} placeholder="Per esempio: Verifica dei documenti ricevuti" />}</Campo>
                      <Campo etichetta="Che cosa fai" largo>{id => <textarea id={id} rows={2} value={a.descrizione} disabled={bloccato} onChange={e => cambiaAtt(a.id, { descrizione: e.target.value })} />}</Campo>
                      <Campo etichetta="Chi la svolge" aiuto="Ruolo, non il nome.">{id => <input id={id} value={a.chi} disabled={bloccato} onChange={e => cambiaAtt(a.id, { chi: e.target.value })} />}</Campo>
                      <Campo etichetta="Sistemi e strumenti" aiuto="Per esempio Excel, Geco, ADP, email, portali.">{id => <input id={id} value={a.sistemi} disabled={bloccato} onChange={e => cambiaAtt(a.id, { sistemi: e.target.value })} />}</Campo>
                      <Campo etichetta="Minuti ogni volta" aiuto="Tempo di lavoro effettivo per una pratica, senza le attese.">{id => <input id={id} type="number" min="0" inputMode="decimal" value={a.minuti ?? ''} disabled={bloccato} onChange={e => cambiaAtt(a.id, { minuti: num(e.target.value) })} />}</Campo>
                      <Campo etichetta="Quante volte" aiuto="Numero di pratiche nel periodo scelto a destra.">{id => <input id={id} type="number" min="0" inputMode="decimal" value={a.volume ?? ''} disabled={bloccato} onChange={e => cambiaAtt(a.id, { volume: num(e.target.value) })} />}</Campo>
                      <Campo etichetta="Periodo">{id => <select id={id} value={a.frequenza} disabled={bloccato} onChange={e => cambiaAtt(a.id, { frequenza: e.target.value as Attivita['frequenza'] })}><option value="">Scegli</option>{FREQUENZE.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>}</Campo>
                      <Campo etichetta="Come si svolge oggi">{id => <select id={id} value={a.automazione} disabled={bloccato} onChange={e => cambiaAtt(a.id, { automazione: e.target.value as Attivita['automazione'] })}><option value="">Scegli</option><option value="manuale">a mano</option><option value="parziale">in parte automatica</option><option value="automatica">automatica</option></select>}</Campo>
                      <Campo etichetta="Quanto è critica" aiuto="Impatto di un errore o di un ritardo.">{id => <select id={id} value={a.criticita} disabled={bloccato} onChange={e => cambiaAtt(a.id, { criticita: e.target.value as Attivita['criticita'] })}><option value="">Scegli</option><option value="bassa">bassa</option><option value="media">media</option><option value="alta">alta</option></select>}</Campo>
                      <Campo etichetta="Pratiche da rifare, in %" aiuto="Quante su cento tornano indietro per errori o dati mancanti.">{id => <input id={id} type="number" min="0" max="100" value={a.rilavorazioni ?? ''} disabled={bloccato} onChange={e => cambiaAtt(a.id, { rilavorazioni: num(e.target.value) })} />}</Campo>
                      <Campo etichetta="Problemi" largo aiuto="Che cosa fa perdere tempo o causa errori.">{id => <textarea id={id} rows={2} value={a.problemi} disabled={bloccato} onChange={e => cambiaAtt(a.id, { problemi: e.target.value })} />}</Campo>
                      <Campo etichetta="Idee per migliorare" largo>{id => <textarea id={id} rows={2} value={a.idee} disabled={bloccato} onChange={e => cambiaAtt(a.id, { idee: e.target.value })} />}</Campo>
                    </div>
                    <p className="sa-calcolo">
                      {o != null ? `${fmt(occ ?? 0)} volte l’anno × ${fmt(a.minuti ?? 0)} minuti = ${fmt(o)} ore l’anno.` : 'Inserisci minuti, quante volte e periodo per calcolare le ore l’anno.'}
                      {m && ` Diario: ${fmt(m.minutiMedi, 1)} minuti a pratica su ${fmt(m.pratiche)} pratiche registrate.`}
                    </p>
                    {!bloccato && (
                      <div className="sa-card-capo"><span />
                        <div className="hub-tools">
                          {i > 0 && <button type="button" className="hub-row-btn ghost" onClick={() => sposta(i, -1)}>Sposta su</button>}
                          {i < p.attivita.length - 1 && <button type="button" className="hub-row-btn ghost" onClick={() => sposta(i, 1)}>Sposta giù</button>}
                          <button type="button" className="hub-row-btn ghost" onClick={() => { if (confirm('Eliminare questa attività?')) cambia({ attivita: p.attivita.filter(x => x.id !== a.id) }); }}>Elimina</button>
                          <button type="button" className="hub-row-btn" onClick={() => setAperta(null)}>Chiudi</button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </Riquadro>

      <Errore>{errore}</Errore>
      {esito && <p className="hub-hint" role="status">{esito}</p>}
      {!bloccato && (
        <div className="sa-azioni">
          {(cons || p.creatoDa === io.id) && (p.stato === 'da compilare' || p.stato === 'in compilazione' || cons) && (
            <button type="button" className="hub-row-btn ghost" disabled={occupato} onClick={() => { if (confirm('Eliminare il processo e il suo diario?')) void fai(async () => { await eliminaProcesso(p.id); onTolto(p.id); }, ''); }}>Elimina il processo</button>
          )}
          <button type="button" className="hub-btn" disabled={occupato || !sporco} onClick={() => salva()}>Salva la bozza</button>
          {!cons && <button type="button" className="hub-btn primary" disabled={occupato || !p.attivita.length} onClick={() => { if (!incomplete || confirm(`${incomplete} attività hanno campi vuoti. Inviare comunque?`)) void salva(true); }}>Invia ai consulenti</button>}
          {cons && sporco && <span className="hub-count">Stai modificando come consulente: salva prima di cambiare lo stato.</span>}
        </div>
      )}

      <Dialogo dati={dati} p={p} sporco={sporco} onCambio={x => { setP(x); onCambio(x); }} />
    </Pagina>
  );
}

function AiutoClaude({ processo, onAggiungi }: { processo: string; onAggiungi: (a: Attivita[]) => void }) {
  const [aperto, setAperto] = useState(false), [testo, setTesto] = useState(''), [proposta, setProposta] = useState<PropostaAttivita | null>(null);
  const [scelte, setScelte] = useState<boolean[]>([]), [occupato, setOccupato] = useState(false), [errore, setErrore] = useState('');
  if (!aperto) return <button type="button" className="sa-claude-apri" onClick={() => setAperto(true)}>Preferisci raccontarlo a parole? Descrivi il processo e Claude propone l’elenco delle attività</button>;
  const chiedi = async () => {
    setOccupato(true); setErrore('');
    try { const r = await proponiAttivita(processo, testo); setProposta(r); setScelte(r.attivita.map(() => true)); }
    catch (e) { setErrore(messaggio(e)); }
    setOccupato(false);
  };
  return (
    <Riquadro titolo="Descrivi il processo a parole" azioni={<button type="button" className="hub-row-btn ghost" onClick={() => setAperto(false)}>Chiudi</button>}>
      <Nota>Racconta come lavori, dall’inizio alla fine, come lo spiegheresti a un collega nuovo. Claude propone le attività; tempi e volumi li inserisci tu, perché solo tu li conosci.</Nota>
      <textarea className="sa-largo" rows={6} value={testo} onChange={e => setTesto(e.target.value)} placeholder="Per esempio: quando arriva una richiesta via email la registro su Excel, controllo che ci siano tutti i documenti…" />
      <Errore>{errore}</Errore>
      <div className="sa-card-capo"><span /><button type="button" className="hub-row-btn" disabled={occupato || testo.trim().length < 40} onClick={chiedi}>{occupato ? 'Claude sta leggendo…' : 'Proponi le attività'}</button></div>
      {proposta && (
        <>
          <ul className="sa-proposta">
            {proposta.attivita.map((a, i) => (
              <li key={i}><label><input type="checkbox" checked={scelte[i]} onChange={e => setScelte(scelte.map((s, j) => (j === i ? e.target.checked : s)))} /> <strong>{a.nome}</strong>{a.descrizione && ` ${a.descrizione}`}</label></li>
            ))}
          </ul>
          {proposta.note && <Nota>{proposta.note}</Nota>}
          <div className="sa-card-capo"><span />
            <button type="button" className="hub-row-btn" disabled={!scelte.some(Boolean)} onClick={() => {
              onAggiungi(proposta.attivita.filter((_, i) => scelte[i]).map(a => ({ ...vuota(), nome: a.nome, descrizione: a.descrizione, chi: a.chi, sistemi: a.sistemi, frequenza: a.frequenza as Attivita['frequenza'], automazione: a.automazione as Attivita['automazione'] })));
              setProposta(null); setTesto(''); setAperto(false);
            }}>Aggiungi le attività scelte</button>
          </div>
        </>
      )}
    </Riquadro>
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
