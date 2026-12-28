/* Voci del menu di un'applicazione, raggruppate per tipo: ogni gruppo si apre e si chiude con un clic. */
import { useId, useState } from 'react';

export interface MenuItem {
  key: string;
  label: string;
  icon: string;
  current?: boolean;
  disabled?: boolean;
  /** suggerimento al passaggio del mouse */
  title?: string;
  /** contatore a destra, es. “3/7” */
  count?: string;
  onClick: () => void;
  /** stella dei preferiti: compare solo se c'è onFavorite */
  favorite?: boolean;
  onFavorite?: () => void;
}
export interface MenuGroup {
  title: string;
  items: MenuItem[];
  icon?: string;
  /** testo mostrato quando il gruppo è vuoto */
  hint?: string;
  /** aperto finché l'utente non lo chiude */
  startOpen?: boolean;
}

/** Distribuisce le voci nei gruppi indicati, per chiave. Una voce non assegnata finisce in “Altro”, così non sparisce dal menu. */
export function groupItems<T extends { key: string }>(items: T[], groups: [title: string, keys: string[]][]): { title: string; items: T[] }[] {
  const placed = new Set(groups.flatMap(([, keys]) => keys));
  return [
    ...groups.map(([title, keys]) => ({ title, items: keys.flatMap(k => items.filter(i => i.key === k)) })),
    { title: 'Altro', items: items.filter(i => !placed.has(i.key)) }
  ].filter(g => g.items.length > 0);
}

const Icon = ({ d, size = 17, fill = 'none' }: { d: string; size?: number; fill?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
export const STAR = 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z';

const STORE_KEY = 'composer-menu-v1';
type OpenState = Record<string, boolean>;
function readOpen(): OpenState {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    return v && typeof v === 'object' ? (v as OpenState) : {};
  } catch {
    return {};
  }
}

/** Finché l'utente non sceglie, è aperto solo il gruppo della voce corrente; poi vale la sua scelta, ricordata nel browser. */
export function MenuGroups({ app, groups }: { app: string; groups: MenuGroup[] }) {
  const id = useId();
  const [open, setOpen] = useState<OpenState>(readOpen);
  const toggle = (k: string, to: boolean) => {
    const next = { ...readOpen(), [k]: to };
    setOpen(next);
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(next));
    } catch {
      /* storage non disponibile */
    }
  };
  return (
    <nav className="app-menu" aria-label={`Menu ${app}`}>
      {groups.map((g, n) => {
        const k = `${app}/${g.title}`;
        const active = g.items.some(i => i.current);
        const isOpen = open[k] ?? (active || !!g.startOpen);
        return (
          <div key={g.title} className="app-group">
            <button type="button" className="app-group-head" data-active={active || undefined} aria-expanded={isOpen} aria-controls={`${id}-${n}`} onClick={() => toggle(k, !isOpen)}>
              {g.icon && <Icon d={g.icon} />}
              <span>{g.title}</span>
              <svg className="app-caret" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </button>
            <div id={`${id}-${n}`} className="app-group-items" hidden={!isOpen}>
              {g.items.map(it => (
                <div key={it.key} className="app-row">
                  <button type="button" className="app-item" aria-current={it.current ? 'page' : undefined} disabled={it.disabled} title={it.title} onClick={it.onClick}>
                    <Icon d={it.icon} />
                    <span>{it.label}</span>
                    {it.count && <small className="app-count">{it.count}</small>}
                  </button>
                  {it.onFavorite && (
                    <button type="button" className="app-star" aria-pressed={!!it.favorite} aria-label={`${it.label} tra i preferiti`} title={it.favorite ? 'Togli dai preferiti' : 'Aggiungi ai preferiti'} onClick={it.onFavorite}>
                      <Icon d={STAR} size={14} fill={it.favorite ? 'currentColor' : 'none'} />
                    </button>
                  )}
                </div>
              ))}
              {!g.items.length && g.hint && <p className="app-hint">{g.hint}</p>}
            </div>
          </div>
        );
      })}
    </nav>
  );
}
