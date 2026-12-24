/* Scelta di un nodo dell'organigramma: area, direzione, divisione, unit. */
import { nodiOrg } from './gerarchia';
import { LIVELLI_ORG, type Persona } from './tipi';

export function SceltaArea({ persone, valore, onScegli, vuoto, ...altro }: { persone: Persona[]; valore: string; onScegli: (v: string) => void; vuoto: string; id?: string; className?: string; 'aria-label'?: string }) {
  return (
    <select {...altro} value={valore} onChange={e => onScegli(e.target.value)}>
      <option value="">{vuoto}</option>
      {nodiOrg(persone).map(n => <option key={n.chiave} value={n.chiave}>{'\u00a0\u00a0\u00a0'.repeat(n.livello)}{n.nome} ({LIVELLI_ORG[n.livello].toLowerCase()})</option>)}
    </select>
  );
}
