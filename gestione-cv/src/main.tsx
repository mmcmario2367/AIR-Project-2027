/* Avvio in prova: monta l'applicazione nella cornice del portale con persone inventate. Questo file non va nel portale. */
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/libre-caslon-text/400.css';
import '@fontsource/libre-caslon-text/700.css';
import '@fontsource/red-hat-display/400.css';
import '@fontsource/red-hat-display/500.css';
import '@fontsource/red-hat-display/700.css';
import '@fontsource/red-hat-display/800.css';
import './guscio/guscio.css';
import './prova/prova.css';
import { AppSidebar } from './guscio/AppSidebar';
import { groupItems } from './guscio/MenuGroups';
import { PortalFrame } from './guscio/PortalFrame';
import { initUiZoom } from './guscio/uiZoom';
import { AzioniBarra, CvPage, CV_GROUPS, CV_LABEL, useCvItems, type CvHost, type CvView } from './gestione-cv';
import file from 'liste-validate';
import { Impostazioni } from './prova/Impostazioni';
import { chiediAi, chiediModello, leggiStatoAi, type StatoAi } from './prova/ai';
import { PERSONE, datiDiProva } from './prova/dati';
import { SOFT_PROVVISORIE } from './prova/softskill';

const leggiDati = async () => {
  return datiDiProva({ ...file, soft: file.soft.length ? file.soft : SOFT_PROVVISORIE });
};
const PROVE: [nome: string, ruolo: string][] = [
  ['Marta Villa', 'dipendente'], ['Giulia Bianchi', 'responsabile'], ['Mario Rossi', 'responsabile di area'], ['Elena Marchetti', 'CEO, vede tutti'], ['Francesca Riva', 'Director, vede tutti'], ['Nicola Serra', 'responsabile, vede i suoi'], ['Valentina Longo', 'HR'], ['Stefano Barbieri', 'HR, CV vuoto']
];

function Guscio() {
  const [view, setView] = useState<CvView>('profilo'), [nome, setNome] = useState(PROVE[0][0]), [ai, setAi] = useState<StatoAi | null>(null), [impostazioni, setImpostazioni] = useState(false);
  useEffect(() => { void leggiStatoAi().then(setAi); }, []);
  const email = PERSONE.find(p => p.nome === nome)!.email;
  const host: CvHost = { user: { name: nome, email }, leggiDati, ...(ai?.ai && { chiediAi, chiediModello }), getToken: async () => { throw new Error('Accesso Microsoft non ancora collegato nel progetto di prova.'); } };
  const items = useCvItems(email).map(it => ({ ...it, current: !impostazioni && view === it.key, onClick: () => { setImpostazioni(false); setView(it.key); } }));
  const gruppi = [...groupItems(items, CV_GROUPS), ...(ai ? [{ title: 'Impostazioni', items: [{ key: 'impostazioni', label: 'Collegamento a Claude', icon: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4', current: impostazioni, onClick: () => setImpostazioni(true) }] }] : [])];
  return (
    <PortalFrame userName={nome} azioni={chiudi => <AzioniBarra email={email} view={impostazioni ? null : view} claude={!!ai?.ai} onFatto={chiudi} onView={v => { setImpostazioni(false); setView(v); }} />}>
      <div className="hub">
        <AppSidebar label={CV_LABEL} groups={gruppi} foot={
          <div className="prova-utente">
            <label htmlFor="prova-utente">Prova come</label>
            <select id="prova-utente" value={nome} onChange={e => { setNome(e.target.value); setView('profilo'); }}>{PROVE.map(([n, r]) => <option key={n} value={n}>{n} ({r})</option>)}</select>
            <p>Prototipo con persone inventate. Le modifiche si perdono ricaricando la pagina.</p>
            {ai?.cloud && <p><a href="logout">Esci</a></p>}
          </div>} />
        {impostazioni && ai ? <Impostazioni stato={ai} onStato={setAi} /> : <CvPage view={view} onView={setView} host={host} />}
      </div>
    </PortalFrame>
  );
}

initUiZoom();
createRoot(document.getElementById('root')!).render(<StrictMode><Guscio /></StrictMode>);
