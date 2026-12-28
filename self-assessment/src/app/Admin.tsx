/* Amministrazione: persone e aree, backup, catalogo dei processi, collegamento a Claude, password. */
import { useState } from 'react';
import { cambiaPassword, caricaCatalogo, caricaProva, ripristina, salvaArea, salvaImpostazioni, salvaUtente, verificaAi } from './api';
import type { Dati, Ruolo, StatoAi, Utente } from './tipi';
import { Campo, Errore, Nota, Pagina, Riquadro, Testata, messaggio } from './ui';

const RUOLI: [Ruolo, string][] = [['compilatore', 'compila i processi delle sue aree'], ['consulente', 'consulente AIR, vede tutto'], ['amministratore', 'gestisce persone e dati']];

export function Persone({ dati, onRicarica }: { dati: Dati; onRicarica: () => void }) {
  const vuoto = { email: '', nome: '', ruolo: 'compilatore' as Ruolo, aree: [] as string[], disattivo: false };
  const [f, setF] = useState(vuoto), [errore, setErrore] = useState(''), [esito, setEsito] = useState(''), [filtro, setFiltro] = useState('');
  const modifica = (u: Utente) => { setF({ email: u.id, nome: u.nome, ruolo: u.ruolo, aree: u.aree ?? [], disattivo: !u.attivo }); setEsito(''); window.scrollTo(0, 0); };
  const salva = async (nuovaPassword = false) => {
    setErrore(''); setEsito('');
    try {
      const r = await salvaUtente({ ...f, nuovaPassword });
      setEsito(r.password ? `Salvato. Password di ${r.utente.nome}: ${r.password}. Copiala ora e mandala alla persona con l’indirizzo del servizio: non verrà più mostrata.` : `Salvato: ${r.utente.nome}.`);
      if (!r.password) setF(vuoto);
      onRicarica();
    } catch (e) { setErrore(messaggio(e)); }
  };
  const nomeArea = (id: string) => dati.aree.find(a => a.id === id)?.nome ?? id;
  const elenco = (dati.utenti ?? []).filter(u => !filtro || u.aree?.includes(filtro) || (filtro === '_' && u.ruolo !== 'compilatore')).sort((a, b) => a.nome.localeCompare(b.nome));
  const esiste = (dati.utenti ?? []).some(u => u.id === f.email.trim().toLowerCase());
  return (
    <Pagina>
      <Testata sopra="Amministrazione" titolo="Persone" />
      <Riquadro titolo={esiste ? `Modifica ${f.nome}` : 'Aggiungi una persona'}>
        <div className="sa-griglia">
          <Campo etichetta="Email aziendale" aiuto="nome.cognome@spindox.it">{id => <input id={id} type="email" value={f.email} disabled={esiste} onChange={e => setF({ ...f, email: e.target.value })} />}</Campo>
          <Campo etichetta="Nome e cognome">{id => <input id={id} value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })} />}</Campo>
          <Campo etichetta="Ruolo">{id => <select id={id} value={f.ruolo} onChange={e => setF({ ...f, ruolo: e.target.value as Ruolo })}>{RUOLI.map(([k, t]) => <option key={k} value={k}>{k}, {t}</option>)}</select>}</Campo>
          {esiste && <Campo etichetta="Accesso">{id => <select id={id} value={f.disattivo ? '1' : ''} onChange={e => setF({ ...f, disattivo: !!e.target.value })}><option value="">attivo</option><option value="1">disattivato</option></select>}</Campo>}
        </div>
        {f.ruolo === 'compilatore' && (
          <fieldset className="sa-scelte riga"><legend>Aree che compila</legend>
            {dati.aree.map(a => <label key={a.id}><input type="checkbox" checked={f.aree.includes(a.id)} onChange={e => setF({ ...f, aree: e.target.checked ? [...f.aree, a.id] : f.aree.filter(x => x !== a.id) })} /> {a.nome}</label>)}
          </fieldset>
        )}
        <Errore>{errore}</Errore>
        {esito && <p className="sa-avviso" role="status">{esito}</p>}
        <div className="sa-card-capo"><span />
          <div className="hub-tools">
            {esiste && <button type="button" className="hub-row-btn ghost" onClick={() => { setF(vuoto); setEsito(''); }}>Annulla</button>}
            {esiste && dati.ai.cloud && <button type="button" className="hub-row-btn ghost" onClick={() => salva(true)}>Nuova password</button>}
            <button type="button" className="hub-row-btn" disabled={!f.email.includes('@') || !f.nome.trim() || (f.ruolo === 'compilatore' && !f.aree.length)} onClick={() => salva()}>{esiste ? 'Salva' : 'Aggiungi'}</button>
          </div>
        </div>
      </Riquadro>
      <div className="hub-tools">
        <select className="hub-filter" value={filtro} onChange={e => setFiltro(e.target.value)} aria-label="Filtra"><option value="">Tutte le persone</option><option value="_">Consulenti e amministratori</option>{dati.aree.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>
        <span className="hub-count">{elenco.length} persone</span>
      </div>
      <div className="hub-table-card">
        <table className="hub-table">
          <thead><tr><th>Nome</th><th>Email</th><th>Ruolo</th><th>Aree</th><th /></tr></thead>
          <tbody>{elenco.map(u => <tr key={u.id}><td className="client">{u.nome}{!u.attivo && <span className="hub-tag">disattivato</span>}</td><td>{u.id}</td><td>{u.ruolo}</td><td>{u.aree?.map(nomeArea).join(', ')}</td><td className="act"><button type="button" className="hub-row-btn" onClick={() => modifica(u)}>Modifica</button></td></tr>)}</tbody>
        </table>
      </div>
    </Pagina>
  );
}

