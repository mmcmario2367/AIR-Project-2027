/* Menu a sinistra dell'applicazione, color Sabbia: logo, nome, voci a gruppi e copyright in fondo. */
import { useState, type ReactNode } from 'react';
import { MenuGroups, type MenuGroup } from './MenuGroups';

import { LOGO_DARK } from './spindox-logo';

const LOGO = LOGO_DARK;

export function AppSidebar({ label, groups, foot, children }: { label: string; groups?: MenuGroup[]; foot?: ReactNode; children?: ReactNode }) {
  // Su schermo stretto, o con lo zoom del browser alto, il menu si apre con un pulsante e si richiude dopo la scelta.
  const [aperto, setAperto] = useState(false);
  return (
    <aside className={'hub-side app-side' + (aperto ? ' is-open' : '')}>
      <div className="app-brand">
        {LOGO && <img src={LOGO} alt="Spindox Hub" />}
        <div className="app-brand-name">{label}</div>
        <button type="button" className="app-side-apri" aria-expanded={aperto} onClick={() => setAperto(!aperto)}>{aperto ? 'Chiudi il menu' : 'Menu'}</button>
      </div>
      {groups && <MenuGroups app={label} groups={groups.map(g => ({ ...g, items: g.items.map(i => ({ ...i, onClick: () => { setAperto(false); i.onClick?.(); } })) }))} />}
      {children}
      <div className="app-side-foot">
        {foot}
        <div className="hub-copy">Copyright® {Math.max(2027, new Date().getFullYear())} Spindox · All rights reserved</div>
      </div>
    </aside>
  );
}
