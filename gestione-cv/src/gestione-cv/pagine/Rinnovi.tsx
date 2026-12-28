/* Rinnovo delle certificazioni: la richiesta della persona e la coda di lavorazione di HR. */
import { useState } from 'react';
import { avviaConEnte, chiediRinnovo, chiudiSenzaRinnovo, prendiInCarico, rimettiInCoda, rinnoviVisibili, segnaRinnovata, useArchivio } from '../archivio';
import { trovaPersona } from '../gerarchia';
import { bozzaEnte, collegamentoEnte, statoScadenza } from '../scadenze';
import { giorno, mostraData } from '../testo';
import type { Certificazione, Rinnovo } from '../tipi';
import { Errore, Finestra, Riga, RiquadroTabella, Testata, Vuoto, messaggio, useAvviso } from '../ui';

const SCHEDE: [string, Rinnovo['stato'][]][] = [['In coda', ['coda']], ['In carico', ['carico']], ['Avviati con l’ente', ['ente']], ['Conclusi', ['rinnovata', 'chiusa']]];
const VUOTE = ['Nessuna richiesta in coda. Quando una persona chiede un rinnovo, la trovi qui.', 'Nessuna richiesta in carico. Prendine una dalla coda.', 'Nessun rinnovo avviato con un ente.', 'Non ci sono ancora rinnovi conclusi.'];

export function RinnoviPage({ chi }: { chi: string }) {
  const { persone } = useArchivio(), avvisa = useAvviso();
  const [scheda, setScheda] = useState(0), [aperta, setAperta] = useState<{ r: Rinnovo; azione: 'avvia' | 'chiudi' } | null>(null);
  const tutti = rinnoviVisibili(chi), righe = tutti.filter(r => SCHEDE[scheda][1].includes(r.stato));
  const nome = (email?: string) => trovaPersona(persone, email ?? '')?.nome ?? email ?? '';
  const fai = (azione: () => void, testo: string, poi?: number) => { try { azione(); avvisa(testo); if (poi !== undefined) setScheda(poi); } catch (e) { avvisa(messaggio(e)); } };
  const quale = (r: Rinnovo) => <span className="hub-sr"> {r.voce}, {nome(r.da)}</span>;
  return <>
    <Testata sopra="Gestione HR" prima="Rinnovi da" parola="gestire" />
    <p className="hub-hint">Richieste di rinnovo delle certificazioni, in ordine di arrivo. Prendine in carico una, avvia il rinnovo con l’ente e segna l’esito.</p>
    <div className="cv-schede" role="group" aria-label="Stato dei rinnovi">{SCHEDE.map(([t, s], i) => <button key={t} type="button" aria-pressed={i === scheda} onClick={() => setScheda(i)}>{t} ({tutti.filter(r => s.includes(r.stato)).length})</button>)}</div>
    <RiquadroTabella>{righe.length ? <table className="hub-table">
      <thead><tr><th>Certificazione</th><th>Persona</th><th>Scadenza</th><th>{scheda === 3 ? 'Esito' : scheda ? 'In carico a' : 'Inviata'}</th>{scheda < 3 && <th><span className="hub-sr">Azioni</span></th>}</tr></thead>
      <tbody>{righe.map(r => {
        const stato = statoScadenza({ scadenza: r.scadenza }), mia = r.gestita === chi;
        return <tr key={r.id}>
          <td><div className="cv-voce">{r.voce}</div><div className="cv-dettaglio">{r.ente}{r.riferimento && ` · pratica ${r.riferimento}`}</div></td>
          <td>{nome(r.da)}{r.messaggio && <div className="cv-dettaglio">{r.messaggio}</div>}</td>
          <td>{mostraData(r.scadenza)}{scheda < 3 && stato === 'scaduta' && <div className="cv-dettaglio">Scaduta</div>}</td>
          <td>{scheda === 3 ? <>{r.stato === 'rinnovata' ? 'Rinnovata' : `Non rinnovata: ${r.nota}`}<div className="cv-dettaglio">{giorno(r.conclusa)}</div></> : scheda ? <>{mia ? 'Te' : nome(r.gestita)}{r.avviata && <div className="cv-dettaglio">Avviato il {giorno(r.avviata)}</div>}</> : giorno(r.creata)}</td>
          {scheda < 3 && <td className="act">
            {r.stato === 'coda' && <button type="button" className="hub-row-btn" onClick={() => fai(() => prendiInCarico(chi, r.id), 'Richiesta in carico a te.', 1)}>Prendi in carico{quale(r)}</button>}
            {r.stato === 'carico' && <button type="button" className="hub-row-btn ghost" onClick={() => fai(() => rimettiInCoda(chi, r.id), 'Richiesta rimessa in coda.')}>Rimetti in coda{quale(r)}</button>}
            {mia && <button type="button" className="hub-row-btn ghost" onClick={() => setAperta({ r, azione: 'chiudi' })}>Non rinnovare{quale(r)}</button>}
            {mia && r.stato === 'carico' && <button type="button" className="hub-row-btn" onClick={() => setAperta({ r, azione: 'avvia' })}>Avvia con l’ente{quale(r)}</button>}
            {mia && r.stato === 'ente' && <button type="button" className="hub-row-btn" onClick={() => fai(() => segnaRinnovata(chi, r.id), `${nome(r.da)} vedrà che può aggiornare la scadenza.`, 3)}>Segna come rinnovata{quale(r)}</button>}
          </td>}</tr>;
      })}</tbody></table> : <Vuoto>{VUOTE[scheda]}</Vuoto>}</RiquadroTabella>
    {aperta?.azione === 'avvia' && <AvviaEnte r={aperta.r} persona={nome(aperta.r.da)} chi={chi} onChiudi={() => setAperta(null)} onFatto={() => { setAperta(null); setScheda(2); avvisa('Rinnovo segnato come avviato con l’ente.'); }} />}
    {aperta?.azione === 'chiudi' && <NonRinnovare r={aperta.r} persona={nome(aperta.r.da)} chi={chi} onChiudi={() => setAperta(null)} onFatto={() => { setAperta(null); setScheda(3); avvisa(`Richiesta conclusa: ${nome(aperta.r.da)} vedrà il motivo.`); }} />}
  </>;
}

