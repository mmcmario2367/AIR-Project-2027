/* Convalida delle certificazioni: la decisione di HR e l'avviso a chi estrae un CV. */
import { useState } from 'react';
import { convalida, convalideVisibili, daConvalidare, leggiStato, nonConvalidare, useArchivio } from '../archivio';
import { dettaglio } from '../campi';
import { trovaPersona } from '../gerarchia';
import { conta, giorno } from '../testo';
import type { Convalida, Profilo, Voce } from '../tipi';
import { Errore, Finestra, Riga, RiquadroTabella, Vuoto, messaggio, useAvviso } from '../ui';

const righeDi = (c: Convalida) => dettaglio('certificazioni', c.dati as unknown as Voce);

export function NotaConvalide({ profilo }: { profilo: Profilo }) {
  const n = daConvalidare(profilo).length;
  return n ? <p className="cv-nota">{conta(n, 'certificazione è', 'certificazioni sono')} senza la convalida di HR: nel CV {n === 1 ? 'non compare, oppure compare' : 'non compaiono, oppure compaiono'} con gli ultimi dati convalidati.</p> : null;
}

export function Convalide({ chi }: { chi: string }) {
  const { persone } = useArchivio(), avvisa = useAvviso();
  const [concluse, setConcluse] = useState(false), [aperta, setAperta] = useState<{ c: Convalida; approva: boolean } | null>(null);
  const tutte = convalideVisibili(chi), righe = tutte.filter(c => (c.stato === 'attesa') !== concluse);
  const nome = (email: string) => trovaPersona(persone, email)?.nome ?? email;
  return <>
    <p className="hub-hint">Certificazioni aggiunte o cambiate dalle persone. Entrano nei CV estratti e nei conteggi solo dopo la convalida.</p>
    <div className="cv-schede piccole" role="group" aria-label="Stato delle convalide">{([[false, 'In attesa'], [true, 'Concluse']] as const).map(([c, t]) => <button key={t} type="button" aria-pressed={concluse === c} onClick={() => setConcluse(c)}>{t} ({tutte.filter(r => (r.stato === 'attesa') !== c).length})</button>)}</div>
    <RiquadroTabella>{righe.length ? <table className="hub-table">
      <thead><tr><th>Certificazione</th><th>Persona</th><th>{concluse ? 'Esito' : 'Inviata'}</th>{!concluse && <th><span className="hub-sr">Azioni</span></th>}</tr></thead>
      <tbody>{righe.map(c => <tr key={c.id}>
        <td><div className="cv-voce">{c.dati.voce}</div><div className="cv-dettaglio">{righeDi(c)}</div></td><td>{nome(c.da)}</td>
        <td>{concluse ? <>{c.stato === 'approvata' ? 'Convalidata' : `Non convalidata: ${c.nota}`}<div className="cv-dettaglio">{giorno(c.decisaIl)}</div></> : giorno(c.creata)}</td>
        {!concluse && <td className="act"><button type="button" className="hub-row-btn ghost" onClick={() => setAperta({ c, approva: false })}>Non convalidare<span className="hub-sr"> {c.dati.voce}, {nome(c.da)}</span></button><button type="button" className="hub-row-btn" onClick={() => setAperta({ c, approva: true })}>Convalida<span className="hub-sr"> {c.dati.voce}, {nome(c.da)}</span></button></td>}
      </tr>)}</tbody></table> : <Vuoto>{concluse ? 'Non ci sono ancora convalide concluse.' : 'Nessuna certificazione da convalidare. Quando una persona ne aggiunge o ne cambia una, la trovi qui.'}</Vuoto>}</RiquadroTabella>
    {aperta && <Decisione key={aperta.c.id} {...aperta} nome={nome(aperta.c.da)} chi={chi} onChiudi={() => setAperta(null)} onFatto={t => { setAperta(null); avvisa(t); }} />}
  </>;
}

function Decisione({ c, approva, nome, chi, onFatto, onChiudi }: { c: Convalida; approva: boolean; nome: string; chi: string; onFatto: (t: string) => void; onChiudi: () => void }) {
  const [nota, setNota] = useState(''), [errore, setErrore] = useState('');
  const prima = leggiStato().convalide.find(x => x.da === c.da && x.dati.id === c.dati.id && x.stato === 'approvata');
  const conferma = () => {
    try {
      if (approva) convalida(chi, c.id); else nonConvalidare(chi, c.id, nota);
      onFatto(approva ? `Certificazione di ${nome} convalidata.` : `Richiesta conclusa: ${nome} vedrà il motivo.`);
    } catch (e) { setErrore(messaggio(e)); }
  };
  return (
    <Finestra titolo={approva ? 'Convalida la certificazione' : 'Non convalidare la certificazione'} modificata={!!nota} onChiudi={onChiudi} piede={chiudi => <><button type="button" className="hub-chip" onClick={chiudi}>Annulla</button><button type="button" className="hub-btn primary" onClick={conferma}>{approva ? 'Convalida' : 'Non convalidare'}</button></>}>
      <form className="cv-modulo" onSubmit={e => { e.preventDefault(); conferma(); }}>
        <div className="larga"><div className="cv-voce">{c.dati.voce}</div><div className="cv-dettaglio">{nome}{righeDi(c) && ` · ${righeDi(c)}`}</div>{prima && <div className="cv-dettaglio">Ultimi dati convalidati: {[prima.dati.voce !== c.dati.voce && prima.dati.voce, righeDi(prima)].filter(Boolean).join(' · ') || 'nessuna data'}</div>}</div>
        {approva ? <p className="hub-hint larga">Prima di confermare verifica l’attestato con la persona o sul sito dell’ente.</p>
          : <Riga etichetta="Motivo" obbligatorio larga suggerimento={`${nome} leggerà questo testo.`}>{id => <textarea id={id} rows={3} value={nota} onChange={e => { setNota(e.target.value); setErrore(''); }} />}</Riga>}
        {errore && <Errore>{errore}</Errore>}
      </form>
    </Finestra>
  );
}
