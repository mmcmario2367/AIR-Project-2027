/* Conversazione con cui il compilatore racconta il processo: domanda guidata o intervista con Claude.
   Ogni risposta aggiorna subito le attività e quindi il flowchart accanto. */
import { useEffect, useRef, useState } from 'react';
import { turnoIntervista, type TurnoAi } from './api';
import { domanda, nuovaAttivita, ripresa, rispondi, type Messaggio, type Turno } from './intervista';
import type { Attivita, Processo } from './tipi';
import { Errore, messaggio } from './ui';

const APERTURA_AI = (p: Processo) => `Ciao! Ricostruiamo insieme il processo «${p.nome}». Raccontamelo come lo spiegheresti a un collega nuovo: puoi scrivere anche più passi insieme, poi ti chiedo io tempi e volumi. Da che cosa parte?`;

/** Unisce i passi restituiti da Claude a quelli esistenti, conservando i campi che Claude non gestisce. */
export function unisci(p: Processo, t: TurnoAi): Processo {
  const vecchi = new Map(p.attivita.map(a => [a.id, a]));
  const attivita: Attivita[] = t.attivita.map(x => {
    const base = vecchi.get(x.id) ?? nuovaAttivita();
    return {
      ...base, nome: x.nome, chi: x.chi, minuti: x.minuti, volume: x.volume, frequenza: (x.frequenza || '') as Attivita['frequenza'],
      sistemi: x.sistemi, automazione: (x.automazione || '') as Attivita['automazione'], rilavorazioni: x.rilavorazioni, problemi: x.problemi,
    };
  });
  return { ...p, descrizione: t.descrizione || p.descrizione, attivita };
}

export function Intervista({ p, onCambio, ai }: { p: Processo; onCambio: (p: Processo) => void; ai: boolean }) {
  const [modo, setModo] = useState<'guidata' | 'claude'>(ai ? 'claude' : 'guidata');
  const [turno, setTurno] = useState<Turno>(() => ripresa(p));
  const [scelteAi, setScelteAi] = useState<string[]>([]);
  const [testo, setTesto] = useState(''), [occupato, setOccupato] = useState(false), [errore, setErrore] = useState('');
  const [storia, setStoria] = useState<{ p: Processo; turno: Turno }[]>([]);
  const fondo = useRef<HTMLDivElement>(null), campo = useRef<HTMLTextAreaElement>(null);
  const msg: Messaggio[] = p.intervista ?? [];

  // Prima domanda, o ripresa di una conversazione lasciata a metà.
  useEffect(() => {
    const ultimo = msg[msg.length - 1];
    if (modo === 'guidata') {
      const t = ripresa(p), q = domanda(p, t).testo;
      setTurno(t);
      if (!ultimo || ultimo.da === 'io' || !ultimo.testo.endsWith(q)) onCambio({ ...p, intervista: [...msg, { da: 'sa', testo: (ultimo ? 'Riprendiamo da qui. ' : '') + q }] });
    } else if (!ultimo) {
      onCambio({ ...p, intervista: [{ da: 'sa', testo: APERTURA_AI(p) }] });
      setScelteAi(['Arriva una richiesta via email', 'Una scadenza fissa', 'Lo chiede il cliente']);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo]);
  useEffect(() => { fondo.current?.scrollIntoView({ block: 'nearest' }); }, [msg.length, occupato]);

  const scelte = modo === 'guidata' ? domanda(p, turno).scelte : scelteAi;

  const invia = async (r: string) => {
    const risposta = r.trim();
    if (!risposta || occupato) return;
    setErrore(''); setTesto('');
    const conMio: Messaggio[] = [...msg, { da: 'io', testo: risposta }];
    setStoria(s => [...s.slice(-30), { p, turno }]);
    if (modo === 'guidata') {
      const esito = rispondi(p, turno, risposta);
      const q = domanda(esito.p, esito.turno).testo;
      setTurno(esito.turno);
      onCambio({ ...esito.p, intervista: [...conMio, { da: 'sa', testo: (esito.conferma ? esito.conferma + ' ' : '') + q }] });
    } else {
      onCambio({ ...p, intervista: conMio });
      setOccupato(true); setScelteAi([]);
      try {
        const t = await turnoIntervista({ ...p, intervista: conMio }, conMio);
        onCambio({ ...unisci(p, t), intervista: [...conMio, { da: 'sa', testo: t.risposta }] });
        setScelteAi(t.scelte.slice(0, 5));
      } catch (e) {
        setErrore(messaggio(e)); setTesto(risposta);
        onCambio({ ...p, intervista: msg });
        setStoria(s => s.slice(0, -1));
      }
      setOccupato(false);
    }
    setTimeout(() => campo.current?.focus(), 0);
  };

  const annulla = () => {
    const ultimo = storia[storia.length - 1];
    if (!ultimo) return;
    setStoria(storia.slice(0, -1)); setTurno(ultimo.turno);
    onCambio({ ...ultimo.p, intervista: ultimo.p.intervista });
  };

  return (
    <div className="sa-chat">
      <div className="sa-chat-capo">
        <strong>Racconta il processo</strong>
        {ai && (
          <div className="sa-segmenti" role="radiogroup" aria-label="Modo dell’intervista">
            <button type="button" role="radio" aria-checked={modo === 'claude'} className={modo === 'claude' ? 'on' : ''} onClick={() => setModo('claude')}>Conversazione libera</button>
            <button type="button" role="radio" aria-checked={modo === 'guidata'} className={modo === 'guidata' ? 'on' : ''} onClick={() => setModo('guidata')}>Domande guidate</button>
          </div>
        )}
      </div>
      <div className="sa-chat-lista" aria-live="polite">
        {msg.map((m, i) => <div key={i} className={'sa-bolla ' + m.da}>{m.testo}</div>)}
        {occupato && <div className="sa-bolla sa attesa" aria-label="Sto pensando">···</div>}
        <div ref={fondo} />
      </div>
      {scelte.length > 0 && !occupato && (
        <div className="sa-rapide">{scelte.map(s => <button key={s} type="button" onClick={() => void invia(s)}>{s}</button>)}</div>
      )}
      <Errore>{errore}</Errore>
      <form className="sa-chat-scrivi" onSubmit={e => { e.preventDefault(); void invia(testo); }}>
        <textarea ref={campo} rows={2} value={testo} disabled={occupato} aria-label="La tua risposta" placeholder="Scrivi la risposta, poi Invio"
          onChange={e => setTesto(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void invia(testo); } }} />
        <div className="sa-chat-tasti">
          <button type="submit" className="hub-btn primary" disabled={occupato || !testo.trim()}>Invia</button>
          <button type="button" className="hub-row-btn ghost" disabled={occupato || !storia.length} onClick={annulla}>Annulla l’ultima risposta</button>
        </div>
      </form>
    </div>
  );
}
