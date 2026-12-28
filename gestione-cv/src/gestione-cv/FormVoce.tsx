/* Finestra per aggiungere o modificare una voce di qualsiasi sezione, con i valori delle liste validate. */
import { useState } from 'react';
import { CampoMese } from './CampoMese';
import { Tendina } from './Tendina';
import { proponiVoce, useArchivio } from './archivio';
import { GRUPPO_LISTA, SEZIONE, completa, controlla, erroreAnno, FUORI_LISTA, gruppiDi, type Campo, type Errori } from './campi';
import { conta, leggiData, mostraData, pulisci, simili } from './testo';
import type { NomeLista, Sezione, Voce } from './tipi';
import { AllegaCertificazione, Errore, Finestra, Riga, messaggio, useAvviso } from './ui';

export function FormVoce({ sezione, iniziale, nuova, libera, chi, verifica, onSalva, onChiudi }: {
  sezione: Sezione; iniziale: Voce; nuova: boolean; chi: string;
  /** vero nella conversione: sono ammessi anche valori fuori lista */
  libera?: boolean;
  verifica?: (v: Voce) => string | undefined;
  onSalva: (v: Voce) => void; onChiudi: () => void;
}) {
  const { liste } = useArchivio(), avvisa = useAvviso();
  const def = SEZIONE[sezione];
  const [v, setV] = useState<Voce>(() => ({ ...completa(sezione, iniziale, liste), ...Object.fromEntries(def.campi.filter(c => c.tipo === 'data').map(c => [c.k, mostraData(iniziale[c.k] ?? '')])) }));
  const [dominio, setDominio] = useState('');
  const [errori, setErrori] = useState<Errori>({}), [generale, setGenerale] = useState('');
  const [toccata, setToccata] = useState(false);
  const [proposta, setProposta] = useState<{ campo: Campo; nome: string } | null>(null);

  const metti = (k: string, x: string) => { setV(p => ({ ...p, [k]: x })); setErrori(({ [k]: _, ...altri }) => altri); setGenerale(''); setToccata(true); };
  /** Cambiando dominio, settore o livello, una voce che non ne fa parte viene tolta: l'elenco non la contiene più. */
  const togliSeFuori = (lista: NomeLista, k: string, gruppo: string) => {
    if (!libera && gruppo) setV(p => (liste[lista].some(x => x.nome === p[k] && x.gruppi?.includes(gruppo)) ? p : { ...p, [k]: '' }));
  };
  const enti = sezione === 'certificazioni' ? gruppiDi(liste, 'certificazioni') : [];
  const gruppoDi = (c: Campo) => (c.secondo ? v[c.secondo] : c.lista === 'tecniche' ? dominio : c.lista === 'certificazioni' && enti.includes(v.ente) ? v.ente : '');
  const voci = (c: Campo) => {
    const filtro = gruppoDi(c);
    return filtro ? liste[c.lista!].filter(x => x.gruppi?.includes(filtro)) : liste[c.lista!];
  };
  const salva = () => {
    let pronta: Voce = { ...v }, date: Errori = {};
    for (const c of def.campi) {
      if (c.tipo === 'data') {
        const d = leggiData(v[c.k] ?? '');
        if (d === null) date[c.k] = 'Scrivi la data come MM/AAAA oppure AAAA.';
        pronta[c.k] = d ?? '';
      } else pronta[c.k] = c.tipo === 'lungo' ? (v[c.k] ?? '').trim() : pulisci(v[c.k]);
    }
    pronta = completa(sezione, pronta, liste);
    const trovati = { ...controlla(sezione, pronta, liste, libera), ...date };
    setErrori(trovati);
    if (Object.keys(trovati).length) return;
    const ostacolo = verifica?.(pronta);
    if (ostacolo) return setGenerale(ostacolo);
    try { onSalva(pronta); } catch (e) { setGenerale(messaggio(e)); }
  };

  if (proposta) return (
    <FormProposta chi={chi} lista={proposta.campo.lista!} nome={proposta.nome} gruppo={gruppoDi(proposta.campo)}
      onChiudi={() => setProposta(null)} onFatto={n => { setProposta(null); avvisa(`«${n}» è stata inviata a HR. Potrai selezionarla dopo l’approvazione.`); }} />
  );
  return (
    <Finestra titolo={`${nuova ? 'Aggiungi' : 'Aggiorna'}: ${def.una}`} modificata={toccata} onChiudi={onChiudi} piede={chiudi => <>
      <button type="button" className="hub-chip" onClick={chiudi}>Annulla</button>
      <button type="button" className="hub-btn primary" onClick={salva}>Salva</button>
    </>}>
      <form className="cv-modulo" onSubmit={e => { e.preventDefault(); salva(); }}>
        {sezione === 'tecniche' && (
          <Riga etichetta="Dominio" suggerimento="Facoltativo: accorcia l’elenco delle competenze." larga>{id => (
            <select id={id} value={dominio} onChange={e => { setDominio(e.target.value); togliSeFuori('tecniche', 'voce', e.target.value); }}><option value="">Tutti i domini</option>{gruppiDi(liste, 'tecniche').map(g => <option key={g}>{g}</option>)}</select>
          )}</Riga>
        )}
        {sezione === 'certificazioni' && (
          <Riga etichetta="Ente" larga suggerimento={v.ente ? undefined : 'Cerca l’ente per accorciare l’elenco delle certificazioni.'}>{id => (
            <Tendina id={id} valore={v.ente ?? ''} voci={enti} facoltativo vuoto="Tutti gli enti" onScegli={x => { metti('ente', x); togliSeFuori('certificazioni', 'voce', x); }} {...(libera && { onScritto: (x: string) => metti('ente', x) })} />
          )}</Riga>
        )}
        {def.campi.map(c => {
          if (c.tipo === 'flag') return <label key={c.k} className="cv-spunta larga"><input type="checkbox" checked={!!v[c.k]} onChange={e => { metti(c.k, e.target.checked ? 'sì' : ''); if (e.target.checked) metti('scadenza', ''); }} /> {c.etichetta}</label>;
          const fuori = errori[c.k] === FUORI_LISTA;
          return (
            <Riga key={c.k} etichetta={c.etichetta} obbligatorio={c.obbligatorio && (!libera || c.k === 'voce')} larga={c.tipo === 'lungo' || c.k === 'voce' || (sezione === 'istruzione' && c.k === 'livello')}
              suggerimento={c.suggerimento ?? (c.tipo === 'lista' ? conta(voci(c).length, 'voce', 'voci') + ' nell’elenco.' : undefined)}
              errore={errori[c.k] && <>{errori[c.k]}{fuori && <> Scegline uno dall’elenco oppure <button type="button" className="cv-testo-link" onClick={() => setProposta({ campo: c, nome: pulisci(v[c.k]) })}>proponilo a HR</button>.</>}</>}>
              {(id, aria) => c.tipo === 'suggerita' ? (
                <Tendina id={id} {...aria} valore={v[c.k] ?? ''} voci={voci(c).map(x => x.nome)} vuoto="Scegli o scrivi…" onScegli={x => metti(c.k, x)} onScritto={x => metti(c.k, x)} />
              ) : c.tipo === 'lista' ? (
                <Tendina id={id} {...aria} valore={v[c.k] ?? ''} voci={voci(c).map(x => x.nome)} facoltativo={!c.obbligatorio} vuoto={c.obbligatorio ? 'Scegli…' : 'Non indicato'}
                  onScegli={x => { metti(c.k, x); if (c.lista === 'certificazioni' && x) metti('ente', liste.certificazioni.find(y => y.nome === x)?.gruppi?.[0] ?? v.ente); }} {...(libera ? { onScritto: (x: string) => metti(c.k, x) } : { onProponi: (x: string) => setProposta({ campo: c, nome: x }) })} />
              ) : c.tipo === 'scelta' ? (
                <select id={id} {...aria} value={v[c.k] ?? ''} onChange={e => { metti(c.k, e.target.value); const legato = def.campi.find(x => x.secondo === c.k); if (legato?.tipo === 'lista') togliSeFuori(legato.lista!, legato.k, e.target.value); }}>
                  <option value="">{c.obbligatorio ? 'Scegli…' : 'Non indicato'}</option>
                  {[...new Set([...c.scelte!(liste), ...(libera && v[c.k] ? [v[c.k]] : [])])].map(x => <option key={x}>{x}</option>)}
                </select>
              ) : c.tipo === 'lungo' ? <textarea id={id} {...aria} rows={5} value={v[c.k] ?? ''} onChange={e => metti(c.k, e.target.value)} />
                : c.tipo === 'data' ? <CampoMese id={id} {...aria} valore={v[c.k] ?? ''} onCambia={x => metti(c.k, x)} disabled={c.k === 'scadenza' && !!v.perpetua} vuoto={c.k === 'al' ? 'In corso' : undefined} />
                : c.tipo === 'anno' ? <input id={id} {...aria} value={v[c.k] ?? ''} inputMode="numeric" maxLength={4} placeholder="AAAA" onChange={e => { const x = e.target.value.replace(/\D/g, ''); metti(c.k, x); if (x.length === 4 && erroreAnno(x)) setErrori(p => ({ ...p, [c.k]: erroreAnno(x) })); }} onBlur={() => { const x = v[c.k] ?? ''; if (x && erroreAnno(x)) setErrori(p => ({ ...p, [c.k]: erroreAnno(x) })); }} />
                : <input id={id} {...aria} value={v[c.k] ?? ''} onChange={e => metti(c.k, e.target.value)} />}
            </Riga>
          );
        })}
        {sezione === 'certificazioni' && !libera && <AllegaCertificazione />}
        {generale && <Errore>{generale}</Errore>}
        <button type="submit" hidden />
      </form>
    </Finestra>
  );
}

