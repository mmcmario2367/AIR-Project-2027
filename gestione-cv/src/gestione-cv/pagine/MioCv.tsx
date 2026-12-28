/* Il proprio profilo e le sue sezioni: le uniche pagine da cui si modificano i dati. */
import { useState } from 'react';
import { convalidaDi, leggiProfilo, modificaProfilo, richiediConvalida, richiesteVisibili, rinnovoDi, salvaVoce, sezioniComplete, togliVoce, useArchivio } from '../archivio';
import { ETICHETTA_LISTA, SEZIONE, dettaglio, nuovaVoce, stessaVoce } from '../campi';
import { FormProposta, FormVoce } from '../FormVoce';
import { trovaPersona } from '../gerarchia';
import { perData } from '../modelli/contenuto';
import { conta, giorno } from '../testo';
import { SEZIONI, type Certificazione, type Richiesta, type Rinnovo, type Sezione, type Voce, type VoceDi } from '../tipi';
import { Tendina } from '../Tendina';
import { Finestra, Riga, RiquadroTabella, Testata, Vuoto, useAvviso } from '../ui';
import { statoScadenza } from '../scadenze';
import type { CvView } from '../viste';
import { ChiediRinnovo } from './Rinnovi';

const VISTA: Record<Sezione, CvView> = { tecniche: 'competenze', soft: 'competenze', lingue: 'lingue', certificazioni: 'certificazioni', esperienze: 'esperienze', istruzione: 'istruzione' };

export function ProfiloPage({ chi, onView }: { chi: string; onView: (v: CvView) => void }) {
  const stato = useArchivio(), avvisa = useAvviso();
  const p = leggiProfilo(chi, chi), complete = sezioniComplete(p);
  const responsabile = trovaPersona(stato.persone, trovaPersona(stato.persone, chi)?.responsabile ?? '')?.nome;
  const scadono = p.certificazioni.filter(c => statoScadenza(c)).length;
  const [form, setForm] = useState(false);
  return <>
    <Testata sopra={p.nome} prima="Il mio" parola="profilo">
      <button type="button" className="hub-chip" onClick={() => onView('carica')}>Aggiorna da un CV</button>
      <button type="button" className="hub-btn primary" onClick={() => onView('estrazione')}>Estrai il mio CV</button>
    </Testata>
    <section className="cv-card">
      <div className="cv-card-capo"><h2>{p.ruolo || 'Ruolo da indicare'}</h2><button type="button" className="hub-row-btn" onClick={() => setForm(true)}>Aggiorna ruolo e sintesi</button></div>
      <p className="cv-testo">{p.sintesi || 'Aggiungi due o tre righe su di te: apriranno il tuo CV.'}</p>
      <p className="hub-hint">{p.email}{responsabile && ` · Responsabile: ${responsabile}`}</p>
    </section>
    <section>
      <div className="cv-avanzamento"><progress max={SEZIONI.length} value={complete} aria-label="Sezioni completate" /><span className="hub-hint">{complete} di {SEZIONI.length} sezioni completate</span></div>
      <RiquadroTabella>
        <table className="hub-table">
          <thead><tr><th>Sezione</th><th>Voci</th><th>Ultimo aggiornamento</th><th><span className="hub-sr">Azioni</span></th></tr></thead>
          <tbody>{SEZIONI.map(s => (
            <tr key={s}><td className="client">{SEZIONE[s].titolo}{!p[s].length && <span className="hub-tag">Da compilare</span>}{s === 'certificazioni' && scadono > 0 && <span className="hub-tag">{conta(scadono, 'scaduta o in scadenza', 'scadute o in scadenza')}</span>}</td><td className="cv-num">{p[s].length}</td><td>{giorno(p.aggiornato[s])}</td>
              <td className="act"><button type="button" className="hub-row-btn" onClick={() => onView(VISTA[s])}>{p[s].length ? 'Aggiorna' : 'Compila'}<span className="hub-sr"> {SEZIONE[s].titolo}</span></button></td></tr>
          ))}</tbody>
        </table>
      </RiquadroTabella>
    </section>
    <MieRichieste richieste={richiesteVisibili(chi).filter(r => r.da === chi)} />
    {form && <FormDati ruolo={p.ruolo} sintesi={p.sintesi} onChiudi={() => setForm(false)} onSalva={d => { modificaProfilo(chi, chi, ['dati'], () => d); setForm(false); avvisa('Profilo salvato.'); }} />}
  </>;
}

