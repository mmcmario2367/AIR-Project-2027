/* Cornice dell'applicazione usata da sola: barra a scomparsa in alto con le funzioni principali e pagina sotto. */
import type { ReactNode } from 'react';
import { useHiddenBar } from './useHiddenBar';
import { ZoomControl } from './ZoomControl';

export function PortalFrame({ azioni, userName, children }: { /** funzioni nella barra; riceve il comando che la chiude */ azioni: (chiudi: () => void) => ReactNode; userName: string; children: ReactNode }) {
  const bar = useHiddenBar<HTMLDivElement, HTMLElement>('.portal-item');
  const initials = userName.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div className="portal" {...bar.rootProps}>
      <div className={'portal-top' + (bar.open ? ' is-open' : '')}>
        <header id="portal-bar" {...bar.barProps} className="portal-bar">
          {azioni(bar.hide)}
          <ZoomControl inline />
          <div className="hub-badge"><div className="hub-avatar" role="img" aria-label={userName} title={userName}>{initials}</div></div>
        </header>
        <button {...bar.tabProps} className="portal-tab" aria-controls="portal-bar" aria-label="Portale: mostra le funzioni principali">
          Portale
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>
      <div className="portal-body">{children}</div>
    </div>
  );
}
