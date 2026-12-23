'use client';

import { useMemo } from 'react';

// Every film in the projects theatre gets its own "screen": a colour, a genre
// line, a screen format (IMAX or CinemaScope bars) and an animated backdrop that
// hints at what the project is about. Backdrops are pure SVG/CSS — no assets.

export type ArtKind =
  | 'blinds' | 'stream' | 'helix' | 'neural' | 'lattice' | 'wave'
  | 'dag' | 'wire' | 'radar' | 'table' | 'hex' | 'automata';
export type Format = 'IMAX' | 'SCOPE' | 'SCREENX' | 'FOURDX' | 'DOLBY' | 'INFINITY';

export interface Theme { accent: string; genre: string; format: Format; art: ArtKind }

export const DEFAULT_THEME: Theme = { accent: '#00ff41', genre: 'An original feature', format: 'IMAX', art: 'stream' };

export const THEMES: Record<number, Theme> = {
  1:   { accent: '#e6b422', genre: 'A courtroom thriller',          format: 'SCOPE',    art: 'blinds' },
  4:   { accent: '#22d3ee', genre: 'A data-stream odyssey',         format: 'IMAX',     art: 'stream' },
  5:   { accent: '#ff5c9a', genre: 'A bio sci-fi',                  format: 'INFINITY', art: 'helix' },
  101: { accent: '#a78bfa', genre: 'A medical epic',                 format: 'DOLBY',    art: 'neural' },
  102: { accent: '#ff9f43', genre: 'A materials-science mystery',   format: 'SCOPE',    art: 'lattice' },
  103: { accent: '#4f8cff', genre: 'A time-bending chronicle',      format: 'SCREENX',  art: 'wave' },
  104: { accent: '#a3e635', genre: 'A probability noir',            format: 'DOLBY',    art: 'dag' },
  108: { accent: '#e879f9', genre: 'A diagnostic drama',            format: 'SCOPE',    art: 'radar' },
  109: { accent: '#818cf8', genre: 'A tale of twin minds',          format: 'IMAX',     art: 'wire' },
  110: { accent: '#fde047', genre: 'A power-grid thriller',         format: 'SCREENX',  art: 'hex' },
  111: { accent: '#ff7a59', genre: 'A heat-wave heist',             format: 'FOURDX',   art: 'lattice' },
  112: { accent: '#38bdf8', genre: 'A voice-of-hope drama',         format: 'DOLBY',    art: 'wave' },
  113: { accent: '#fda4af', genre: 'A near-miss road noir',         format: 'INFINITY', art: 'helix' },
  114: { accent: '#86efac', genre: 'A rehearsal-room comedy',       format: 'SCOPE',    art: 'blinds' },
  2:   { accent: '#fb7185', genre: 'A design drama',                format: 'IMAX',     art: 'wire' },
  3:   { accent: '#4ade80', genre: 'A food-safety thriller',        format: 'FOURDX',   art: 'radar' },
  105: { accent: '#2dd4bf', genre: 'A bidding-war drama',              format: 'SCREENX',  art: 'table' },
  106: { accent: '#ff4d4d', genre: 'A cyber heist',                 format: 'FOURDX',   art: 'hex' },
  107: { accent: '#cbd5e1', genre: 'A silent-sketch fable',      format: 'INFINITY', art: 'automata' },
};