export function Aree({ dati, onRicarica }: { dati: Dati; onRicarica: () => void }) {
  const [errore, setErrore] = useState(''), [valori, setValori] = useState(() => Object.fromEntries(dati.aree.map(a => [a.id, { responsabile: a.responsabile, referenti: a.referenti }])));
  return (
    <Pagina>
      <Testata sopra="Amministrazione" titolo="Aree AIR" />
      <Errore>{errore}</Errore>
      {dati.aree.map(a => (
        <Riquadro key={a.id} titolo={a.nome} azioni={<button type="button" className="hub-row-btn" onClick={async () => { try { await salvaArea({ id: a.id, ...valori[a.id] }); onRicarica(); } catch (e) { setErrore(messaggio(e)); } }}>Salva</button>}>
          <div className="sa-griglia">
            <Campo etichetta="Responsabile di funzione">{id => <input id={id} value={valori[a.id].responsabile} onChange={e => setValori({ ...valori, [a.id]: { ...valori[a.id], responsabile: e.target.value } })} />}</Campo>
            <Campo etichetta="Referenti di processo">{id => <input id={id} value={valori[a.id].referenti} onChange={e => setValori({ ...valori, [a.id]: { ...valori[a.id], referenti: e.target.value } })} />}</Campo>
          </div>
          <p className="hub-hint">{dati.processi.filter(p => p.area === a.id).length} processi, {(dati.utenti ?? []).filter(u => u.aree?.includes(a.id)).length} compilatori abilitati.</p>
        </Riquadro>
      ))}
    </Pagina>
  );
}

export function Strumenti({ dati, onRicarica }: { dati: Dati; onRicarica: () => void }) {
  const [errore, setErrore] = useState(''), [esito, setEsito] = useState('');
  const fai = async (f: () => Promise<string>) => { setErrore(''); setEsito(''); try { setEsito(await f()); onRicarica(); } catch (e) { setErrore(messaggio(e)); } };
  return (
    <Pagina>
      <Testata sopra="Amministrazione" titolo="Dati e backup" />
      <Errore>{errore}</Errore>
      {esito && <p className="sa-avviso" role="status">{esito}</p>}
      <Riquadro titolo="Backup">
        <Nota>Scarica una copia di tutti i dati in un file JSON, senza password. Conservala nella cartella AIR Project dello shared drive: con «Ripristina» si ricaricano processi, diario e use case.</Nota>
        <div className="sa-card-capo"><span />
          <div className="hub-tools">
            <label className="hub-row-btn ghost">Ripristina da un file<input type="file" accept="application/json" hidden onChange={async e => {
              const file = e.target.files?.[0]; e.target.value = '';
              if (!file || !confirm('Il ripristino sostituisce processi, diario e use case attuali. Continuare?')) return;
              void fai(async () => { await ripristina(JSON.parse(await file.text())); return 'Dati ripristinati.'; });
            }} /></label>
            <a className="hub-row-btn" href="./api/backup">Scarica il backup</a>
          </div>
        </div>
      </Riquadro>
      <Riquadro titolo="Catalogo dei processi già mappati">
        <Nota>Aggiunge come «proposti» i processi emersi dall’assessment di dicembre: le dieci fasi di Bid Management e i 33 processi di HR Administration. I compilatori li trovano già nell’elenco e li completano. I processi con lo stesso nome non vengono duplicati.</Nota>
        <div className="sa-card-capo"><span /><button type="button" className="hub-row-btn" onClick={() => fai(async () => `Aggiunti ${(await caricaCatalogo()).aggiunti} processi.`)}>Carica il catalogo</button></div>
      </Riquadro>
      {!dati.ai.cloud && (
        <Riquadro titolo="Dati di prova">
          <Nota>Solo sul tuo computer: aggiunge quattro processi inventati in Bid Management e HR, con un diario, per provare cruscotto, segnalazioni e sintesi.</Nota>
          <div className="sa-card-capo"><span /><button type="button" className="hub-row-btn" onClick={() => fai(async () => `Aggiunti ${(await caricaProva()).aggiunti} processi di prova.`)}>Carica i dati di prova</button></div>
        </Riquadro>
      )}
    </Pagina>
  );
}

