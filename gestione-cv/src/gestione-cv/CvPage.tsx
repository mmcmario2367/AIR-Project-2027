/* Pagina dell'applicazione. Il menu e la barra del portale stanno fuori: qui arrivano solo la vista scelta e ciò che l'ospite mette a disposizione. */
import { useCallback, useEffect, useRef, useState } from 'react';
import './gestione-cv.css';
import { archivioAvviato, avviaArchivio, conConvalidate, leggiProfilo, useArchivio } from './archivio';
import { ruoloDi, trovaPersona, vedeTutti } from './gerarchia';
import { AccessiPage } from './pagine/Accessi';
import { NotaConvalide } from './pagine/Convalide';
import { RinnoviPage } from './pagine/Rinnovi';
import { SollecitiPage } from './pagine/Solleciti';
import { CruscottoPage } from './pagine/Cruscotto';
import { DaCvPage } from './pagine/DaCv';
import { EstraiCv } from './pagine/Estrazione';
import { ListePage, ModelliPage, RichiestePage } from './pagine/Hr';
import { ProfiloPage, SezioniPage } from './pagine/MioCv';
import { PersonePage, type FiltroPersone } from './pagine/Persone';
import type { RichiestaAi, RispostaAi } from './lettura/leggiConAi';
import type { RichiestaModello, RispostaModello } from './modelli/prepara';
import { ServizioModelli } from './pagine/CaricaModello';
import type { DatiArchivio } from './tipi';
import { Avviso, Errore, Testata, messaggio } from './ui';
import { vociPer, type CvView } from './viste';

/** Ciò che l'applicazione riceve da chi la ospita: il guscio di prova oggi, il portale domani. */
export interface CvHost {
  user: { name: string; email: string };
  /** token Microsoft per gli ambiti richiesti, es. ['User.Read'] */
  getToken: (scopes: string[], interactive?: boolean) => Promise<string>;
  /** lettura di persone, profili e liste: dati inventati nella prova, SharePoint nel portale */
  leggiDati?: () => Promise<DatiArchivio>;
  /** lettura di un CV con Claude, tramite un server che custodisce la chiave; se manca, si usano solo le regole */
  chiediAi?: (richiesta: RichiestaAi) => Promise<RispostaAi>;
  /** inserimento dei segnaposto in un modello Word che non li ha, con lo stesso server */
  chiediModello?: (richiesta: RichiestaModello) => Promise<RispostaModello>;
}

export function CvPage({ view, onView, host }: { view: CvView; onView: (v: CvView) => void; host: CvHost }) {
  const { persone } = useArchivio(), chi = host.user.email;
  const [errore, setErrore] = useState(''), [avviso, setAvviso] = useState('');
  const [filtro, setFiltro] = useState<FiltroPersone | null>(null), [aperto, setAperto] = useState<string | null>(null);
  const cima = useRef<HTMLElement>(null), fine = useRef(0);
  // L'oggetto host cambia a ogni aggiornamento del portale: non deve far ripartire la lettura.
  const leggi = useRef(host.leggiDati);
  leggi.current = host.leggiDati;

  const carica = useCallback(async () => {
    setErrore('');
    try {
      if (!leggi.current) throw new Error('L’archivio dei CV non è ancora collegato.');
      avviaArchivio(await leggi.current());
    } catch (e) { setErrore(messaggio(e)); }
  }, []);
  useEffect(() => { if (!archivioAvviato()) void carica(); }, [carica]);
  useEffect(() => { setFiltro(null); setAperto(null); setAvviso(''); }, [chi]);
  // A ogni cambio di pagina si riparte dall'alto: scorre solo il riquadro che contiene la pagina, non la cornice del portale.
  useEffect(() => {
    for (let e = cima.current?.parentElement; e; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY)) { e.scrollTop = 0; break; }
  }, [view, aperto, chi]);
  const avvisa = useCallback((t: string) => { setAvviso(t); clearTimeout(fine.current); fine.current = window.setTimeout(() => setAvviso(''), 6000); }, []);
  useEffect(() => () => clearTimeout(fine.current), []);

  const pagina = () => {
    if (errore) return <><Testata sopra="Gestione CV" parola="CV" /><Errore>{errore}</Errore><div className="hub-tools"><button type="button" className="hub-chip" onClick={carica}>Riprova</button></div></>;
    if (!archivioAvviato()) return <><Testata sopra="Gestione CV" parola="CV" /><p className="hub-hint" role="status">Leggo l’archivio dei CV…</p></>;
    if (!trovaPersona(persone, chi)) return <><Testata sopra={host.user.name} parola="CV" /><Errore>Il tuo nome non è nell’organigramma: chiedi a HR di aggiungerti, poi riapri la pagina.</Errore></>;
    const ruolo = ruoloDi(persone, chi), hr = ruolo === 'hr', tutti = vedeTutti(persone, chi);
    if (!vociPer(chi).some(v => v.key === view)) return <><Testata sopra={host.user.name} parola="CV" /><Errore>Questa pagina non è prevista per il tuo ruolo.</Errore><div className="hub-tools"><button type="button" className="hub-chip" onClick={() => onView('profilo')}>Vai al mio profilo</button></div></>;
    const k = `${view}|${chi}`;
    switch (view) {
      case 'profilo': return <ProfiloPage key={k} chi={chi} onView={onView} />;
      case 'competenze': return <SezioniPage key={k} chi={chi} titolo="competenze" sezioni={['tecniche', 'soft']} />;
      case 'esperienze': return <SezioniPage key={k} chi={chi} titolo="esperienze" sezioni={['esperienze']} />;
      case 'istruzione': return <SezioniPage key={k} chi={chi} prima="La mia" titolo="istruzione" sezioni={['istruzione']} />;
      case 'lingue': return <SezioniPage key={k} chi={chi} titolo="lingue" sezioni={['lingue']} />;
      case 'certificazioni': return <SezioniPage key={k} chi={chi} titolo="certificazioni" sezioni={['certificazioni']} />;
      case 'carica': case 'converti': return <DaCvPage key={k} chi={chi} hr={hr} modo={view} onView={onView} chiediAi={host.chiediAi} />;
      case 'estrazione': return <><Testata sopra={host.user.name} prima="Estrai il mio" parola="CV" /><NotaConvalide profilo={leggiProfilo(chi, chi)} /><EstraiCv key={k} cv={conConvalidate(leggiProfilo(chi, chi))} /></>;
      case 'persone': return <PersonePage key={k} chi={chi} tutti={tutti} filtro={filtro} onFiltro={setFiltro} aperto={aperto} onApri={setAperto} />;
      case 'cruscotto': return <CruscottoPage key={k} chi={chi} hr={hr} onView={onView} tutti={tutti} onPersone={f => { setFiltro(f); setAperto(null); onView('persone'); }} />;
      case 'solleciti': return <SollecitiPage key={k} chi={chi} onView={onView} />;
      case 'richieste': return <RichiestePage key={k} chi={chi} />;
      case 'rinnovi': return <RinnoviPage key={k} chi={chi} />;
      case 'liste': return <ListePage key={k} chi={chi} />;
      case 'modelli': return <ModelliPage key={k} chi={chi} />;
      case 'accessi': return <AccessiPage key={k} chi={chi} />;
    }
  };
  return (
    <Avviso.Provider value={avvisa}>
      <main ref={cima} className="hub-main top cv-root">
        <ServizioModelli.Provider value={host.chiediModello}><div className="hub-page">{pagina()}</div></ServizioModelli.Provider>
        {avviso && <div className="cv-toast" role="status">{avviso}</div>}
      </main>
    </Avviso.Provider>
  );
}