// Everything the UI says about a screen format
export interface FormatInfo {
  name: string;        // big title on the opening card
  ratio: number;       // aspect ratio of the screen on the page
  short: string;       // little badge on the screen
  label: string;       // studio-card line
  tag: string;         // opening-card sub line
  credit: [string, string]; // end-credits role + value
}
export const FORMAT_INFO: Record<Format, FormatInfo> = {
  IMAX:     { name: 'IMAX',            ratio: 1.43, short: 'IMAX · 1.43',       label: 'Filmed for IMAX · 1.43:1',            tag: '1.43 : 1 · the big screen',          credit: ['Presented in', 'IMAX · 1.43:1'] },
  SCOPE:    { name: 'CINEMASCOPE',     ratio: 2.39, short: 'SCOPE · 2.39',      label: 'In CinemaScope · 2.39:1',             tag: '2.39 : 1 · widescreen',              credit: ['Shot in', 'CinemaScope · 2.39:1'] },
  SCREENX:  { name: 'SCREENX',         ratio: 2.9,  short: 'SCREENX · 270°',    label: 'In ScreenX · 270° wraparound',        tag: '270° · three screens, one picture',  credit: ['Presented in', 'ScreenX · 270°'] },
  FOURDX:   { name: '4DX',             ratio: 1.78, short: '4DX · MOTION',      label: 'In 4DX · motion & effects',           tag: 'motion · wind · rain · fog',         credit: ['Experienced in', '4DX · motion seats'] },
  DOLBY:    { name: 'DOLBY CINEMA',    ratio: 2.0,  short: 'DOLBY · ATMOS',     label: 'In Dolby Cinema · Vision + Atmos',    tag: 'vision + atmos · sound that moves',  credit: ['Mixed in', 'Dolby Atmos'] },
  INFINITY: { name: 'INFINITY VISION', ratio: 2.1,  short: 'INFINITY · CURVED', label: 'In Infinity Vision · curved dome',    tag: 'the curved dome · edge to edge',     credit: ['Projected in', 'Infinity Vision'] },
};
export const FORMAT_LABEL = Object.fromEntries(Object.entries(FORMAT_INFO).map(([k, v]) => [k, v.label])) as Record<Format, string>;

const hexA = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CSS = `
  @keyframes ta-bgx { to { background-position: 120px 0; } }
  @keyframes ta-bgxy { to { background-position: 90px 90px; } }
  @keyframes ta-dash { to { stroke-dashoffset: -400; } }
  @keyframes ta-slide { to { transform: translateX(-800px); } }
  @keyframes ta-slide2 { to { transform: translateX(-1600px); } }
  @keyframes ta-pulse { 0%, 100% { opacity: 0.25; transform: scale(1); } 50% { opacity: 1; transform: scale(1.5); } }
  @keyframes ta-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-18px); } }
  @keyframes ta-spin { to { transform: rotate(360deg); } }
  @keyframes ta-scan { from { transform: translateY(-10%); } to { transform: translateY(1000%); } }
  @keyframes ta-fall { from { transform: translateY(-110%); } to { transform: translateY(260%); } }
  @keyframes ta-tape { 0%, 100% { background: transparent; } 50% { background: var(--ta-c); } }
  @media (prefers-reduced-motion: reduce) { .ta-root * { animation: none !important; } }
`;

function Svg({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style={{ position: 'absolute', inset: 0, ...style }}>
      {children}
    </svg>
  );
}