function AvviaEnte({ r, persona, chi, onFatto, onChiudi }: { r: Rinnovo; persona: string; chi: string; onFatto: () => void; onChiudi: () => void }) {
  const avvisa = useAvviso(), { profili } = useArchivio();
  const [iniziale] = useState(() => ({ a: '', riferimento: '', ...bozzaEnte(r, persona, profili.find(p => p.email === r.da)?.certificazioni.find(c => c.id === r.cert)?.conseguita ?? '') }));
  const [b, setB] = useState(iniziale), [errore, setErrore] = useState('');
  const copia = () => { navigator.clipboard?.writeText(`${b.oggetto}\n\n${b.testo}`).then(() => avvisa('Testo copiato.'), () => avvisa('Il browser non permette la copia: seleziona il testo a mano.')); };
  const conferma = () => { try { avviaConEnte(chi, r.id, b.riferimento); onFatto(); } catch (e) { setErrore(messaggio(e)); } };
  return (
    <Finestra titolo="Avvia il rinnovo con l’ente" modificata={b !== iniziale} onChiudi={onChiudi} piede={chiudi => <>
      <button type="button" className="hub-chip" onClick={chiudi}>Annulla</button>
      <button type="button" className="hub-chip" onClick={copia}>Copia il testo</button>
      <a className="hub-chip cv-chip-link" href={collegamentoEnte(b.a, b.oggetto, b.testo)}>Apri nella posta</a>
      <button type="button" className="hub-btn primary" onClick={conferma}>Segna come avviato</button>
    </>}>
      <div className="cv-modulo">
        <p className="hub-hint larga">{r.ente ? `Ente: ${r.ente}. ` : ''}L’applicazione non invia nulla. Spedisci la mail o usa il portale dell’ente, poi torna qui e segna il rinnovo come avviato.</p>
        <Riga etichetta="Indirizzo dell’ente" larga suggerimento="Facoltativo: puoi scriverlo anche nel programma di posta.">{id => <input id={id} type="email" value={b.a} onChange={e => setB({ ...b, a: e.target.value })} />}</Riga>
        <Riga etichetta="Oggetto" larga>{id => <input id={id} value={b.oggetto} onChange={e => setB({ ...b, oggetto: e.target.value })} />}</Riga>
        <Riga etichetta="Testo" larga>{id => <textarea id={id} rows={11} value={b.testo} onChange={e => setB({ ...b, testo: e.target.value })} />}</Riga>
        <Riga etichetta="Numero di pratica" larga suggerimento="Facoltativo: il riferimento dato dall’ente.">{id => <input id={id} value={b.riferimento} onChange={e => setB({ ...b, riferimento: e.target.value })} />}</Riga>
        {errore && <Errore>{errore}</Errore>}
      </div>
    </Finestra>
  );
}