/** Proposta di una voce che manca nella lista: va a HR, che decide. */
export function FormProposta({ chi, lista, nome, gruppo = '', onFatto, onChiudi }: { chi: string; lista: NomeLista; nome: string; gruppo?: string; onFatto: (nome: string) => void; onChiudi: () => void }) {
  const { liste } = useArchivio();
  const [r, setR] = useState({ nome, gruppo, motivo: '' }), [errore, setErrore] = useState('');
  const vicine = liste[lista].filter(v => simili(v.nome, r.nome)).slice(0, 5);
  const invia = () => { try { proponiVoce(chi, { ...r, lista }); onFatto(pulisci(r.nome)); } catch (e) { setErrore(messaggio(e)); } };
  const etichetta = GRUPPO_LISTA[lista];
  return (
    <Finestra titolo="Proponi una nuova voce" modificata={!!r.motivo} onChiudi={onChiudi} piede={chiudi => <>
      <button type="button" className="hub-chip" onClick={chiudi}>Annulla</button>
      <button type="button" className="hub-btn primary" onClick={invia}>Invia a HR</button>
    </>}>
      <form className="cv-modulo" onSubmit={e => { e.preventDefault(); invia(); }}>
        <Riga etichetta="Voce proposta" obbligatorio larga>{id => <input id={id} value={r.nome} onChange={e => { setR({ ...r, nome: e.target.value }); setErrore(''); }} />}</Riga>
        {vicine.length > 0 && <p className="hub-hint larga">Nella lista ci sono voci simili: {vicine.map(v => v.nome).join(', ')}. Se una va bene, annulla e selezionala.</p>}
        {etichetta && <Riga etichetta={etichetta} larga>{id => <select id={id} value={r.gruppo} onChange={e => setR({ ...r, gruppo: e.target.value })}><option value="">Non so</option>{gruppiDi(liste, lista).map(g => <option key={g}>{g}</option>)}</select>}</Riga>}
        <Riga etichetta="Perché serve" larga suggerimento="Aiuta HR a decidere.">{id => <textarea id={id} rows={3} value={r.motivo} onChange={e => setR({ ...r, motivo: e.target.value })} />}</Riga>
        {errore && <Errore>{errore}</Errore>}
      </form>
    </Finestra>
  );
}