function Blinds({ c }: { c: string }) {
  return (
    <>
      <div style={{
        position: 'absolute', inset: '-10%',
        background: `repeating-linear-gradient(100deg, transparent 0 70px, ${hexA(c, 0.17)} 70px 120px)`,
        animation: 'ta-bgx 26s linear infinite',
      }} />
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 50% -12%, ${hexA(c, 0.32)}, transparent 62%)` }} />
    </>
  );
}

function Stream({ c }: { c: string }) {
  const lines = useMemo(() => Array.from({ length: 10 }, (_, i) => {
    const y = 90 + i * 80, a = (i % 2 ? 1 : -1) * (40 + (i * 13) % 50);
    return { d: `M -50 ${y} C 400 ${y + a}, 1000 ${y - a}, 1650 ${y}`, dur: 7 + (i % 4) * 2, i };
  }), []);
  return (
    <Svg>
      {lines.map(l => (
        <path key={l.i} d={l.d} fill="none" stroke={hexA(c, 0.55)} strokeWidth={2} strokeDasharray="14 36"
          style={{ animation: `ta-dash ${l.dur}s linear infinite` }} />
      ))}
      {lines.map(l => (
        <circle key={`n${l.i}`} cx={200 + (l.i * 157) % 1200} cy={90 + l.i * 80} r={6} fill={c}
          style={{ transformOrigin: 'center', transformBox: 'fill-box', animation: `ta-pulse ${2 + (l.i % 3)}s ease-in-out ${l.i * 0.3}s infinite` }} />
      ))}
    </Svg>
  );
}

function Helix({ c }: { c: string }) {
  const { a, b, rungs } = useMemo(() => {
    const pa: string[] = [], pb: string[] = [], r: [number, number, number][] = [];
    for (let x = 0; x <= 3200; x += 20) {
      const y1 = 450 + Math.sin((x / 400) * Math.PI * 2) * 170;
      const y2 = 450 - Math.sin((x / 400) * Math.PI * 2) * 170;
      pa.push(`${x},${y1.toFixed(1)}`); pb.push(`${x},${y2.toFixed(1)}`);
      if (x % 80 === 0) r.push([x, y1, y2]);
    }
    return { a: pa.join(' '), b: pb.join(' '), rungs: r };
  }, []);
  return (
    <Svg>
      <g style={{ animation: 'ta-slide 14s linear infinite' }}>
        {rungs.map(([x, y1, y2]) => <line key={x} x1={x} y1={y1} x2={x} y2={y2} stroke={hexA(c, 0.28)} strokeWidth={2} />)}
        <polyline points={a} fill="none" stroke={hexA(c, 0.8)} strokeWidth={4} />
        <polyline points={b} fill="none" stroke={hexA('#ffffff', 0.4)} strokeWidth={4} />
      </g>
    </Svg>
  );
}

function Neural({ c }: { c: string }) {
  const { cols, edges } = useMemo(() => {
    const counts = [4, 7, 8, 7, 5, 3];
    const cs = counts.map((n, ci) => Array.from({ length: n }, (_, ri) => ({ x: 170 + ci * 252, y: 450 + (ri - (n - 1) / 2) * 96, ci, ri })));
    const es: [number, number, number, number][] = [];
    for (let i = 0; i < cs.length - 1; i++) cs[i].forEach(p => cs[i + 1].forEach(q => es.push([p.x, p.y, q.x, q.y])));
    return { cols: cs, edges: es };
  }, []);
  return (
    <Svg>
      {edges.map((e, i) => <line key={i} x1={e[0]} y1={e[1]} x2={e[2]} y2={e[3]} stroke={hexA(c, 0.1)} strokeWidth={1} />)}
      {cols.flat().map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={9} fill={c}
          style={{ transformOrigin: 'center', transformBox: 'fill-box', animation: `ta-pulse 3.2s ease-in-out ${p.ci * 0.45 + p.ri * 0.12}s infinite` }} />
      ))}
    </Svg>
  );
}

function Lattice({ c }: { c: string }) {
  return (
    <div style={{
      position: 'absolute', inset: '-25%', transform: 'rotate(-14deg)',
      backgroundImage: `radial-gradient(circle, ${hexA(c, 0.9)} 0 4px, transparent 5px),
        linear-gradient(${hexA(c, 0.2)} 1px, transparent 1px), linear-gradient(90deg, ${hexA(c, 0.2)} 1px, transparent 1px)`,
      backgroundSize: '90px 90px', animation: 'ta-bgxy 14s linear infinite',
    }} />
  );
}

function Wave({ c }: { c: string }) {
  const { pts, anomalies } = useMemo(() => {
    const r = rng(7), arr: string[] = [], an: [number, number][] = [];
    let y = 450;
    for (let x = 0; x <= 1600; x += 16) {
      y += (r() - 0.5) * 70 + (450 - y) * 0.05;
      const yy = y + Math.sin(x / 90) * 40;
      arr.push(`${x},${yy.toFixed(1)}`);
      if (x > 0 && x % 400 === 0) an.push([x, yy]);
    }
    return { pts: arr, anomalies: an };
  }, []);
  const poly = [...pts, ...pts.map(p => { const [x, y] = p.split(','); return `${Number(x) + 1600},${y}`; })].join(' ');
  return (
    <Svg>
      {[150, 300, 450, 600, 750].map(y => <line key={y} x1={0} x2={1600} y1={y} y2={y} stroke={hexA(c, 0.08)} />)}
      <g style={{ animation: 'ta-slide2 18s linear infinite' }}>
        <polyline points={poly} fill="none" stroke={hexA(c, 0.85)} strokeWidth={3} />
        {[0, 1600].flatMap(o => anomalies.map(([x, y]) => (
          <circle key={`${o}-${x}`} cx={x + o} cy={y} r={12} fill="none" stroke="#ff4d4d" strokeWidth={3} />
        )))}
      </g>
    </Svg>
  );
}

function Dag({ c }: { c: string }) {
  const N: [number, number][] = [[300, 210], [720, 150], [1150, 230], [520, 450], [940, 430], [1330, 520], [720, 720], [1130, 700]];
  const E: [number, number][] = [[0, 3], [1, 3], [1, 4], [2, 4], [2, 5], [3, 6], [4, 6], [4, 7], [5, 7]];
  return (
    <Svg>
      <defs>
        <marker id="ta-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill={hexA(c, 0.7)} />
        </marker>
      </defs>
      {E.map(([a, b], i) => (
        <line key={i} x1={N[a][0]} y1={N[a][1]} x2={N[b][0]} y2={N[b][1]} stroke={hexA(c, 0.5)} strokeWidth={2.5}
          strokeDasharray="10 14" markerEnd="url(#ta-arrow)" style={{ animation: `ta-dash ${6 + (i % 3)}s linear infinite` }} />
      ))}
      {N.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={34} fill="#02050a" stroke={c} strokeWidth={3} />
          <text x={x} y={y + 9} textAnchor="middle" fontSize={26} fill={c} fontFamily="ui-monospace, monospace">{'ABCDEFGH'[i]}</text>
        </g>
      ))}
    </Svg>
  );
}

function Wire({ c }: { c: string }) {
  const win = (l: string, t: string, w: string, h: string, d: number) => (
    <div key={l + t} style={{
      position: 'absolute', left: l, top: t, width: w, height: h, border: `2px solid ${hexA(c, 0.4)}`, borderRadius: 14,
      background: hexA(c, 0.04), animation: `ta-float ${7 + d}s ease-in-out ${d}s infinite`,
    }}>
      <div style={{ height: 28, borderBottom: `2px solid ${hexA(c, 0.3)}`, display: 'flex', gap: 6, alignItems: 'center', paddingLeft: 12 }}>
        {[0, 1, 2].map(i => <span key={i} style={{ width: 8, height: 8, borderRadius: '50%', background: hexA(c, 0.6) }} />)}
      </div>
      <div style={{ padding: 14, display: 'grid', gap: 10 }}>
        {[80, 55, 70, 40].map((p, i) => <div key={i} style={{ width: `${p}%`, height: 10, borderRadius: 5, background: hexA(c, i === 0 ? 0.5 : 0.22) }} />)}
      </div>
    </div>
  );
  return <>{win('4%', '14%', '34%', '40%', 0)}{win('58%', '10%', '36%', '34%', 2)}{win('46%', '56%', '40%', '34%', 4)}{win('6%', '64%', '28%', '26%', 1)}</>;
}

function Radar({ c }: { c: string }) {
  const blips = useMemo(() => { const r = rng(3); return Array.from({ length: 7 }, () => ({ a: r() * Math.PI * 2, d: 0.2 + r() * 0.75, t: r() * 5 })); }, []);
  return (
    <div style={{ position: 'absolute', left: '50%', top: '50%', width: 'min(120vh, 90vw)', aspectRatio: '1', transform: 'translate(-50%, -50%)' }}>
      {[1, 0.75, 0.5, 0.25].map(s => (
        <div key={s} style={{ position: 'absolute', inset: `${(1 - s) * 50}%`, borderRadius: '50%', border: `1.5px solid ${hexA(c, 0.28)}` }} />
      ))}
      <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: `conic-gradient(from 0deg, ${hexA(c, 0.42)}, transparent 22%)`, animation: 'ta-spin 6s linear infinite' }} />
      {blips.map((b, i) => (
        <span key={i} style={{
          position: 'absolute', left: `${50 + Math.cos(b.a) * b.d * 50}%`, top: `${50 + Math.sin(b.a) * b.d * 50}%`,
          width: 12, height: 12, borderRadius: '50%', background: c, animation: `ta-pulse 3s ease-in-out ${b.t}s infinite`,
        }} />
      ))}
    </div>
  );
}

function Table({ c }: { c: string }) {
  return (
    <>
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: `linear-gradient(${hexA(c, 0.16)} 1px, transparent 1px), linear-gradient(90deg, ${hexA(c, 0.16)} 1px, transparent 1px)`,
        backgroundSize: '160px 56px',
      }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 56, background: hexA(c, 0.12), borderTop: `2px solid ${hexA(c, 0.5)}`, borderBottom: `2px solid ${hexA(c, 0.5)}`, animation: 'ta-scan 9s linear infinite' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 56, background: hexA(c, 0.07), animation: 'ta-scan 13s linear -5s infinite' }} />
    </>
  );
}

function Hex({ c }: { c: string }) {
  const cols = useMemo(() => {
    const r = rng(11);
    return Array.from({ length: 30 }, (_, i) => ({
      left: `${(i / 30) * 100}%`, dur: 8 + r() * 9, delay: -r() * 14,
      text: Array.from({ length: 26 }, () => Math.floor(r() * 256).toString(16).padStart(2, '0').toUpperCase()).join('\n'),
    }));
  }, []);
  return (
    <>
      {cols.map((k, i) => (
        <div key={i} style={{
          position: 'absolute', left: k.left, top: 0, height: '100%', width: '3.3%', overflow: 'hidden',
        }}>
          <pre style={{
            margin: 0, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 15, lineHeight: '19px', color: hexA(c, 0.6),
            textAlign: 'center', animation: `ta-fall ${k.dur}s linear ${k.delay}s infinite`,
          }}>{k.text}</pre>
        </div>
      ))}
    </>
  );
}

function Automata({ c }: { c: string }) {
  const cx = 800, cy = 400, R = 270;
  const S = Array.from({ length: 6 }, (_, i) => [cx + Math.cos((i / 6) * Math.PI * 2 - Math.PI / 2) * R, cy + Math.sin((i / 6) * Math.PI * 2 - Math.PI / 2) * R * 0.78]);
  const tape = 'aabba$bab';
  return (
    <>
      <Svg>
        <defs>
          <marker id="ta-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0L10 5L0 10z" fill={hexA(c, 0.75)} />
          </marker>
        </defs>
        {S.map((p, i) => {
          const q = S[(i + 1) % 6];
          const mx = (p[0] + q[0]) / 2 + (p[0] - cx) * 0.18, my = (p[1] + q[1]) / 2 + (p[1] - cy) * 0.18;
          return <path key={i} d={`M ${p[0]} ${p[1]} Q ${mx} ${my} ${q[0]} ${q[1]}`} fill="none" stroke={hexA(c, 0.55)} strokeWidth={2.5}
            strokeDasharray="10 14" markerEnd="url(#ta-arrow2)" style={{ animation: `ta-dash ${7 + i}s linear infinite` }} />;
        })}
        {S.map((p, i) => (
          <g key={i}>
            <circle cx={p[0]} cy={p[1]} r={38} fill="#02050a" stroke={c} strokeWidth={3} />
            {i === 5 && <circle cx={p[0]} cy={p[1]} r={46} fill="none" stroke={c} strokeWidth={2} />}
            <text x={p[0]} y={p[1] + 9} textAnchor="middle" fontSize={26} fill={c} fontFamily="ui-monospace, monospace">q{i}</text>
          </g>
        ))}
      </Svg>
      <div style={{ position: 'absolute', left: '50%', bottom: '9%', transform: 'translateX(-50%)', display: 'flex', ['--ta-c' as string]: hexA(c, 0.35) }}>
        {tape.split('').map((ch, i) => (
          <span key={i} style={{
            width: 46, height: 46, display: 'grid', placeItems: 'center', border: `2px solid ${hexA(c, 0.5)}`, marginLeft: -2,
            fontFamily: 'ui-monospace, monospace', color: c, animation: `ta-tape 4.5s steps(1) ${i * 0.5}s infinite`,
          }}>{ch}</span>
        ))}
      </div>
    </>
  );
}

const ART: Record<ArtKind, (p: { c: string }) => React.JSX.Element> = {
  blinds: Blinds, stream: Stream, helix: Helix, neural: Neural, lattice: Lattice, wave: Wave,
  dag: Dag, wire: Wire, radar: Radar, table: Table, hex: Hex, automata: Automata,
};

export default function TheatreArt({ kind, accent }: { kind: ArtKind; accent: string }) {
  const Piece = ART[kind];
  return (
    <div
      className="ta-root"
      aria-hidden
      style={{
        position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', opacity: 0.55,
        // keep the middle calm so the words stay readable
        maskImage: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.1) 0%, #000 80%)',
        WebkitMaskImage: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.1) 0%, #000 80%)',
      }}
    >
      <style>{CSS}</style>
      <Piece c={accent} />
    </div>
  );
}