function NonRinnovare({ r, persona, chi, onFatto, onChiudi }: { r: Rinnovo; persona: string; chi: string; onFatto: () => void; onChiudi: () => void }) {
  const [nota, setNota] = useState(''), [errore, setErrore] = useState('');
  const conferma = () => { try { chiudiSenzaRinnovo(chi, r.id, nota); onFatto(); } catch (e) { setErrore(messaggio(e)); } };
  return (
    <Finestra titolo="Chiudere senza rinnovo?" modificata={!!nota} onChiudi={onChiudi} piede={chiudi => <><button type="button" className="hub-chip" onClick={chiudi}>Annulla</button><button type="button" className="hub-btn primary" onClick={conferma}>Chiudi senza rinnovo</button></>}>
      <form className="cv-modulo" onSubmit={e => { e.preventDefault(); conferma(); }}>
        <Riga etichetta="Motivo" obbligatorio larga suggerimento={`${r.voce}: ${persona} leggerà questo testo.`}>{id => <textarea id={id} rows={3} value={nota} onChange={e => { setNota(e.target.value); setErrore(''); }} />}</Riga>
        {errore && <Errore>{errore}</Errore>}
      </form>
    </Finestra>
  );
}

/** Aperta dalla persona, dalla propria certificazione. */
export function ChiediRinnovo({ c, chi, onFatto, onChiudi }: { c: Certificazione; chi: string; onFatto: () => void; onChiudi: () => void }) {
  const [testo, setTesto] = useState(''), [errore, setErrore] = useState('');
  const invia = () => { try { chiediRinnovo(chi, c.id, testo); onFatto(); } catch (e) { setErrore(messaggio(e)); } };
  return (
    <Finestra titolo="Chiedi a HR il rinnovo" modificata={!!testo} onChiudi={onChiudi} piede={chiudi => <><button type="button" className="hub-chip" onClick={chiudi}>Annulla</button><button type="button" className="hub-btn primary" onClick={invia}>Invia a HR</button></>}>
      <form className="cv-modulo" onSubmit={e => { e.preventDefault(); invia(); }}>
        <div className="larga"><div className="cv-voce">{c.voce}</div><div className="cv-dettaglio">{[c.ente, `${statoScadenza(c) === 'scaduta' ? 'scaduta' : 'scade'} ${mostraData(c.scadenza)}`].filter(Boolean).join(' · ')}</div></div>
        <Riga etichetta="Messaggio per HR" larga suggerimento="Facoltativo: per esempio, se serve per un progetto o una gara.">{id => <textarea id={id} rows={3} value={testo} onChange={e => setTesto(e.target.value)} />}</Riga>
        {/* Da attivare quando ci sarà un archivio per i file: per ora il pulsante è solo previsto. */}
        <div className="cv-allega larga"><button type="button" className="hub-chip" disabled aria-describedby="cv-allega-nota">Allega certificazione</button><span id="cv-allega-nota" className="cv-aiuto">Non ancora disponibile.</span></div>
        <p className="hub-hint larga">La richiesta entra nella coda di HR, che avvia il rinnovo con l’ente. Seguirai lo stato da questa pagina.</p>
        {errore && <Errore>{errore}</Errore>}
      </form>
    </Finestra>
  );
}
