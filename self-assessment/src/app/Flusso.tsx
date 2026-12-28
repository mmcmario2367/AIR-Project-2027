/* Flowchart del processo a corsie: una corsia per ruolo, i passi nell'ordine in cui si svolgono.
   Disegnato in SVG con attributi espliciti, così il file scaricato si apre uguale ovunque. */
import { useEffect, useRef } from 'react';
import { FREQUENZE, fmt, mancanti, oreAnnue } from './calcoli';
import type { Processo } from './tipi';

const C = { verde: '#003324', verde2: '#045344', acqua: '#8fd7e7', acquaChiaro: '#d7f0f6', sabbia: '#e6e5e4', osso: '#fdfcfb', grafite: '#262626', grigio: '#6b6b6b' };
const FONT = 'Red Hat Display, Helvetica, Arial, sans-serif';
const ETI = 150, COL = 210, NW = 176, NH = 84, CORSIA = 118, TOP = 8;

const periodo: Record<string, string> = Object.fromEntries(FREQUENZE);
const righe = (t: string, max: number, n: number) => {
  const out: string[] = [];
  let r = '';
  for (const w of t.split(/\s+/)) {
    if ((r + ' ' + w).trim().length > max && r) { out.push(r); r = w; } else r = (r + ' ' + w).trim();
  }
  if (r) out.push(r);
  if (out.length > n) { out.length = n; out[n - 1] = out[n - 1].slice(0, max - 1).trimEnd() + '…'; }
  return out;
};
const estremo = (desc: string, chiave: string) => desc.split('\n').find(l => l.startsWith(chiave))?.slice(chiave.length).trim() ?? '';