export function Impostazioni({ dati, onStato }: { dati: Dati; onStato: (s: StatoAi) => void }) {
  const stato = dati.ai;
  const [chiave, setChiave] = useState(''), [modello, setModello] = useState(stato.modello), [errore, setErrore] = useState(''), [esito, setEsito] = useState(''), [occupato, setOccupato] = useState(false);
  const [vecchia, setVecchia] = useState(''), [nuova, setNuova] = useState('');
  const fai = async (f: () => Promise<string>) => { setOccupato(true); setErrore(''); setEsito(''); try { setEsito(await f()); } catch (e) { setErrore(messaggio(e)); } setOccupato(false); };
  const adm = dati.utente.ruolo === 'amministratore';
  return (
    <Pagina>
      <Testata sopra="Self-assessment AIR" titolo="Impostazioni" />
      <Errore>{errore}</Errore>
      {esito && <p className="sa-avviso" role="status">{esito}</p>}
      {stato.cloud && (
        <Riquadro titolo="La tua password">
          <div className="sa-griglia">
            <Campo etichetta="Password attuale">{id => <input id={id} type="password" autoComplete="current-password" value={vecchia} onChange={e => setVecchia(e.target.value)} />}</Campo>
            <Campo etichetta="Nuova password" aiuto="Almeno 10 caratteri.">{id => <input id={id} type="password" autoComplete="new-password" value={nuova} onChange={e => setNuova(e.target.value)} />}</Campo>
          </div>
          <div className="sa-card-capo"><span /><button type="button" className="hub-row-btn" disabled={occupato || !vecchia || nuova.length < 10} onClick={() => fai(async () => { await cambiaPassword(vecchia, nuova); window.location.href = './logout'; return ''; })}>Cambia la password</button></div>
        </Riquadro>
      )}
      <Riquadro titolo="Collegamento a Claude">
        <p className="hub-hint">{stato.ai ? `Chiave API ${stato.cloud ? 'impostata su Render' : 'salvata su questo computer'} (termina con ${stato.finale}). Modello: ${stato.modello}.` : stato.cloud ? 'Chiave API non impostata: va aggiunta su Render come ANTHROPIC_API_KEY.' : 'Chiave API non inserita: le funzioni con Claude sono spente.'}</p>
        {!stato.cloud && adm && (
          <div className="sa-griglia">
            <Campo etichetta="Chiave API di Claude" aiuto="Resta su questo computer e non viene mai mostrata.">{id => <input id={id} type="password" autoComplete="off" placeholder="sk-ant-…" value={chiave} onChange={e => setChiave(e.target.value)} />}</Campo>
            <Campo etichetta="Modello">{id => <select id={id} value={modello} onChange={e => setModello(e.target.value)}>{stato.modelli.map(m => <option key={m}>{m}</option>)}</select>}</Campo>
          </div>
        )}
        <div className="sa-card-capo"><span />
          <div className="hub-tools">
            {!stato.cloud && adm && stato.ai && <button type="button" className="hub-row-btn ghost" disabled={occupato} onClick={() => fai(async () => { onStato(await salvaImpostazioni({ togli: true })); return 'Chiave rimossa.'; })}>Rimuovi la chiave</button>}
            {stato.ai && <button type="button" className="hub-row-btn" disabled={occupato} onClick={() => fai(async () => { await verificaAi(); return 'Collegamento riuscito: Claude risponde.'; })}>{occupato ? 'Attendi…' : 'Verifica il collegamento'}</button>}
            {!stato.cloud && adm && <button type="button" className="hub-row-btn" disabled={occupato || (!chiave.trim() && modello === stato.modello)} onClick={() => fai(async () => { onStato(await salvaImpostazioni({ chiave, modello })); setChiave(''); return 'Impostazioni salvate.'; })}>Salva</button>}
          </div>
        </div>
      </Riquadro>
    </Pagina>
  );
}
