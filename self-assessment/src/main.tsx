/* Avvio: carica i dati della persona collegata e mostra le pagine del suo ruolo nella cornice Spindox. */
import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/libre-caslon-text/400.css';
import '@fontsource/red-hat-display/400.css';
import '@fontsource/red-hat-display/500.css';
import '@fontsource/red-hat-display/700.css';
import './guscio/guscio.css';
import './app/app.css';
import { AppSidebar } from './guscio/AppSidebar';
import type { MenuGroup } from './guscio/MenuGroups';
import { PortalFrame } from './guscio/PortalFrame';
import { initUiZoom } from './guscio/uiZoom';
import { leggiDati } from './app/api';
import type { Dati, Processo as P } from './app/tipi';
import { Processi } from './app/Processi';
import { Processo } from './app/Processo';
import { Diario } from './app/Diario';
import { Guida } from './app/Guida';
import { Cruscotto } from './app/Cruscotto';
import { SintesiAi, UseCase } from './app/UseCase';
import { Aree, Impostazioni, Persone, Strumenti } from './app/Admin';
import { Errore, Pagina } from './app/ui';

type Vista = 'processi' | 'diario' | 'guida' | 'cruscotto' | 'usecase' | 'sintesi' | 'persone' | 'aree' | 'strumenti' | 'impostazioni';
const I = {
  processi: 'M4 6h16M4 12h16M4 18h10', diario: 'M7 3v3M17 3v3M4 8h16M5 5h14v15H5zM9 13h2M13 13h2M9 17h2', guida: 'M12 18h.01M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 1-1 1.7v.5',
  cruscotto: 'M4 20V10M10 20V4M16 20v-7M22 20H2', usecase: 'M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z', sintesi: 'M5 12h14M12 5l7 7-7 7',
  persone: 'M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', aree: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', strumenti: 'M4 7h16M4 12h16M4 17h16', impostazioni: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4'
};

function App() {
  const [dati, setDati] = useState<Dati | null>(null), [errore, setErrore] = useState('');
  const [vista, setVista] = useState<Vista | null>(null), [aperto, setAperto] = useState<string | null>(null);
  const carica = useCallback(() => leggiDati().then(d => { setDati(d); setVista(v => v ?? (d.utente.ruolo === 'compilatore' ? 'processi' : 'cruscotto')); }).catch(e => setErrore(e.message)), []);
  useEffect(() => { void carica(); }, [carica]);
  if (!dati) return <Pagina>{errore ? <Errore>{errore}</Errore> : <p className="hub-hint">Caricamento…</p>}</Pagina>;

  const io = dati.utente, cons = io.ruolo !== 'compilatore', adm = io.ruolo === 'amministratore';
  const cambiaProcesso = (p: P) => setDati(d => d && ({ ...d, processi: d.processi.some(x => x.id === p.id) ? d.processi.map(x => (x.id === p.id ? p : x)) : [...d.processi, p] }));
  const vai = (v: Vista) => { setVista(v); setAperto(null); };
  const voce = (key: Vista, label: string, count?: string) => ({ key, label, icon: I[key], current: vista === key && !aperto, count, onClick: () => vai(key) });
  const daChiarire = dati.processi.filter(p => p.stato === 'da chiarire').length, inviati = dati.processi.filter(p => p.stato === 'inviato').length;
  const gruppi: MenuGroup[] = [
    { title: 'Self-assessment', startOpen: true, items: [voce('processi', cons ? 'Tutti i processi' : 'I miei processi', !cons && daChiarire ? String(daChiarire) : undefined), voce('diario', 'Diario delle pratiche'), voce('guida', 'Come compilare')] },
    ...(cons ? [{ title: 'Consulenti AIR', startOpen: true, items: [voce('cruscotto', 'Cruscotto', inviati ? String(inviati) : undefined), voce('usecase', 'Use case'), voce('sintesi', 'Sintesi con Claude')] }] : []),
    ...(adm ? [{ title: 'Amministrazione', items: [voce('persone', 'Persone'), voce('aree', 'Aree'), voce('strumenti', 'Dati e backup')] }] : []),
    { title: 'Impostazioni', items: [voce('impostazioni', dati.ai.cloud ? 'Password e Claude' : 'Collegamento a Claude')] }
  ];
  const processo = aperto ? dati.processi.find(p => p.id === aperto) : null;
  const pagina = processo
    ? <Processo key={processo.id} dati={dati} processo={processo} onIndietro={() => setAperto(null)} onCambio={cambiaProcesso} onTolto={id => { setDati({ ...dati, processi: dati.processi.filter(p => p.id !== id) }); setAperto(null); }} />
    : vista === 'diario' ? <Diario dati={dati} onAggiunta={v => setDati({ ...dati, diario: [...dati.diario, v] })} onTolta={id => setDati({ ...dati, diario: dati.diario.filter(v => v.id !== id) })} />
    : vista === 'guida' ? <Guida />
    : vista === 'cruscotto' && cons ? <Cruscotto dati={dati} onApri={setAperto} />
    : vista === 'usecase' && cons ? <UseCase dati={dati} onCambio={u => setDati({ ...dati, usecase: [...(dati.usecase ?? []).filter(x => x.id !== u.id), u] })} onTolto={id => setDati({ ...dati, usecase: (dati.usecase ?? []).filter(x => x.id !== id) })} />
    : vista === 'sintesi' && cons ? <SintesiAi dati={dati} onUseCase={u => setDati(d => d && ({ ...d, usecase: [...(d.usecase ?? []), u] }))} />
    : vista === 'persone' && adm ? <Persone dati={dati} onRicarica={carica} />
    : vista === 'aree' && adm ? <Aree dati={dati} onRicarica={carica} />
    : vista === 'strumenti' && adm ? <Strumenti dati={dati} onRicarica={carica} />
    : vista === 'impostazioni' ? <Impostazioni dati={dati} onStato={ai => setDati({ ...dati, ai })} />
    : <Processi dati={dati} onApri={setAperto} onCambio={cambiaProcesso} />;

  return (
    <PortalFrame userName={io.nome} azioni={chiudi => (
      <nav aria-label="Funzioni principali">
        <button type="button" className="portal-item" onClick={() => { void carica(); chiudi(); }}>Aggiorna</button>
        <button type="button" className="portal-item" onClick={() => { vai('processi'); chiudi(); }}>Processi</button>
        <button type="button" className="portal-item" onClick={() => { vai('diario'); chiudi(); }}>Diario</button>
        {cons && <button type="button" className="portal-item" onClick={() => { vai('cruscotto'); chiudi(); }}>Cruscotto</button>}
      </nav>
    )}>
      <div className="hub">
        <AppSidebar label="Self-assessment AIR" groups={gruppi} foot={
          <div className="sa-utente">
            <strong>{io.nome}</strong><span>{io.ruolo}{!cons && io.aree.length ? `, ${io.aree.map(a => dati.aree.find(x => x.id === a)?.nome ?? a).join(', ')}` : ''}</span>
            <a href="./logout">{dati.ai.cloud ? 'Esci' : 'Cambia persona'}</a>
          </div>} />
        {pagina}
      </div>
    </PortalFrame>
  );
}

initUiZoom();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