export function Flusso({ p, selezionata, onSeleziona, compatto }: { p: Processo; selezionata?: string | null; onSeleziona?: (id: string) => void; compatto?: boolean }) {
  const svg = useRef<SVGSVGElement>(null), tela = useRef<HTMLDivElement>(null);
  // Durante la conversazione porta in vista l'ultimo passo aggiunto.
  useEffect(() => {
    if (compatto && tela.current) tela.current.scrollTo({ left: tela.current.scrollWidth, top: tela.current.scrollHeight, behavior: 'smooth' });
  }, [compatto, p.attivita.length]);
  const corsie: string[] = [];
  for (const a of p.attivita) { const k = a.chi.trim() || 'Ruolo da indicare'; if (!corsie.includes(k)) corsie.push(k); }
  if (!corsie.length) corsie.push('Ruolo da indicare');
  const ore = p.attivita.map(a => oreAnnue(a) ?? 0), max = Math.max(1, ...ore);
  const corsiaDi = (i: number) => corsie.indexOf(p.attivita[i]?.chi.trim() || 'Ruolo da indicare');
  const cx = (col: number) => ETI + 24 + col * COL;
  const cy = (lane: number) => TOP + lane * CORSIA + CORSIA / 2;
  const n = p.attivita.length;
  const larg = ETI + 24 + (n + 2) * COL - (COL - 60), alt = TOP * 2 + corsie.length * CORSIA;
  const avvio = estremo(p.descrizione, 'Parte quando:'), chiusura = estremo(p.descrizione, 'Si chiude:');
  const laneInizio = n ? corsiaDi(0) : 0, laneFine = n ? corsiaDi(n - 1) : 0;

  // punti di uscita e di entrata di ogni elemento della sequenza: inizio, passi, fine
  const punti = [
    { x: cx(0) + 22, y: cy(laneInizio), xin: cx(0) - 22 },
    ...p.attivita.map((_, i) => ({ x: cx(i + 1) + NW / 2, y: cy(corsiaDi(i)), xin: cx(i + 1) - NW / 2 })),
    { x: cx(n + 1) + 22, y: cy(laneFine), xin: cx(n + 1) - 22 },
  ];
  const frecce = punti.slice(1).map((b, i) => {
    const a = punti[i];
    if (a.y === b.y) return `M${a.x},${a.y} H${b.xin - 6}`;
    const mid = (a.x + b.xin) / 2;
    return `M${a.x},${a.y} H${mid} V${b.y} H${b.xin - 6}`;
  });

  const scarica = () => {
    if (!svg.current) return;
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(svg.current);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
    const l = document.createElement('a');
    l.href = url; l.download = `flowchart ${p.nome}.svg`.replace(/[\\/:*?"<>|]/g, '-'); l.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="sa-flusso">
      <div className="sa-flusso-tela" ref={tela}>
        <div className="sa-flusso-piano" style={{ width: larg }}>
        {/* Nomi delle corsie fissi a sinistra mentre il disegno scorre; l'SVG scaricato ha i suoi. */}
        <div className="sa-flusso-corsie" aria-hidden="true" style={{ width: ETI, paddingTop: TOP }}>
          {corsie.map(c => <div key={c} style={{ height: CORSIA }}>{c}</div>)}
        </div>
        <svg style={{ marginLeft: -ETI }} ref={svg} xmlns="http://www.w3.org/2000/svg" width={larg} height={alt} viewBox={`0 0 ${larg} ${alt}`} role="img" aria-label={`Flowchart del processo ${p.nome}: ${n} passi su ${corsie.length} ruoli`} fontFamily={FONT}>
          <defs>
            <marker id="sa-punta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={C.verde} /></marker>
          </defs>
          <rect x="0" y="0" width={larg} height={alt} fill="#ffffff" />
          {corsie.map((c, i) => (
            <g key={c}>
              <rect x="0" y={TOP + i * CORSIA} width={larg} height={CORSIA} fill={i % 2 ? '#ffffff' : C.osso} stroke={C.sabbia} />
              <rect x="0" y={TOP + i * CORSIA} width={ETI} height={CORSIA} fill={C.sabbia} />
              {righe(c, 18, 3).map((r, j, tutte) => (
                <text key={j} x="14" y={cy(i) + (j - (tutte.length - 1) / 2) * 16 + 5} fontSize="13" fontWeight="700" fill={C.verde}>{r}</text>
              ))}
            </g>
          ))}
          {frecce.map((d, i) => <path key={i} d={d} fill="none" stroke={C.verde} strokeWidth="1.6" markerEnd="url(#sa-punta)" />)}

          <g>
            <circle cx={cx(0)} cy={cy(laneInizio)} r="22" fill={C.verde} />
            <text x={cx(0)} y={cy(laneInizio) + 4} fontSize="11" fontWeight="700" fill={C.osso} textAnchor="middle">INIZIO</text>
            {avvio && righe(avvio, 22, 2).map((r, j) => <text key={j} x={cx(0)} y={cy(laneInizio) + 38 + j * 13} fontSize="10.5" fill={C.grigio} textAnchor="middle">{r}</text>)}
          </g>

          {p.attivita.map((a, i) => {
            const x = cx(i + 1) - NW / 2, y = cy(corsiaDi(i)) - NH / 2, sel = selezionata === a.id;
            const fondo = a.automazione === 'automatica' ? C.acqua : a.automazione === 'parziale' ? C.acquaChiaro : '#ffffff';
            const incompleta = mancanti(a).length > 0;
            const tempo = a.minuti != null ? `${fmt(a.minuti)} min` : '— min';
            const vol = a.volume != null && a.frequenza ? `${fmt(a.volume)} ${periodo[a.frequenza]}` : '— volte';
            const o = oreAnnue(a);
            return (
              <g key={a.id} role={onSeleziona ? 'button' : undefined} tabIndex={onSeleziona ? 0 : undefined} aria-label={`Passo ${i + 1}: ${a.nome || 'senza nome'}`} style={onSeleziona ? { cursor: 'pointer' } : undefined}
                onClick={() => onSeleziona?.(a.id)} onKeyDown={e => { if (onSeleziona && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSeleziona(a.id); } }}>
                <rect x={x} y={y} width={NW} height={NH} rx="6" fill={fondo} stroke={sel ? C.grafite : C.verde} strokeWidth={sel ? 3 : 1.5} strokeDasharray={incompleta ? '5 3' : undefined} />
                <text x={x + 10} y={y + 16} fontSize="10" fontWeight="700" fill={C.verde2}>{i + 1}</text>
                {righe(a.nome || 'Passo senza nome', 24, 2).map((r, j) => <text key={j} x={x + 24} y={y + 17 + j * 15} fontSize="12.5" fontWeight="700" fill={C.verde}>{r}</text>)}
                <text x={x + 10} y={y + 55} fontSize="11" fill={C.grafite}>{tempo}, {vol}</text>
                <text x={x + 10} y={y + 70} fontSize="11" fontWeight="700" fill={C.grafite}>{o != null ? `${fmt(o)} ore l’anno` : 'dati da completare'}</text>
                <rect x={x + 1} y={y + NH - 6} width={NW - 2} height="5" fill={C.sabbia} />
                {o != null && <rect x={x + 1} y={y + NH - 6} width={Math.max(3, (NW - 2) * (o / max))} height="5" fill={C.verde2} />}
              </g>
            );
          })}

          <g>
            <circle cx={cx(n + 1)} cy={cy(laneFine)} r="22" fill="#ffffff" stroke={C.verde} strokeWidth="4" />
            <text x={cx(n + 1)} y={cy(laneFine) + 4} fontSize="11" fontWeight="700" fill={C.verde} textAnchor="middle">FINE</text>
            {chiusura && righe(chiusura, 22, 2).map((r, j) => <text key={j} x={cx(n + 1)} y={cy(laneFine) + 38 + j * 13} fontSize="10.5" fill={C.grigio} textAnchor="middle">{r}</text>)}
          </g>
        </svg>
        </div>
      </div>
      {!compatto && (
        <div className="sa-flusso-legenda">
          <span><i style={{ background: '#fff' }} />a mano</span>
          <span><i style={{ background: C.acquaChiaro }} />in parte automatico</span>
          <span><i style={{ background: C.acqua }} />automatico</span>
          <span><i className="tratteggio" />dati da completare</span>
          <span><i className="barra" />peso in ore l’anno</span>
          {n > 0 && <button type="button" className="hub-row-btn ghost" onClick={scarica}>Scarica il flowchart</button>}
        </div>
      )}
    </div>
  );
}