function FormDati({ ruolo, sintesi, onSalva, onChiudi }: { ruolo: string; sintesi: string; onSalva: (d: { ruolo: string; sintesi: string }) => void; onChiudi: () => void }) {
  const { liste } = useArchivio(), [d, setD] = useState({ ruolo, sintesi }), [errore, setErrore] = useState('');
  const salva = () => {
    const r = liste.ruoli.find(x => x.nome.toLowerCase() === d.ruolo.trim().toLowerCase());
    if (d.ruolo.trim() && !r) return setErrore('Scegli un ruolo dall’elenco.');
    onSalva({ ruolo: r?.nome ?? '', sintesi: d.sintesi.trim() });
  };
  return (
    <Finestra titolo="Ruolo e sintesi" modificata={d.ruolo !== ruolo || d.sintesi !== sintesi} onChiudi={onChiudi} piede={chiudi => <><button type="button" className="hub-chip" onClick={chiudi}>Annulla</button><button type="button" className="hub-btn primary" onClick={salva}>Salva</button></>}>
      <form className="cv-modulo" onSubmit={e => { e.preventDefault(); salva(); }}>
        <Riga etichetta="Ruolo attuale" larga errore={errore}>{(id, aria) => <Tendina id={id} {...aria} valore={d.ruolo} voci={liste.ruoli.map(r => r.nome)} facoltativo vuoto="Non indicato" onScegli={r => { setD({ ...d, ruolo: r }); setErrore(''); }} />}</Riga>
        <Riga etichetta="Sintesi" larga>{id => <textarea id={id} rows={6} value={d.sintesi} onChange={e => setD({ ...d, sintesi: e.target.value })} />}</Riga>
      </form>
    </Finestra>
  );
}

const STATO: Record<Richiesta['stato'], string> = { attesa: 'In attesa di HR', approvata: 'Approvata', respinta: 'Non approvata' };
function MieRichieste({ richieste }: { richieste: Richiesta[] }) {
  if (!richieste.length) return null;
  return (
    <section>
      <h2 className="cv-titolo">Voci che ho proposto</h2>
      <RiquadroTabella><table className="hub-table">
        <thead><tr><th>Voce</th><th>Lista</th><th>Stato</th><th>Inviata</th></tr></thead>
        <tbody>{richieste.map(r => (
          <tr key={r.id}><td className="client">{r.nome}</td><td>{ETICHETTA_LISTA[r.lista]}</td>
            <td>{STATO[r.stato]}{r.stato === 'approvata' && `: ora puoi selezionare «${r.nomeFinale}».`}{r.stato === 'respinta' && `: ${r.nota}`}</td><td className="date">{giorno(r.creata)}</td></tr>
        ))}</tbody>
      </table></RiquadroTabella>
    </section>
  );
}

const RINNOVO: Record<Rinnovo['stato'], string> = { coda: 'in coda da HR', carico: 'preso in carico da HR', ente: 'avviato con l’ente', rinnovata: 'concluso. Aggiorna la data di scadenza', chiusa: 'non eseguito' };
/** Convalida, scadenza e rinnovo di una certificazione, sotto i suoi dati. */
function StatoCertificazione({ c, chi, onRinnovo }: { c: Certificazione; chi: string; onRinnovo: () => void }) {
  const avvisa = useAvviso(), v = convalidaDi(chi, c.id), scade = statoScadenza(c), r = rinnovoDi(chi, c);
  return <div className="cv-stati">
    <span>{v?.stato === 'approvata' ? 'Convalidata da HR' : v?.stato === 'respinta' ? <>Non convalidata: {v.nota} <button type="button" className="cv-testo-link" onClick={() => { richiediConvalida(chi, c.id); avvisa('Convalida richiesta di nuovo a HR.'); }}>Richiedi di nuovo la convalida</button></> : 'In attesa di convalida da HR'}</span>
    {scade && <span className="hub-tag">{scade === 'scaduta' ? 'Scaduta' : 'In scadenza'}</span>}
    {r && <span>Rinnovo {RINNOVO[r.stato]}{r.stato === 'chiusa' && `: ${r.nota}`}</span>}
    {scade && v?.stato === 'approvata' && (!r || r.stato === 'chiusa') && <button type="button" className="hub-row-btn" onClick={onRinnovo}>Chiedi a HR il rinnovo<span className="hub-sr"> di {c.voce}</span></button>}
  </div>;
}

