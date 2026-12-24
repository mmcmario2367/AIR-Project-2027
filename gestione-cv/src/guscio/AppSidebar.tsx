/* Menu a sinistra dell'applicazione, color Sabbia: logo, nome, voci a gruppi e copyright in fondo. */
import type { ReactNode } from 'react';
import { MenuGroups, type MenuGroup } from './MenuGroups';

import { LOGO_DARK } from './spindox-logo';

const LOGO = LOGO_DARK;

export function AppSidebar({ label, groups, foot, children }: { label: string; groups?: MenuGroup[]; foot?: ReactNode; children?: ReactNode }) {
  return (
    <aside className="hub-side app-side">
      <div className="app-brand">
        {LOGO && <img src={LOGO} alt="Spindox Hub" />}
        <div className="app-brand-name">{label}</div>
      </div>
      {groups && <MenuGroups app={label} groups={groups} />}
      {children}
      <div className="app-side-foot">
        {foot}
        <div className="hub-copy">Copyright® {Math.max(2027, new Date().getFullYear())} Spindox · All rights reserved</div>
      </div>
    </aside>
  );
}
