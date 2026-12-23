'use client';

import { motion, useInView } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { FaGithub, FaRobot, FaCode } from 'react-icons/fa';
import TheatreArt, { THEMES, DEFAULT_THEME, FORMAT_INFO } from './TheatreArt';
import CurvedScreen from './CurvedScreen';
import type { Project } from './Projects';

// The Projects section as a multiplex: every project is its own cinema screen.
// Screens take the shape of their format (IMAX is tall, CinemaScope is wide), sit
// behind curtains that part as you scroll to them, and play a live preview of the
// project's themed backdrop. Click a screen to open the theatre on that film.

const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const hexA = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, '0');
const two = (n: number) => String(n).padStart(2, '0');

function ScreenTile({ p, no, onOpen }: { p: Project; no: number; onOpen: () => void }) {
  const th = THEMES[p.id] ?? DEFAULT_THEME;
  const c = th.accent;
  const fmt = th.format;
  const info = FORMAT_INFO[fmt];
  const ratio = info.ratio;
  // each format has its own screen shape; the labels sit further in on the curved ones
  const surfaceShape: React.CSSProperties =
    fmt === 'INFINITY' ? { borderRadius: '30% / 50%' }
    : fmt === 'SCREENX' ? {}   // the wraparound wall draws its own panels
    : { borderRadius: 8 };
  const inset = fmt === 'INFINITY' ? '17%' : fmt === 'SCREENX' ? '25%' : '9.5%';
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.3 });   // the live art only runs while the screen is on view
  const [seen, setSeen] = useState(false);
  const [hot, setHot] = useState(false);
  useEffect(() => { if (inView) setSeen(true); }, [inView]);

  // Curtain width, per side: closed until the screen comes into view, then parted; wide open on hover
  const curtain = !seen ? 50.5 : hot ? 2 : 7.5;
  const velvet = (side: 'left' | 'right'): React.CSSProperties => ({
    position: 'absolute', top: 0, bottom: 0, [side]: 0, zIndex: 3, pointerEvents: 'none',
    backgroundColor: '#090c11',
    backgroundImage: `repeating-linear-gradient(90deg, rgba(0,0,0,0.55) 0 6px, transparent 6px 15px),
      linear-gradient(${side === 'left' ? 90 : 270}deg, ${hexA(c, 0.5)}, ${hexA(c, 0.14)})`,
    [side === 'left' ? 'borderRight' : 'borderLeft']: `1px solid ${hexA(c, 0.55)}`,
    boxShadow: `inset 0 0 18px rgba(0,0,0,0.6)`,
  });

  return (
    <div ref={ref} style={{ width: `min(100%, calc(var(--sh) * ${ratio}))`, flex: '0 0 auto' }}>
      <motion.button
        type="button"
        onClick={onOpen}
        onMouseEnter={() => setHot(true)} onMouseLeave={() => setHot(false)}
        onFocus={() => setHot(true)} onBlur={() => setHot(false)}
        aria-label={`Open screen ${no}: ${p.name}. ${th.genre}. Plays as a film in the theatre.`}
        initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        style={{
          position: 'relative', display: 'block', width: '100%', aspectRatio: String(ratio), padding: 0, cursor: 'pointer',
          background: 'none', border: 'none', borderRadius: 8,
          transform: hot ? 'translateY(-5px) scale(1.015)' : 'none', transition: 'transform 0.3s',
          filter: `drop-shadow(0 0 ${hot ? 26 : 14}px ${hexA(c, hot ? 0.5 : 0.26)})`,
        }}
      >
        {/* The screen itself, in a bezel */}
        <span className={fmt === 'FOURDX' && hot ? 'ps-shake' : undefined} style={fmt === 'SCREENX' ? { position: 'absolute', inset: 0 } : {
          position: 'absolute', inset: 0, overflow: 'hidden', backgroundColor: '#02050a', ...surfaceShape,
          border: `3px solid #1b232d`, boxShadow: `0 0 0 1px ${hexA(c, 0.5)}, inset 0 0 60px ${hexA(c, 0.18)}`,
          backgroundImage: `radial-gradient(ellipse at 50% 0%, ${hexA(c, 0.28)}, transparent 65%)`,
        }}>
          {fmt === 'SCREENX'
            ? <CurvedScreen accent={c} angle={20} side={2} center={0.38} depth={64} style={{ top: '7%', bottom: '7%' }}
                render={() => (inView ? <><div style={{ position: 'absolute', inset: 0, backgroundImage: `radial-gradient(ellipse at 50% 0%, ${hexA(c, 0.3)}, transparent 70%)` }} /><TheatreArt kind={th.art} accent={c} /></> : null)} />
            : inView && <TheatreArt kind={th.art} accent={c} />}
          <span style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 11%' }}>
            <span style={{ fontWeight: 900, lineHeight: 1.08, color: '#fff', fontSize: 'clamp(1.05rem, 2.1vw, 1.65rem)', textShadow: `0 0 22px ${hexA(c, 0.7)}, 0 2px 10px rgba(0,0,0,0.8)` }}>
              {p.name}
            </span>
            <span style={{ marginTop: 8, fontFamily: mono, fontSize: '0.58rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: c, textShadow: '0 1px 6px rgba(0,0,0,0.9)' }}>
              {th.genre}
            </span>
          </span>
          <span style={{ position: 'absolute', left: inset, top: 'calc(9% + 7px)', zIndex: 2, fontFamily: mono, fontSize: '0.56rem', letterSpacing: '0.22em', color: hexA('#ffffff', 0.7) }}>
            SCREEN {two(no)}
          </span>
          <span style={{
            position: 'absolute', right: inset, bottom: 10, zIndex: 2, fontFamily: mono, fontSize: '0.58rem', letterSpacing: '0.2em', textTransform: 'uppercase',
            color: hot ? c : hexA('#ffffff', 0.55), transition: 'color 0.25s',
          }}>
            ▶ Play film
          </span>
          <span style={{ position: 'absolute', left: inset, bottom: 10, zIndex: 2, fontFamily: mono, fontSize: '0.54rem', letterSpacing: '0.2em', color: hexA('#ffffff', 0.45) }}>
            {info.short}
          </span>
          {fmt === 'DOLBY' && (
            <span style={{ position: 'absolute', right: inset, top: 'calc(9% + 7px)', zIndex: 2, fontFamily: mono, fontSize: '0.54rem', letterSpacing: '0.2em', color: c }}>
              ◖◗ ATMOS
            </span>
          )}
          {fmt === 'FOURDX' && hot && (
            <span aria-hidden style={{
              position: 'absolute', inset: 0, zIndex: 1, opacity: 0.28, pointerEvents: 'none',
              backgroundImage: 'repeating-linear-gradient(105deg, rgba(255,255,255,0.5) 0 1px, transparent 1px 16px)', backgroundSize: '80px 260px',
              animation: 'ps-rain 0.6s linear infinite',
            }} />
          )}
        </span>

        {/* Valance + curtains */}
        <span style={{
          position: 'absolute', left: -2, right: -2, top: -2, height: '9%', zIndex: 4, borderRadius: '8px 8px 0 0', pointerEvents: 'none',
          backgroundColor: '#090c11',
          backgroundImage: `repeating-linear-gradient(90deg, rgba(0,0,0,0.5) 0 6px, transparent 6px 15px), linear-gradient(180deg, ${hexA(c, 0.5)}, ${hexA(c, 0.16)})`,
          borderBottom: `1px solid ${hexA(c, 0.7)}`,
        }} />
        <motion.span animate={{ width: `${curtain}%` }} transition={{ duration: seen ? 1.3 : 0, ease: [0.22, 1, 0.36, 1] }} style={velvet('left')} />
        <motion.span animate={{ width: `${curtain}%` }} transition={{ duration: seen ? 1.3 : 0, ease: [0.22, 1, 0.36, 1] }} style={velvet('right')} />
      </motion.button>

      {/* Under the screen: plaque, code link, and a row of seats */}
      <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontFamily: mono, fontSize: '0.6rem', letterSpacing: '0.16em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          <span style={{ color: c }}>●</span> {p.language}
        </span>
        <a
          href={p.github_url} target="_blank" rel="noopener noreferrer" aria-label={`${p.name} on GitHub`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: mono, fontSize: '0.6rem', letterSpacing: '0.14em', color: 'var(--text-muted)', textDecoration: 'none', textTransform: 'uppercase' }}
        >
          <FaGithub size={12} /> Code
        </a>
      </div>
      <div aria-hidden style={{ marginTop: 8, display: 'flex', justifyContent: 'center', gap: 5 }}>
        {Array.from({ length: 11 }, (_, i) => (
          <span key={i} className={fmt === 'FOURDX' && hot ? 'ps-shake' : undefined} style={{ width: 9, height: 7, borderRadius: '3px 3px 1px 1px', background: hexA(c, i % 4 === 0 ? 0.32 : 0.16) }} />
        ))}
      </div>
    </div>
  );
}