export function SezioniPage({ chi, sezioni, titolo, prima = 'Le mie' }: { chi: string; sezioni: Sezione[]; titolo: string; prima?: string }) {
  useArchivio();
  const [aperta, setAperta] = useState<{ sezione: Sezione; voce: Voce; nuova: boolean } | null>(null);
  const [daTogliere, setDaTogliere] = useState<{ sezione: Sezione; voce: Voce } | null>(null);
  const [proposta, setProposta] = useState<Sezione | null>(null), [rinnovo, setRinnovo] = useState<Certificazione | null>(null);
  const avvisa = useAvviso(), p = leggiProfilo(chi, chi);
  const aggiungi = (s: Sezione) => setAperta({ sezione: s, voce: nuovaVoce(s), nuova: true });
  return <>
    <Testata sopra={p.nome} prima={prima} parola={titolo}>{sezioni.length === 1 && <button type="button" className="hub-btn primary" onClick={() => aggiungi(sezioni[0])}>Aggiungi</button>}</Testata>
    {sezioni.map(s => {
      const voci = (s === 'esperienze' ? [...p.esperienze].sort(perData) : p[s]) as unknown as Voce[];
      return (
        <section key={s}>
          <div className="cv-card-capo"><h2 className="cv-titolo">{SEZIONE[s].titolo}</h2><span className="hub-hint">{conta(voci.length, 'voce', 'voci')} · aggiornamento: {giorno(p.aggiornato[s])}</span>
            {sezioni.length > 1 && <button type="button" className="hub-row-btn" onClick={() => aggiungi(s)}>Aggiungi {SEZIONE[s].una}</button>}</div>
          <RiquadroTabella>
            {voci.length ? <table className="hub-table"><thead className="hub-sr"><tr><th>Voce</th><th>Azioni</th></tr></thead><tbody>{voci.map(v => (
              <tr key={v.id}><td><div className="cv-voce">{v.voce}</div><div className="cv-dettaglio">{dettaglio(s, v)}</div>{v.descrizione && <p className="cv-testo">{v.descrizione}</p>}{s === 'certificazioni' && <StatoCertificazione c={v as unknown as Certificazione} chi={chi} onRinnovo={() => setRinnovo(v as unknown as Certificazione)} />}</td>
                <td className="act"><button type="button" className="hub-row-btn ghost" onClick={() => setDaTogliere({ sezione: s, voce: v })}>Togli<span className="hub-sr"> {v.voce}</span></button><button type="button" className="hub-row-btn" onClick={() => setAperta({ sezione: s, voce: v, nuova: false })}>Aggiorna<span className="hub-sr"> {v.voce}</span></button></td></tr>
            ))}</tbody></table> : <Vuoto>Non hai ancora inserito nulla. Aggiungi la prima voce, oppure usa «Aggiorna da un CV» per ricavarle da un documento che hai già.</Vuoto>}
          </RiquadroTabella>
          <p className="hub-hint cv-sotto">Non trovi un valore nell’elenco? <button type="button" className="cv-testo-link" onClick={() => setProposta(s)}>Proponilo a HR</button></p>
        </section>
      );
    })}
    {aperta && <FormVoce key={aperta.voce.id} sezione={aperta.sezione} iniziale={aperta.voce} nuova={aperta.nuova} chi={chi} onChiudi={() => setAperta(null)}
      verifica={v => ((p[aperta.sezione] as unknown as Voce[]).some(x => x.id !== v.id && stessaVoce(aperta.sezione, x, v)) ? `«${v.voce}» è già nel tuo profilo: aggiorna quella voce.` : undefined)}
      onSalva={v => { salvaVoce(chi, chi, aperta.sezione, v as unknown as VoceDi<Sezione>); setAperta(null); avvisa(`«${v.voce}» salvata.${aperta.sezione === 'certificazioni' && convalidaDi(chi, v.id)?.stato === 'attesa' ? ' HR deve convalidarla.' : ''}`); }} />}
    {rinnovo && <ChiediRinnovo c={rinnovo} chi={chi} onChiudi={() => setRinnovo(null)} onFatto={() => { setRinnovo(null); avvisa('Richiesta di rinnovo inviata a HR.'); }} />}
    {daTogliere && <Finestra titolo="Togliere questa voce?" onChiudi={() => setDaTogliere(null)} piede={chiudi => <><button type="button" className="hub-chip" onClick={chiudi}>Annulla</button><button type="button" className="hub-btn primary" onClick={() => { togliVoce(chi, chi, daTogliere.sezione, daTogliere.voce.id); setDaTogliere(null); avvisa('Voce tolta dal profilo.'); }}>Togli la voce</button></>}>
      <p className="cv-testo">«{daTogliere.voce.voce}» non comparirà più nel tuo CV.</p>
    </Finestra>}
    {proposta && <FormProposta chi={chi} lista={SEZIONE[proposta].lista} nome="" onChiudi={() => setProposta(null)} onFatto={n => { setProposta(null); avvisa(`«${n}» è stata inviata a HR.`); }} />}
  </>;
}
