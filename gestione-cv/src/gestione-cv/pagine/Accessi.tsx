/* Chi vede quali CV: il cono gerarchico viene dall'organigramma, la visibilità completa la assegna HR. */
import { useState } from 'react';
import { impostaVisibilita, useArchivio } from '../archivio';
import { trovaPersona, vedeTutti, visibiliA } from '../gerarchia';
import { chiave, conta, perNome } from '../testo';
import { RiquadroTabella, Testata, useAvviso } from '../ui';

export function AccessiPage({ chi }: { chi: string }) {
  const { persone } = useArchivio(), avvisa = useAvviso(), [cerca, setCerca] = useState('');
  const righe = [...persone].sort(perNome).filter(p => chiave(`${p.nome} ${p.org.join(' ')}`).includes(chiave(cerca)));
  return <>
    <Testata sopra="Gestione HR" prima="Visibilità dei" parola="CV" />
    <p className="hub-hint">Ogni persona vede il proprio CV e quelli di chi sta sotto di lei nell’organigramma, a tutti i livelli. HR vede l’intera azienda. Alle figure apicali, come CEO e Director, puoi dare la visibilità completa: consultano ed estraggono tutti i CV, ma non li modificano e non gestiscono liste e modelli.</p>
    <div className="hub-tools"><input className="hub-search" type="search" aria-label="Cerca una persona" placeholder="Cerca per nome o area…" value={cerca} onChange={e => setCerca(e.target.value)} /></div>
    <RiquadroTabella><table className="hub-table">
      <thead><tr><th>Persona</th><th>Posizione</th><th>Responsabile</th><th>CV visibili</th><th>Visibilità completa</th></tr></thead>
      <tbody>{righe.map(p => {
        const altri = visibiliA(persone, p.email).length - 1;
        return <tr key={p.email}><td className="client">{p.nome}</td><td>{p.org.join(', ')}</td><td>{trovaPersona(persone, p.responsabile ?? '')?.nome ?? 'Nessuno'}</td>
          <td>{vedeTutti(persone, p.email) ? 'Tutta l’azienda' : altri ? `Il proprio e ${conta(altri, 'altro', 'altri')}` : 'Solo il proprio'}</td>
          <td>{p.hr ? 'Sì, come HR' : <label className="cv-spunta"><input type="checkbox" checked={p.visibilita === 'completa'} onChange={e => { impostaVisibilita(chi, p.email, e.target.checked); avvisa(e.target.checked ? `${p.nome} ora vede tutti i CV.` : `${p.nome} vede di nuovo solo il proprio cono gerarchico.`); }} /> {p.visibilita ? 'Sì' : 'No'}<span className="hub-sr">, {p.nome}</span></label>}</td></tr>;
      })}</tbody></table></RiquadroTabella>
  </>;
}
