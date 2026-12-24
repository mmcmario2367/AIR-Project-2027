/* Cornice del portale, in versione di prova: barra a scomparsa in alto e applicazione sotto. Nel portale la barra elenca tutte le applicazioni. */
import type { CSSProperties, ReactNode } from 'react';
import { useHiddenBar } from './useHiddenBar';
import { ZoomControl } from './ZoomControl';

const HOME = 'M3.5 11.5L12 4l8.5 7.5M6 9.5V20h12V9.5M10 20v-5.5h4V20';
const Icon = ({ d }: { d: string }) => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

export function PortalFrame({ label, icon, userName, children }: { label: string; icon: string; userName: string; children: ReactNode }) {
  const bar = useHiddenBar<HTMLDivElement, HTMLElement>('[aria-current]');
  const initials = userName.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div className="portal" {...bar.rootProps}>
      <div className={'portal-top' + (bar.open ? ' is-open' : '')}>
        <header id="portal-bar" {...bar.barProps} className="portal-bar">
          <nav aria-label="Applicazioni del portale">
            <button type="button" className="portal-item" disabled><Icon d={HOME} /><span>Home</span></button>
            <div className="portal-group" role="group" aria-label="Applicazione" style={{ '--n': 1 } as CSSProperties}>
              <button type="button" className="portal-item" aria-current="page" onClick={bar.hide}><Icon d={icon} /><span>{label}</span></button>
            </div>
          </nav>
          <ZoomControl inline />
          <div className="hub-badge"><div className="hub-avatar" role="img" aria-label={userName} title={userName}>{initials}</div></div>
        </header>
        <button {...bar.tabProps} className="portal-tab" aria-controls="portal-bar" aria-label="Menu del portale: Home e applicazioni">
          Portale
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>
      <div className="portal-body">{children}</div>
    </div>
  );
}