const SHELVES: { shelf: Project['shelf']; label: string; icon: React.ElementType }[] = [
  { shelf: 'ai', label: 'AI & Machine Learning', icon: FaRobot },
  { shelf: 'other', label: 'Web, Tools & CS', icon: FaCode },
];

export default function ProjectScreens({ projects, onOpen }: { projects: Project[]; onOpen: (index: number) => void }) {
  return (
    <div style={{ ['--sh' as string]: 'clamp(168px, 19vw, 232px)' }}>
      <style>{`
        @keyframes ps-shake { 0%, 100% { transform: translate(0, 0); } 20% { transform: translate(-1.5px, 1px); } 40% { transform: translate(1.5px, -1px); } 60% { transform: translate(-1px, -1.5px); } 80% { transform: translate(1px, 1.5px); } }
        @keyframes ps-rain { from { background-position: 0 0; } to { background-position: -80px 260px; } }
        .ps-shake { animation: ps-shake 0.16s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .ps-shake { animation: none; } }
      `}</style>
      {SHELVES.map(({ shelf, label, icon: Icon }) => {
        const group = projects.map((p, i) => ({ p, i })).filter(x => x.p.shelf === shelf);
        return (
          <div key={shelf} style={{ marginBottom: 'clamp(40px, 6vw, 72px)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 26, fontFamily: mono, fontSize: '0.72rem', letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--color-primary)' }}>
              <Icon size={14} /> {label}
              <span style={{ color: 'var(--text-muted)' }}>· {group.length} screens</span>
              <span style={{ flex: 1, height: 1, background: 'linear-gradient(90deg, rgba(var(--color-primary-rgb), 0.4), transparent)' }} />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'clamp(28px, 4vw, 46px) clamp(22px, 3.4vw, 44px)', justifyContent: 'center', alignItems: 'flex-start' }}>
              {group.map(({ p, i }) => (
                <ScreenTile key={p.id} p={p} no={i + 1} onOpen={() => onOpen(i)} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
