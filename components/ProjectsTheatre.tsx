'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaGithub } from 'react-icons/fa';
import { cinema, BAR_S, BEAT_S } from '@/lib/cinemaAudio';
import { useTheatre } from './TheatreContext';
import type { Project } from './Projects';
import CurvedScreen from './CurvedScreen';
import TheatreArt, { THEMES, DEFAULT_THEME, FORMAT_INFO, FORMAT_LABEL, type Format, type Theme } from './TheatreArt';

// ── "View as a theatre": every project plays as its own short film ──────────
// studio card → title slam + logline → one scene per bullet → end credits.
// The whole screening is time-driven (one clock), so pause / skip / jump work.

// Pacing: scenes and the title card are timed by how much there is to read
// (~230 wpm plus the reveal), then rounded UP to whole bars of the song (110 BPM,
// 4 beats = 2.18 s) so every cut lands on a bar line of the music.
const BAR_MS = BAR_S * 1000;
const bars = (ms: number, min: number) => Math.max(min, Math.ceil(ms / BAR_MS)) * BAR_MS;
const ENDCARD = 5 * BAR_MS; // long enough for the credits to roll
// The old card fades out for EXIT_S before the next one mounts, so the film clock runs
// that far ahead of the music: the new card then appears right on the bar line.
const EXIT_S = 0.14;
const LEAD_MS = EXIT_S * 1000 + 70; // +70 ms for React commit + first painted frame
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const sceneMs = (text: string) => clamp(3200 + words(text) * 260, 5000, 9500);
const titleMs = (desc: string) => clamp(2800 + words(desc) * 260, 5400, 9000);
// Each film has its own screen shape: IMAX (tall, thin bars) or CinemaScope (wide, thick bars)
const BAR_FOR: Record<Format, string> = {
  IMAX: 'clamp(54px, 7.5vh, 74px)',        // tall frame, thin bars
  SCOPE: 'clamp(70px, 14vh, 128px)',       // widescreen, thick bars
  SCREENX: 'clamp(60px, 9vh, 88px)',
  FOURDX: 'clamp(54px, 7.5vh, 74px)',
  DOLBY: 'clamp(62px, 11vh, 100px)',
  INFINITY: 'clamp(66px, 12vh, 112px)',
};
const ACRONYMS = new Set(['ai', 'nlp', 'rag', 'llm', 'cnn', 'pgm', 'sql', 'iot', 'dbms']);
const niceTopic = (t: string) =>
  t.split('-').map(w => (ACRONYMS.has(w) ? w.toUpperCase() : w === 'pytorch' ? 'PyTorch' : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
const themeOf = (p: Project): Theme => THEMES[p.id] ?? DEFAULT_THEME;


type PhaseKind = 'studio' | 'title' | 'scene' | 'end';
interface Phase { kind: PhaseKind; start: number; dur: number; n: number }

function buildTimeline(p: Project) {
  const phases: Phase[] = [];
  let t = 0;
  const push = (kind: PhaseKind, dur: number, n = 0) => { phases.push({ kind, start: t, dur, n }); t += dur; };
  push('studio', BAR_MS);
  push('title', bars(titleMs(p.description), 3));
  p.bullets.slice(0, 5).forEach((b, i) => push('scene', bars(sceneMs(b), 3), i));
  push('end', ENDCARD);
  return { phases, total: t };
}

export function screeningMinutes(projects: Project[]) {
  const ms = projects.reduce((s, p) => s + buildTimeline(p).total, 0);
  return Math.max(1, Math.round(ms / 60000));
}

const hexA = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, '0');
const two = (n: number) => String(n).padStart(2, '0');
const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const CSS = `
  @keyframes tb-grain {
    0% { transform: translate(0,0); } 20% { transform: translate(-6%,-9%); } 40% { transform: translate(7%,4%); }
    60% { transform: translate(-3%,8%); } 80% { transform: translate(5%,-6%); } 100% { transform: translate(0,0); }
  }
  .tb-grain {
    position: absolute; inset: -50%; width: 200%; height: 200%; pointer-events: none;
    opacity: 0.07; mix-blend-mode: screen;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
    animation: tb-grain 0.8s steps(1) infinite;
  }
  @keyframes tb-zoom { from { transform: scale(1); } to { transform: scale(1.14); } }
  @keyframes tb-sweep { 0% { transform: translateX(-60%) skewX(-18deg); opacity: 0; } 15% { opacity: 1; } 100% { transform: translateX(160%) skewX(-18deg); opacity: 0; } }
  @keyframes tb-next { from { transform: scaleX(1); } to { transform: scaleX(0); } }
  @keyframes tb-roll { from { transform: translateY(var(--ch)); } to { transform: translateY(-100%); } }
  @keyframes tb-blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
  .tb-btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    min-width: 38px; height: 38px; padding: 0 12px; border-radius: 999px; cursor: pointer;
    font-family: ${mono}; font-size: 0.66rem; letter-spacing: 0.14em; text-transform: uppercase;
    color: #cfe3d6; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.14);
    transition: background 0.2s, border-color 0.2s, color 0.2s;
  }
  .tb-btn:hover { background: rgba(255,255,255,0.12); border-color: rgba(255,255,255,0.35); color: #fff; }
  .tb-seg { flex: 1 1 0; min-width: 0; height: 22px; display: flex; align-items: center; cursor: pointer; background: none; border: 0; padding: 0; }
  .tb-seg > span { display: block; width: 100%; height: 3px; border-radius: 2px; background: rgba(255,255,255,0.16); overflow: hidden; transition: height 0.15s; }
  .tb-seg:hover > span { height: 6px; }
  @keyframes tb-rain { from { background-position: 0 0; } to { background-position: -90px 320px; } }
  @keyframes tb-obj { 0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.3; } 50% { transform: translate(var(--dx), var(--dy)) scale(1.7); opacity: 1; } }
  @keyframes tb-eq { 0%, 100% { transform: scaleY(0.25); } 50% { transform: scaleY(1); } }
  @keyframes tb-bulb { 0%, 25% { opacity: 1; } 45%, 100% { opacity: 0.22; } }
  @keyframes tb-chev { 0%, 100% { opacity: 0.2; } 45% { opacity: 1; } }
  @keyframes tb-ring { from { transform: scale(0.7); opacity: 0.75; } to { transform: scale(1.7); opacity: 0; } }
  @keyframes tb-exitglow { 0%, 100% { filter: brightness(1); } 50% { filter: brightness(1.35); } }
  .tb-opening .tb-ctl { visibility: hidden; }
  .tb-show-sm { display: none; }
  @media (max-width: 640px) { .tb-hide-sm { display: none !important; } .tb-show-sm { display: none; } }
`;

// ── Per-phase scenes ───────────────────────────────────────────────────────
function Studio({ p, idx, total, accent, theme }: { p: Project; idx: number; total: number; accent: string; theme: Theme }) {
  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center justify-center text-center px-6"
      exit={{ opacity: 0 }} transition={{ duration: EXIT_S }}
    >
      <motion.p
        initial={{ opacity: 0, letterSpacing: '0.9em' }} animate={{ opacity: 1, letterSpacing: '0.42em' }}
        transition={{ duration: 1.4, ease: 'easeOut' }}
        style={{ fontFamily: mono, fontSize: 'clamp(0.72rem, 1.6vw, 1rem)', color: '#e8f3ec', paddingLeft: '0.42em' }}
      >
        K S VENKATRAM
      </motion.p>
      <motion.p
        initial={{ opacity: 0 }} animate={{ opacity: 0.7 }} transition={{ delay: 0.5, duration: 0.8 }}
        style={{ fontFamily: mono, fontSize: '0.7rem', letterSpacing: '0.5em', color: '#9fb5a8', marginTop: 10, paddingLeft: '0.5em' }}
      >
        PRESENTS
      </motion.p>
      <motion.div
        initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.3, duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
        style={{ width: 'min(320px, 60vw)', height: 2, margin: '22px 0', background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
      />
      <motion.p
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.6 }}
        style={{ fontFamily: mono, fontSize: '0.7rem', letterSpacing: '0.26em', color: accent, textTransform: 'uppercase' }}
      >
        {theme.genre}
      </motion.p>
      <motion.p
        initial={{ opacity: 0 }} animate={{ opacity: 0.75 }} transition={{ delay: 1.15, duration: 0.6 }}
        style={{ fontFamily: mono, fontSize: '0.64rem', letterSpacing: '0.2em', color: '#9fb5a8', marginTop: 10, textTransform: 'uppercase' }}
      >
        Screen {two(idx + 1)} of {two(total)} · {FORMAT_LABEL[theme.format]}
      </motion.p>
    </motion.div>
  );
}

function Title({ p, accent }: { p: Project; accent: string }) {
  let letter = 0;
  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center justify-center text-center px-6"
      exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: EXIT_S }}
    >
      <h2 style={{
        fontWeight: 900, lineHeight: 1.02, letterSpacing: '-0.02em', color: '#fff',
        fontSize: 'clamp(2.3rem, 8.4vw, 6.6rem)', maxWidth: '16em',
        textShadow: `0 0 34px ${hexA(accent, 0.55)}, 0 0 90px ${hexA(accent, 0.3)}`,
      }}>
        {p.name.split(' ').map((w, wi) => (
          <span key={wi} style={{ display: 'inline-block', whiteSpace: 'nowrap', marginRight: '0.26em' }}>
            {w.split('').map((ch, ci) => {
              const d = 0.1 + letter++ * 0.04;
              return (
                <motion.span
                  key={ci}
                  initial={{ y: '0.55em', opacity: 0, filter: 'blur(16px)' }}
                  animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
                  transition={{ delay: d, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  style={{ display: 'inline-block' }}
                >
                  {ch}
                </motion.span>
              );
            })}
          </span>
        ))}
      </h2>

      <motion.div
        initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 1.0, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        style={{ width: 'min(260px, 50vw)', height: 4, borderRadius: 2, margin: '26px 0 22px', background: `linear-gradient(90deg, ${accent}, transparent)`, transformOrigin: 'left' }}
      />
      <motion.p
        initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4, duration: 0.8 }}
        style={{ maxWidth: '44rem', fontSize: 'clamp(0.9rem, 1.7vw, 1.2rem)', lineHeight: 1.6, fontStyle: 'italic', color: '#cfe3d6' }}
      >
        “{p.description}”
      </motion.p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 22 }}>
        {p.topics.map((t, i) => (
          <motion.span
            key={t}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.1 + i * 0.12, duration: 0.5 }}
            style={{
              fontFamily: mono, fontSize: '0.66rem', letterSpacing: '0.1em', padding: '4px 11px', borderRadius: 999,
              color: accent, border: `1px solid ${hexA(accent, 0.5)}`, background: hexA(accent, 0.1),
            }}
          >
            #{t}
          </motion.span>
        ))}
      </div>
    </motion.div>
  );
}

function SceneCard({ p, n, accent, dur }: { p: Project; n: number; accent: string; dur: number }) {
  const text = p.bullets[n];
  const fromLeft = n % 2 === 0;
  const corner = (pos: React.CSSProperties) => (
    <span style={{ position: 'absolute', width: 26, height: 26, ...pos }} />
  );
  const edge = `2px solid ${hexA(accent, 0.85)}`;
  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center px-6"
      exit={{ opacity: 0, x: fromLeft ? 40 : -40 }} transition={{ duration: EXIT_S }}
    >
      <motion.span
        aria-hidden
        initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 0.09, scale: 1 }} transition={{ duration: 1 }}
        style={{
          position: 'absolute', fontWeight: 900, fontSize: 'clamp(12rem, 42vw, 34rem)', lineHeight: 1,
          color: 'transparent', WebkitTextStroke: `2px ${accent}`, userSelect: 'none',
        }}
      >
        {n + 1}
      </motion.span>

      <motion.div
        initial={{ opacity: 0, x: fromLeft ? -70 : 70 }} animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        style={{ position: 'relative', maxWidth: '56rem', padding: 'clamp(22px, 4vw, 44px) clamp(22px, 4.5vw, 54px)' }}
      >
        {/* viewfinder corners */}
        {corner({ top: 0, left: 0, borderTop: edge, borderLeft: edge })}
        {corner({ top: 0, right: 0, borderTop: edge, borderRight: edge })}
        {corner({ bottom: 0, left: 0, borderBottom: edge, borderLeft: edge })}
        {corner({ bottom: 0, right: 0, borderBottom: edge, borderRight: edge })}

        <p style={{ fontFamily: mono, fontSize: '0.7rem', letterSpacing: '0.3em', color: accent, marginBottom: 16, textTransform: 'uppercase' }}>
          Scene {two(n + 1)} <span style={{ color: '#6f857a' }}>/ {two(Math.min(5, p.bullets.length))}</span>
        </p>
        <p style={{ fontWeight: 700, lineHeight: 1.28, color: '#f1f8f3', fontSize: 'clamp(1.25rem, 3.3vw, 2.5rem)', letterSpacing: '-0.01em' }}>
          {text.split(' ').map((w, i) => (
            <motion.span
              key={i}
              initial={{ opacity: 0, y: 14, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ delay: 0.3 + i * 0.07, duration: 0.5 }}
              style={{ display: 'inline-block', marginRight: '0.28em' }}
            >
              {w}
            </motion.span>
          ))}
        </p>
        <motion.div
          initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.4, duration: dur / 1000 - 0.7, ease: 'linear' }}
          style={{ marginTop: 22, height: 3, borderRadius: 2, background: `linear-gradient(90deg, ${accent}, transparent)`, transformOrigin: 'left' }}
        />
      </motion.div>
    </motion.div>
  );
}

function EndCard({ p, idx, total, accent, theme, next, playing, dur }: {
  p: Project; idx: number; total: number; accent: string; theme: Theme; next: Project | null; playing: boolean; dur: number;
}) {
  // The credits roll bottom-to-top like a real end crawl; the "Watch the code" button and
  // the "Up next" countdown stay put underneath.
  const boxRef = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(0);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setH(el.clientHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const role = (k: string, v: string | string[]) => (
    <div style={{ marginBottom: 'clamp(16px, 3vh, 28px)' }}>
      <p style={{ fontFamily: mono, fontSize: '0.62rem', letterSpacing: '0.34em', color: accent, textTransform: 'uppercase', marginBottom: 6, paddingLeft: '0.34em' }}>{k}</p>
      {(Array.isArray(v) ? v : [v]).map(line => (
        <p key={line} style={{ fontSize: 'clamp(0.95rem, 1.7vw, 1.2rem)', color: '#e8f3ec', lineHeight: 1.5, letterSpacing: '0.04em' }}>{line}</p>
      ))}
    </div>
  );

  const rollMs = Math.max(2000, dur - 700);
  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center px-6"
      exit={{ opacity: 0 }} transition={{ duration: EXIT_S }}
    >
      <div
        ref={boxRef}
        style={{
          position: 'relative', flex: 1, width: '100%', minHeight: 0, overflow: 'hidden',
          WebkitMaskImage: 'linear-gradient(transparent, #000 14%, #000 86%, transparent)',
          maskImage: 'linear-gradient(transparent, #000 14%, #000 86%, transparent)',
        }}
      >
        {h > 0 && (
          <div
            style={{
              position: 'absolute', left: 0, right: 0, top: 0, textAlign: 'center',
              ['--ch' as string]: `${h}px`,
              animation: `tb-roll ${rollMs}ms linear forwards`, animationPlayState: playing ? 'running' : 'paused',
            }}
          >
            <p style={{ fontFamily: mono, fontSize: '0.7rem', letterSpacing: '0.5em', color: accent, marginBottom: 18, paddingLeft: '0.5em' }}>— END CREDITS —</p>
            <h3 style={{
              fontWeight: 900, letterSpacing: '-0.01em', lineHeight: 1.05, color: '#fff', marginBottom: 6,
              fontSize: 'clamp(1.8rem, 5.4vw, 3.8rem)', textShadow: `0 0 30px ${hexA(accent, 0.5)}`,
            }}>{p.name}</h3>
            <p style={{ fontFamily: mono, fontSize: '0.64rem', letterSpacing: '0.28em', color: '#9fb5a8', textTransform: 'uppercase', marginBottom: 'clamp(22px, 4vh, 38px)' }}>{theme.genre}</p>
            {role('Directed by', 'K S Venkatram')}
            {role('Written & engineered by', 'K S Venkatram')}
            {role('Filmed in', p.language)}
            {role('Starring', p.topics.map(niceTopic))}
            {p.isOrg && role('A production of', 'Vetri-Namathey')}
            {role(FORMAT_INFO[theme.format].credit[0], FORMAT_INFO[theme.format].credit[1])}
            {cinema.hasTrack() && role('Music', 'LUZ — HDN')}
            {role('Special thanks', ['The open-source community', 'Everyone who read the code'])}
            <p style={{ fontFamily: mono, fontSize: '0.62rem', letterSpacing: '0.2em', color: '#6f857a', marginTop: 8 }}>© 2026 K S VENKATRAM · SCREEN {two(idx + 1)} OF {two(total)}</p>
          </div>
        )}
      </div>

      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 12, paddingBottom: 8 }}>
        <a
          href={p.github_url} target="_blank" rel="noopener noreferrer"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 10, padding: '10px 22px', borderRadius: 999,
            fontFamily: mono, fontSize: '0.72rem', letterSpacing: '0.16em', textTransform: 'uppercase', textDecoration: 'none',
            color: '#04100a', background: accent, boxShadow: `0 0 30px ${hexA(accent, 0.45)}`, fontWeight: 700,
          }}
        >
          <FaGithub size={14} /> Watch the code
        </a>
        <p style={{ marginTop: 12, fontFamily: mono, fontSize: '0.6rem', letterSpacing: '0.22em', color: '#6f857a', textTransform: 'uppercase', textAlign: 'center' }}>
          {next ? <>Next screen · <span style={{ color: '#cfe3d6' }}>{next.name}</span> · {two(idx + 2)}/{two(total)}</> : <>Final screen · {two(idx + 1)}/{two(total)}</>}
        </p>
      </div>
    </motion.div>
  );
}

// ── Format effects that play over the picture while a film runs ──────────────
function FormatFX({ format, accent }: { format: Format; accent: string }) {
  const objs = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return { left: 50 + Math.cos(a) * 47, top: 50 + Math.sin(a) * 44, dx: -Math.cos(a) * 60, dy: -Math.sin(a) * 40, delay: (i % 7) * 0.31 };
  }), []);
  if (format === 'SCREENX') {
    // the picture itself is drawn as a bent wall (CurvedScreen); here: its light on the floor and ceiling
    return (
      <div aria-hidden className="absolute inset-0 pointer-events-none">
        <div style={{ position: 'absolute', left: '4%', right: '4%', bottom: 0, height: '17%', background: `radial-gradient(ellipse 60% 100% at 50% 100%, ${hexA(accent, 0.28)}, transparent 75%)` }} />
        <div style={{ position: 'absolute', left: '10%', right: '10%', top: 0, height: '9%', background: `radial-gradient(ellipse 60% 100% at 50% 0%, ${hexA(accent, 0.16)}, transparent 80%)` }} />
      </div>
    );
  }
  if (format === 'FOURDX') {
    // rain streaks and a little fog at the bottom
    return (
      <div aria-hidden className="absolute inset-0 pointer-events-none">
        <div style={{
          position: 'absolute', inset: 0, opacity: 0.22,
          backgroundImage: 'repeating-linear-gradient(105deg, rgba(255,255,255,0.5) 0 1px, transparent 1px 22px)', backgroundSize: '90px 320px',
          animation: 'tb-rain 0.7s linear infinite',
        }} />
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '30%', background: `linear-gradient(0deg, ${hexA(accent, 0.14)}, transparent)` }} />
      </div>
    );
  }
  if (format === 'DOLBY') {
    // Atmos: sound objects move around and over the room
    return (
      <div aria-hidden className="absolute inset-0 pointer-events-none">
        <div style={{ position: 'absolute', left: '8%', right: '8%', top: 0, height: 2, background: `linear-gradient(90deg, transparent, ${hexA(accent, 0.6)}, transparent)` }} />
        {objs.map((o, i) => (
          <span key={i} style={{
            position: 'absolute', left: `${o.left}%`, top: `${o.top}%`, width: 8, height: 8, borderRadius: '50%', background: accent,
            boxShadow: `0 0 12px ${accent}`, ['--dx' as string]: `${o.dx}px`, ['--dy' as string]: `${o.dy}px`,
            animation: `tb-obj 2.6s ease-in-out ${o.delay}s infinite`,
          }} />
        ))}
      </div>
    );
  }
  if (format === 'INFINITY') {
    // the curved dome: heavy vignette and a glowing rim
    return (
      <div aria-hidden className="absolute inset-0 pointer-events-none">
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 72% 68% at 50% 50%, transparent 55%, rgba(0,0,0,0.88) 100%)' }} />
        <div style={{ position: 'absolute', inset: '6% 4%', borderRadius: '50%', border: `1.5px solid ${hexA(accent, 0.35)}`, boxShadow: `0 0 40px ${hexA(accent, 0.25)}, inset 0 0 60px ${hexA(accent, 0.12)}` }} />
      </div>
    );
  }
  return null;
}

// ── The lobby: one screen per project — pick a screen, watch that film ─────────
function Lobby({ projects, timelines, hover, onHover, onPick }: {
  projects: Project[]; timelines: { total: number }[]; hover: number | null;
  onHover: (i: number | null) => void; onPick: (i: number) => void;
}) {
  const mmss = (ms: number) => `${Math.floor(ms / 60000)}:${two(Math.round((ms % 60000) / 1000))}`;
  return (
    <motion.div
      className="absolute inset-0"
      style={{ overflowY: 'auto', padding: 'clamp(18px, 3vh, 34px) clamp(16px, 4vw, 56px)' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}
    >
      <div style={{ textAlign: 'center', marginBottom: 'clamp(16px, 3vh, 30px)' }}>
        <p style={{ fontFamily: mono, fontSize: 'clamp(0.7rem, 1.4vw, 0.9rem)', letterSpacing: '0.5em', color: 'var(--color-primary)', paddingLeft: '0.5em', textShadow: '0 0 20px rgba(var(--color-primary-rgb), 0.6)' }}>
          SELECT A SCREEN
        </p>
        <p style={{ fontFamily: mono, fontSize: '0.64rem', letterSpacing: '0.24em', color: '#6f857a', marginTop: 8, textTransform: 'uppercase' }}>
          {projects.length} screens · each project plays as its own film
        </p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: 'clamp(10px, 1.6vw, 18px)', maxWidth: 1180, margin: '0 auto' }}>
        {projects.map((q, i) => {
          const th = themeOf(q);
          const on = hover === i;
          return (
            <motion.button
              key={q.id}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.05, duration: 0.5 }}
              onClick={() => onPick(i)}
              onMouseEnter={() => onHover(i)} onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(i)} onBlur={() => onHover(null)}
              aria-label={`Screen ${i + 1}: ${q.name}. ${th.genre}. Play film.`}
              style={{
                textAlign: 'left', cursor: 'pointer', padding: '16px 18px 14px', borderRadius: 14, color: '#e8f3ec',
                border: `1px solid ${hexA(th.accent, on ? 0.85 : 0.32)}`,
                background: `linear-gradient(160deg, ${hexA(th.accent, on ? 0.2 : 0.09)}, rgba(2,5,10,0.78) 70%)`,
                boxShadow: on ? `0 0 34px ${hexA(th.accent, 0.4)}, inset 0 0 0 1px ${hexA(th.accent, 0.25)}` : 'none',
                transform: on ? 'translateY(-4px) scale(1.02)' : 'none',
                transition: 'transform 0.25s, box-shadow 0.25s, border-color 0.25s, background 0.25s',
                display: 'flex', flexDirection: 'column', gap: 8, minHeight: 150,
              }}
            >
              <span style={{ display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontSize: '0.6rem', letterSpacing: '0.24em', textTransform: 'uppercase' }}>
                <span style={{ color: th.accent }}>Screen {two(i + 1)}</span>
                <span style={{ color: '#6f857a' }}>{FORMAT_INFO[th.format].short.split(' · ')[0]}</span>
              </span>
              <span style={{ fontWeight: 800, fontSize: 'clamp(1.05rem, 1.7vw, 1.3rem)', lineHeight: 1.2, color: '#fff' }}>{q.name}</span>
              <span style={{ fontFamily: mono, fontSize: '0.62rem', letterSpacing: '0.14em', color: th.accent, textTransform: 'uppercase' }}>{th.genre}</span>
              <span style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: mono, fontSize: '0.6rem', letterSpacing: '0.2em', color: '#9fb5a8', textTransform: 'uppercase' }}>
                <span style={{ color: on ? th.accent : '#9fb5a8' }}>▶ Play film</span>
                <span>{mmss(timelines[i].total)}</span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}

// ── The start: house lights down, curtains part, the format card, a 3-2-1 leader ──
const OPENING_MS = 5200;
function IMAXOpening({ idx, total, theme }: { idx: number; total: number; theme: Theme }) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    const T: number[] = [];
    const at = (ms: number, fn: () => void) => { T.push(window.setTimeout(fn, ms)); };
    at(650, () => cinema.whoosh());                       // the curtains part
    at(3050, () => { setCount(3); cinema.tick(0); });
    at(3650, () => { setCount(2); cinema.tick(1); });
    at(4250, () => { setCount(1); cinema.tick(2); });
    at(4850, () => setCount(null));
    return () => T.forEach(clearTimeout);
  }, []);

  const c = theme.accent;
  const format = theme.format;
  const info = FORMAT_INFO[format];
  const ease = [0.22, 1, 0.36, 1] as const;
  const velvet = (side: 'left' | 'right'): React.CSSProperties => ({
    position: 'absolute', top: 0, bottom: 0, [side]: 0, zIndex: 3,
    backgroundColor: '#090c11',
    backgroundImage: `repeating-linear-gradient(90deg, rgba(0,0,0,0.55) 0 8px, transparent 8px 20px),
      linear-gradient(${side === 'left' ? 90 : 270}deg, ${hexA(c, 0.5)}, ${hexA(c, 0.12)})`,
    [side === 'left' ? 'borderRight' : 'borderLeft']: `2px solid ${hexA(c, 0.6)}`,
    boxShadow: 'inset 0 0 40px rgba(0,0,0,0.7)',
  });

  return (
    <motion.div className="absolute inset-0 overflow-hidden" style={{ zIndex: 15, background: '#000' }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
      {/* projector beam, flickering to life */}
      <motion.div
        aria-hidden
        initial={{ opacity: 0 }} animate={{ opacity: [0, 0.9, 0.35, 0.85, 0.5, 0.75] }} transition={{ delay: 1.2, duration: 1.8, times: [0, 0.12, 0.3, 0.5, 0.7, 1] }}
        style={{
          position: 'absolute', inset: 0, clipPath: 'polygon(46% 0, 54% 0, 100% 100%, 0 100%)',
          background: `linear-gradient(180deg, ${hexA(c, 0.34)}, ${hexA(c, 0.04)} 80%)`,
        }}
      />

      {/* the format card: a frame shaped like this film's screen draws itself around the title */}
      <div className="absolute inset-0 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: [0, 1, 1, 0], scale: [0.9, 1, 1.03, 1.06], x: format === 'FOURDX' ? [0, -4, 4, -3, 3, -2, 2, 0] : 0 }}
          transition={{ delay: 1.5, duration: 1.6, times: [0, 0.2, 0.8, 1], ease: 'easeOut' }}
          style={{
            position: 'relative', width: 'min(76vw, 620px)', aspectRatio: String(info.ratio),
            border: format === 'SCREENX' ? 'none' : `2px solid ${hexA(c, 0.85)}`, borderRadius: format === 'INFINITY' ? '50%' : 4,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
            boxShadow: format === 'SCREENX' ? 'none' : `0 0 50px ${hexA(c, 0.4)}, inset 0 0 40px ${hexA(c, 0.15)}`,
            background: format === 'SCREENX' ? 'none' : hexA(c, 0.05), overflow: format === 'FOURDX' ? 'hidden' : 'visible',
          }}
        >
          {format === 'SCREENX' && (
            <CurvedScreen accent={c} angle={21} side={2} center={0.4} depth={62} style={{ top: '6%', bottom: '6%' }}
              render={() => <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, ${hexA(c, 0.16)}, ${hexA(c, 0.04)})` }} />} />
          )}
          {format === 'FOURDX' && (
            <span style={{ position: 'absolute', inset: 0, opacity: 0.3, backgroundImage: 'repeating-linear-gradient(105deg, rgba(255,255,255,0.6) 0 1px, transparent 1px 18px)', backgroundSize: '90px 320px', animation: 'tb-rain 0.6s linear infinite' }} />
          )}
          <p style={{ position: 'relative', fontFamily: mono, fontSize: '0.64rem', letterSpacing: '0.4em', color: c, paddingLeft: '0.4em' }}>
            SCREEN {two(idx + 1)} OF {two(total)}
          </p>
          <motion.p
            initial={{ letterSpacing: '0.7em' }} animate={{ letterSpacing: info.name.length > 8 ? '0.14em' : '0.28em' }} transition={{ delay: 1.5, duration: 1.6, ease: 'easeOut' }}
            style={{
              position: 'relative', fontWeight: 900, color: '#fff', lineHeight: 1.1, margin: '10px 0 6px', paddingLeft: '0.2em',
              fontSize: info.name.length > 8 ? 'clamp(1.4rem, 4.8vw, 3rem)' : info.name.length > 4 ? 'clamp(2rem, 7vw, 4.4rem)' : 'clamp(2.6rem, 9vw, 5.6rem)',
              textShadow: `0 0 30px ${hexA(c, 0.8)}, 0 0 80px ${hexA(c, 0.4)}`,
            }}
          >
            {format === 'INFINITY' ? <>∞ {info.name}</> : info.name}
          </motion.p>
          {format === 'DOLBY' && (
            <span aria-hidden style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 5, height: 26, marginBottom: 6 }}>
              {Array.from({ length: 13 }, (_, i) => (
                <span key={i} style={{ width: 4, height: 26, borderRadius: 2, background: c, transformOrigin: 'center', animation: `tb-eq ${0.5 + (i % 5) * 0.11}s ease-in-out ${i * 0.06}s infinite` }} />
              ))}
            </span>
          )}
          <p style={{ position: 'relative', fontFamily: mono, fontSize: '0.62rem', letterSpacing: '0.3em', color: '#9fb5a8', textTransform: 'uppercase', paddingLeft: '0.3em' }}>
            {info.tag}
          </p>
        </motion.div>
      </div>

      {/* 3 · 2 · 1 leader */}
      <AnimatePresence mode="wait">
        {count !== null && (
          <motion.div
            key={count}
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0, scale: 1.25 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}
          >
            <div style={{ position: 'relative', width: 'clamp(150px, 26vw, 260px)', aspectRatio: '1', borderRadius: '50%', border: `3px solid ${hexA(c, 0.9)}`, display: 'grid', placeItems: 'center', boxShadow: `0 0 40px ${hexA(c, 0.4)}` }}>
              <motion.div
                initial={{ rotate: 0 }} animate={{ rotate: 360 }} transition={{ duration: 0.6, ease: 'linear' }}
                style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: `conic-gradient(from 0deg, transparent 0%, ${hexA(c, 0.4)} 25%, transparent 26%)` }}
              />
              <span aria-hidden style={{ position: 'absolute', left: '-14%', right: '-14%', top: '50%', height: 1, background: hexA(c, 0.5) }} />
              <span aria-hidden style={{ position: 'absolute', top: '-14%', bottom: '-14%', left: '50%', width: 1, background: hexA(c, 0.5) }} />
              <span style={{ position: 'relative', fontWeight: 900, fontSize: 'clamp(4rem, 13vw, 8.5rem)', color: '#fff', textShadow: `0 0 30px ${hexA(c, 0.7)}` }}>{count}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* curtains, closed at first */}
      <motion.div initial={{ width: '50.5%' }} animate={{ width: '0%' }} transition={{ delay: 0.65, duration: 1.5, ease }} style={velvet('left')} />
      <motion.div initial={{ width: '50.5%' }} animate={{ width: '0%' }} transition={{ delay: 0.65, duration: 1.5, ease }} style={velvet('right')} />
      <motion.p
        initial={{ opacity: 0 }} animate={{ opacity: [0, 0.9, 0.9, 0] }} transition={{ duration: 1.5, times: [0, 0.3, 0.7, 1] }}
        style={{ position: 'absolute', left: 0, right: 0, top: '47%', zIndex: 4, textAlign: 'center', fontFamily: mono, fontSize: '0.7rem', letterSpacing: '0.5em', color: '#cfe3d6', paddingLeft: '0.5em' }}
      >
        LIGHTS DOWN
      </motion.p>
    </motion.div>
  );
}

// ── The auditorium stairway: the way in (down to the screen) and the way out (up to the exit door) ──
function Stairway({ mode, accent, go, label, aria, style }: {
  mode: 'enter' | 'exit'; accent: string; go: boolean; label: string; aria: string; style?: React.CSSProperties;
}) {
  const N = 11, Y0 = 196, Y1 = 440, S0 = 1 / 6;
  const fk = (k: number) => Math.pow(k / N, 1.7);
  const yk = (k: number) => Y0 + (Y1 - Y0) * fk(k);
  const sc = (k: number) => S0 + (1 - S0) * fk(k);
  const A = (k: number) => 180 * sc(k);                       // half-width of the aisle at step k
  const green = '#4ade80';
  const lamp = mode === 'enter' ? '#ffd9a0' : green;
  const id = `st-${mode}`;
  const rows = Array.from({ length: N }, (_, i) => i);
  const seatX = (xn: number, k: number) => 400 + xn * sc(k);   // xn: offset from the centre line at the near plane
  const cols = [0, 1, 2, 3];
  return (
    <svg viewBox="0 0 800 440" role="img" aria-label={aria}
      style={{ display: 'block', height: 'min(42vh, 380px)', width: 'auto', maxWidth: '92vw', overflow: 'hidden',
        WebkitMaskImage: 'radial-gradient(ellipse closest-side at 50% 52%, #000 55%, transparent 100%)', maskImage: 'radial-gradient(ellipse closest-side at 50% 52%, #000 55%, transparent 100%)', ...style }}>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#020304" /><stop offset="1" stopColor="#080c12" /></linearGradient>
        <linearGradient id={`${id}-scr`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={accent} stopOpacity="0.95" /><stop offset="1" stopColor={accent} stopOpacity="0.45" /></linearGradient>
        <linearGradient id={`${id}-seat`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#222c3a" /><stop offset="1" stopColor="#0b1018" /></linearGradient>
        <linearGradient id={`${id}-day`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff7e0" /><stop offset="0.6" stopColor="#bfe4ff" /><stop offset="1" stopColor="#7ab0d8" /></linearGradient>
        <radialGradient id={`${id}-glow`} cx="0.5" cy="0" r="1"><stop offset="0" stopColor={mode === 'enter' ? accent : '#e9f6ff'} stopOpacity="0.55" /><stop offset="1" stopColor={accent} stopOpacity="0" /></radialGradient>
      </defs>
      <rect width={800} height={440} fill={`url(#${id}-bg)`} />

      {/* what the stairs lead to */}
      {mode === 'enter' ? (
        <g>
          <rect x={232} y={58} width={336} height={134} fill="#05070b" stroke={hexA(accent, 0.6)} strokeWidth={2} />
          <rect x={240} y={66} width={320} height={118} fill={`url(#${id}-scr)`} style={{ filter: `drop-shadow(0 0 22px ${hexA(accent, 0.7)})` }} />
          <text x={400} y={132} textAnchor="middle" fontFamily={mono} fontWeight={700} fontSize={14} letterSpacing={4} fill="#fff" opacity={0.9}>{label}</text>
          <rect x={224} y={52} width={10} height={142} fill="#5a0f1c" /><rect x={566} y={52} width={10} height={142} fill="#5a0f1c" />
        </g>
      ) : (
        <g>
          <g style={{ animation: 'tb-exitglow 2.4s ease-in-out infinite', filter: `drop-shadow(0 0 12px ${hexA(green, 0.85)})` }}>
            <rect x={360} y={62} width={80} height={28} rx={3} fill="#052e16" stroke={green} strokeWidth={2.2} />
            <text x={400} y={83} textAnchor="middle" fontFamily={mono} fontWeight={900} fontSize={19} letterSpacing={5} fill={green}>EXIT</text>
          </g>
          <rect x={348} y={96} width={104} height={100} fill="#020403" stroke={hexA(green, 0.6)} strokeWidth={2.2} />
          <motion.rect x={356} y={104} width={88} height={92} fill={`url(#${id}-day)`} initial={{ opacity: 0 }} animate={{ opacity: go ? 1 : 0 }} transition={{ duration: 0.9 }} />
          <motion.rect x={356} y={104} height={92} fill="#121a16" stroke={hexA(green, 0.35)} strokeWidth={1.2}
            initial={{ width: 88 }} animate={{ width: go ? 14 : 88 }} transition={{ duration: 1.1, ease: [0.5, 0, 0.2, 1] }} />
        </g>
      )}
      <motion.ellipse cx={400} cy={200} rx={mode === 'enter' ? 250 : 130} ry={46} fill={`url(#${id}-glow)`}
        initial={{ opacity: mode === 'enter' ? 0.9 : 0.15 }} animate={{ opacity: mode === 'enter' ? (go ? 1 : 0.8) : (go ? 1 : 0.15) }} transition={{ duration: 0.9 }} />

      {/* steps, seat rows and the lamps along the steps — far to near */}
      {rows.map(i => {
        const y0 = yk(i), y1 = yk(i + 1), a0 = A(i), a1 = A(i + 1), s1 = sc(i + 1);
        const seatH = 84 * s1, seatW = 88 * s1;
        const delay = (N - i) * 0.1;
        return (
          <g key={i}>
            <polygon points={`${400 - a0},${y0} ${400 + a0},${y0} ${400 + a1},${y1} ${400 - a1},${y1}`} fill={i % 2 ? '#10161f' : '#0b1017'} />
            {/* nosing strip of the step */}
            <polygon points={`${400 - a0},${y0} ${400 + a0},${y0} ${400 + a0 + 1},${y0 + 3 * sc(i)} ${400 - a0 - 1},${y0 + 3 * sc(i)}`} fill={lamp} opacity={0.4} />
            {/* seat rows either side */}
            {[-1, 1].map(side => cols.map(j => {
              const xn = side * (194 + 45 + j * 98);
              return (
                <rect key={`${side}${j}`} x={seatX(xn, i + 1) - seatW / 2} y={y1 - 2 - seatH} width={seatW} height={seatH}
                  rx={9 * s1} fill={`url(#${id}-seat)`} stroke={hexA(accent, 0.28)} strokeWidth={1.2 * s1} />
              );
            }))}
            {/* aisle lamps on both edges of the step */}
            {[-1, 1].map(side => (
              <rect key={`l${side}`} x={400 + side * (A(i + 1) + 3 * s1) - 4 * s1} y={y1 - 8 * s1} width={8 * s1} height={5 * s1} rx={1}
                fill={lamp} style={{ animation: `tb-chev 1.3s ease-in-out ${delay}s infinite`, filter: `drop-shadow(0 0 ${5 * s1 + 1}px ${lamp})` }} opacity={0.25} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

// ── Before the show: the theatre's front doors, and a request to wear headphones ──
const ENTRY_MS = 5600;
function Entrance({ label, ticket, accent, soundOn, onSound, paused, onDone, onExit }: {
  label: string; ticket: string; accent: string; soundOn: boolean; onSound: () => void;
  paused: boolean; onDone: () => void; onExit: () => void;
}) {
  const [go, setGo] = useState(false);
  const doneRef = useRef(false);
  const timers = useRef<number[]>([]);
  const enter = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setGo(true);
    cinema.whoosh();
    timers.current.push(window.setTimeout(onDone, 950));
  }, [onDone]);

  // walk in on your own after a few seconds — unless the leave prompt is up
  useEffect(() => {
    if (paused || doneRef.current) return;
    const t = window.setTimeout(enter, ENTRY_MS);
    return () => clearTimeout(t);
  }, [paused, enter]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused) return;
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault(); enter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, enter]);

  const c = accent;
  const bulbs = Array.from({ length: 17 }, (_, i) => i);
  return (
    <motion.div
      role="dialog" aria-label="Entrance — please wear headphones"
      className="absolute inset-0 flex flex-col items-center justify-center text-center"
      style={{ zIndex: 40, background: `radial-gradient(ellipse at 50% 38%, ${hexA(c, 0.14)}, transparent 60%), linear-gradient(180deg, #03060b, #010203)`, padding: '0 16px' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.1 }} transition={{ duration: 0.55 }}
      onClick={() => { if (!paused) enter(); }}
    >
      <p style={{ fontFamily: mono, fontSize: '0.62rem', letterSpacing: '0.42em', color: '#6f857a', paddingLeft: '0.42em', marginBottom: 'clamp(6px, 1.6vh, 16px)' }}>
        <span style={{ color: '#ff3b3b', animation: 'tb-blink 1.4s infinite', marginRight: 8 }}>●</span>TAKE YOUR SEAT
      </p>

      <motion.div animate={{ scale: go ? 1.5 : 1 }} transition={{ duration: 0.95, ease: [0.5, 0, 0.2, 1] }} style={{ transformOrigin: '50% 38%' }}>
        <Stairway mode="enter" accent={c} go={go} label={label} aria="The aisle steps of a dark auditorium leading down to a glowing screen" />
      </motion.div>

      {/* the ticket */}
      <div style={{
        position: 'relative', marginTop: 'clamp(8px, 1.8vh, 18px)', padding: '9px 22px', transform: 'rotate(-1.4deg)',
        fontFamily: mono, fontSize: '0.64rem', letterSpacing: '0.24em', textTransform: 'uppercase', color: '#1a1306', maxWidth: '92vw',
        background: 'linear-gradient(180deg, #f1dd9c, #d9bd6a)', borderRadius: 4,
        boxShadow: `0 8px 30px rgba(0,0,0,0.6), 0 0 28px ${hexA(c, 0.25)}`,
        WebkitMask: 'radial-gradient(circle 7px at 0 50%, transparent 98%, #000) left / 51% 100% no-repeat, radial-gradient(circle 7px at 100% 50%, transparent 98%, #000) right / 51% 100% no-repeat',
        mask: 'radial-gradient(circle 7px at 0 50%, transparent 98%, #000) left / 51% 100% no-repeat, radial-gradient(circle 7px at 100% 50%, transparent 98%, #000) right / 51% 100% no-repeat',
      }}>
        <b style={{ letterSpacing: '0.32em' }}>Admit one</b> <span style={{ opacity: 0.55 }}>·</span> {ticket}
      </div>

      {/* wear headphones */}
      <div style={{ marginTop: 'clamp(12px, 2.6vh, 26px)', display: 'flex', alignItems: 'center', gap: 16, textAlign: 'left', maxWidth: '92vw' }}>
        <span style={{ position: 'relative', display: 'grid', placeItems: 'center', width: 64, height: 64, flex: '0 0 auto' }} aria-hidden>
          {[0, 1].map(k => (
            <span key={k} style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `1.5px solid ${hexA(c, 0.6)}`, animation: `tb-ring 2.2s ease-out ${k * 1.1}s infinite` }} />
          ))}
          <svg viewBox="0 0 64 64" width={46} height={46}>
            <path d="M11 40v-7a21 21 0 0 1 42 0v7" fill="none" stroke={c} strokeWidth={4.5} strokeLinecap="round" />
            <rect x={6} y={37} width={13} height={21} rx={5.5} fill={c} />
            <rect x={45} y={37} width={13} height={21} rx={5.5} fill={c} />
          </svg>
        </span>
        <div>
          <p style={{ fontWeight: 900, fontSize: 'clamp(1.05rem, 2.6vw, 1.6rem)', color: '#fff', letterSpacing: '0.04em', textShadow: `0 0 24px ${hexA(c, 0.6)}` }}>
            Please wear headphones
          </p>
          <p style={{ fontFamily: mono, fontSize: '0.62rem', letterSpacing: '0.16em', color: '#9fb5a8', marginTop: 6, textTransform: 'uppercase', lineHeight: 1.6 }}>
            This screening is cut to the music — it plays best with sound on.
          </p>
        </div>
      </div>

      <div style={{ marginTop: 'clamp(12px, 2.4vh, 22px)', display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }} onClick={e => e.stopPropagation()}>
        {!soundOn && <button className="tb-btn" onClick={onSound} style={{ color: c, borderColor: hexA(c, 0.6) }}>♪ Turn sound on</button>}
        <button className="tb-btn" onClick={enter} autoFocus>Enter ▶</button>
        <button className="tb-btn" onClick={onExit}>✕ Leave</button>
      </div>

      {/* the doors open by themselves when this fills */}
      <div aria-hidden style={{ position: 'absolute', left: '50%', bottom: 'clamp(14px, 3vh, 30px)', width: 'min(260px, 60vw)', height: 2, transform: 'translateX(-50%)', background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
        {!paused && !go && (
          <motion.span key="fill" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: ENTRY_MS / 1000, ease: 'linear' }}
            style={{ display: 'block', height: '100%', transformOrigin: 'left', background: c }} />
        )}
      </div>
    </motion.div>
  );
}

// ── "Leave the theatre?" — a cinema exit sign and the path to it ──────────────
function LeavePrompt({ accent, onStay, onLeave }: { accent: string; onStay: () => void; onLeave: () => void }) {
  const green = '#4ade80';
  return (
    <motion.div
      role="alertdialog" aria-modal="true" aria-labelledby="tb-leave-h" aria-describedby="tb-leave-d"
      className="absolute inset-0 flex items-center justify-center text-center"
      style={{ zIndex: 60, padding: 16, background: 'rgba(0,0,0,0.86)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
    >
      <motion.div initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.3, delay: 0.05 }} style={{ maxWidth: 560 }}>
        {/* the path: aisle lights that run towards the lit exit sign */}
        <div aria-hidden style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'clamp(6px, 1.6vw, 14px)', marginBottom: 26 }}>
          <span style={{ display: 'flex', gap: 'clamp(4px, 1vw, 10px)' }}>
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i} style={{
                width: 0, height: 0, borderTop: '9px solid transparent', borderBottom: '9px solid transparent', borderLeft: `13px solid ${green}`,
                animation: `tb-chev 1.2s ease-in-out ${i * 0.13}s infinite`, filter: `drop-shadow(0 0 6px ${green})`, opacity: 0.2,
              }} />
            ))}
          </span>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 10, padding: '8px 16px', borderRadius: 4,
            border: `2px solid ${green}`, background: 'rgba(5,46,22,0.85)', color: green,
            boxShadow: `0 0 28px ${hexA(green, 0.55)}, inset 0 0 16px ${hexA(green, 0.25)}`, animation: 'tb-exitglow 2.4s ease-in-out infinite',
          }}>
            <svg viewBox="0 0 40 40" width={30} height={30} fill="none" stroke={green} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
              <circle cx={22} cy={8} r={3.4} fill={green} stroke="none" />
              <path d="M21 14l-5 8 6 4-2 9M16 22l-7 1M21 14l7 6 5-1M22 26l7 4" />
            </svg>
            <b style={{ fontFamily: mono, fontSize: 'clamp(1.2rem, 3.2vw, 1.7rem)', letterSpacing: '0.24em', paddingLeft: '0.24em' }}>EXIT</b>
            <span style={{ fontSize: '1.4rem', lineHeight: 1 }}>→</span>
          </span>
        </div>

        <h2 id="tb-leave-h" style={{ fontWeight: 900, fontSize: 'clamp(1.5rem, 4.4vw, 2.4rem)', color: '#fff', textShadow: `0 0 30px ${hexA(accent, 0.5)}` }}>
          Leave the theatre?
        </h2>
        <p id="tb-leave-d" style={{ fontFamily: mono, fontSize: '0.68rem', letterSpacing: '0.18em', color: '#9fb5a8', marginTop: 10, textTransform: 'uppercase', lineHeight: 1.7 }}>
          The film is paused and the music has stopped.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center', marginTop: 26 }}>
          <button className="tb-btn" onClick={onStay} autoFocus style={{ height: 42, padding: '0 22px', color: accent, borderColor: hexA(accent, 0.65) }}>▶ Stay &amp; keep watching</button>
          <button className="tb-btn" onClick={onLeave} style={{ height: 42, padding: '0 22px', color: green, borderColor: hexA(green, 0.6) }}>Leave →</button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Leaving: the exit door swings open onto the street ────────────────────────
const EXIT_MS = 3000;
function ExitScene({ filmName, accent, onDone }: { filmName: string; accent: string; onDone: () => void }) {
  const green = '#4ade80';
  const [open, setOpen] = useState(false);
  const doneRef = useRef(false);
  const finish = useCallback(() => { if (doneRef.current) return; doneRef.current = true; onDone(); }, [onDone]);
  useEffect(() => {
    const a = window.setTimeout(() => setOpen(true), 500);
    const b = window.setTimeout(finish, EXIT_MS);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [finish]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); finish(); };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [finish]);

  return (
    <motion.div
      role="status" aria-label="Leaving the theatre"
      className="absolute inset-0 flex flex-col items-center justify-center text-center"
      style={{ zIndex: 70, padding: '0 16px', background: 'radial-gradient(ellipse at 50% 45%, rgba(74,222,128,0.10), transparent 62%), linear-gradient(180deg, #020403, #000)' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}
      onClick={finish}
    >
      <motion.div animate={{ scale: open ? 1.16 : 1 }} transition={{ duration: 2.6, ease: [0.4, 0, 0.3, 1] }} style={{ transformOrigin: '50% 30%' }}>
        <Stairway mode="exit" accent={accent} go={open} label="" aria="The aisle steps of an auditorium leading up to a lit exit door swinging open onto the street" />
      </motion.div>

      <p style={{ marginTop: 'clamp(10px, 2.2vh, 22px)', fontFamily: mono, fontSize: '0.62rem', letterSpacing: '0.42em', color: '#6f857a', paddingLeft: '0.42em', textTransform: 'uppercase' }}>
        <span style={{ color: '#4ade80', marginRight: 8 }}>●</span>Up the stairs · Exit
      </p>
      <h2 style={{ marginTop: 8, fontWeight: 900, fontSize: 'clamp(1.5rem, 4.6vw, 2.6rem)', color: '#fff', textShadow: `0 0 30px ${hexA(accent, 0.5)}` }}>
        Thanks for watching
      </h2>
      <p style={{ fontFamily: mono, fontSize: '0.66rem', letterSpacing: '0.2em', color: '#9fb5a8', marginTop: 10, textTransform: 'uppercase', lineHeight: 1.7, maxWidth: '88vw' }}>
        {filmName} <span style={{ opacity: 0.5 }}>·</span> Mind the step <span style={{ opacity: 0.5 }}>·</span> See you at the next screening
      </p>

      <div aria-hidden style={{ position: 'absolute', left: '50%', bottom: 'clamp(14px, 3vh, 30px)', width: 'min(220px, 56vw)', height: 2, transform: 'translateX(-50%)', background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
        <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: EXIT_MS / 1000, ease: 'linear' }}
          style={{ display: 'block', height: '100%', transformOrigin: 'left', background: green }} />
      </div>
    </motion.div>
  );
}

// ── The cinema ─────────────────────────────────────────────────────────────
function Reel({ projects, onClose, startIndex }: { projects: Project[]; onClose: () => void; startIndex?: number }) {
  const { soundOn, toggleSound } = useTheatre();
  const n = projects.length;
  const timelines = useMemo(() => projects.map(buildTimeline), [projects]);

  const [entered, setEntered] = useState(false);     // walked through the front doors (headphones notice done)
  const [leaving, setLeaving] = useState(false);      // the "Leave the theatre?" prompt is up
  const [exiting, setExiting] = useState(false);      // chose Leave: the exit-door scene is playing
  const [ready, setReady] = useState(false);       // opening splash finished
  const [idx, setIdx] = useState(startIndex ?? 0);
  // 'lobby' = pick a screen; 'film' = one project's film. Opened with a startIndex → straight to that film.
  const [view, setView] = useState<'lobby' | 'film'>(startIndex === undefined ? 'lobby' : 'film');
  const [hover, setHover] = useState<number | null>(null);
  const fromLobby = useRef(startIndex === undefined);
  const direct = startIndex !== undefined;       // opened from a screen on the page → IMAX start, straight into that film
  const introMs = direct ? OPENING_MS : 1800;
  const impactDone = useRef(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [finished, setFinished] = useState(false);

  const tRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const fillRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const tcRef = useRef<HTMLSpanElement>(null);

  const [lead, setLead] = useState(false);          // waiting for the next bar line before a film starts

  // A film should start on a bar line of the song. If the song is playing, start the
  // clock where the music is: shortly into the first bar, or a brief beat-wait before it.
  const startOffset = useCallback(() => {
    const ph = cinema.barPhase();
    if (ph === null) return 0;
    const x = (ph * 1000 + LEAD_MS) % BAR_MS;
    return x <= 1100 ? x : x - BAR_MS;
  }, []);

  const goTo = useCallback((i: number, carry?: number) => {
    tRef.current = carry ?? startOffset();
    setLead(tRef.current < 0);
    setIdx(i);
    setView('film');
    setPhaseIdx(0);
    setFinished(false);
    setPlaying(true);
  }, [startOffset]);

  const backToLobby = useCallback(() => {
    setView('lobby');
    setFinished(false);
    setPlaying(true);
    setLead(false);
    setHover(null);
  }, []);

  // Lock the page behind us, flag it for other components, focus the dialog
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.dataset.cinema = '1';
    const prevFocus = document.activeElement as HTMLElement | null;
    rootRef.current?.focus();
    return () => {
      cinema.stopScore();
      document.body.style.overflow = prevOverflow;
      delete document.documentElement.dataset.cinema;
      prevFocus?.focus?.();
    };
  }, []);

  // Through the doors: the film score fades in under the opening
  useEffect(() => {
    if (!entered) return;
    cinema.riser(1.6);
    cinema.startScore();
    // Opening splash: at least 1.8 s, and wait (briefly) until we know whether the song is loaded
    const t0 = performance.now();
    const iv = window.setInterval(() => {
      const el = performance.now() - t0;
      if ((el >= introMs && !cinema.trackLoading()) || el >= introMs + 2700) { clearInterval(iv); setReady(true); }
    }, 100);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entered]);

  // Leaving: the music stops the instant the prompt appears, and the film holds
  const askLeave = useCallback(() => setLeaving(true), []);
  const stay = useCallback(() => setLeaving(false), []);
  // Leave: the song is cut at once, then the exit door scene plays before the theatre closes
  const leaveNow = useCallback(() => { cinema.stopScore(true); setLeaving(true); setExiting(true); }, []);

  // First film starts on a bar line too
  useEffect(() => {
    if (!ready || view !== 'film') return;
    tRef.current = startOffset();
    setLead(tRef.current < 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, startOffset]);

  // The single clock
  useEffect(() => {
    if (!ready || view !== 'film' || !playing || finished || leaving) return;
    const tl = timelines[idx];
    let raf = 0;
    let last = 0;
    const tick = (ts: number) => {
      const dt = last ? Math.min(64, ts - last) : 0;
      last = ts;
      tRef.current += dt;

      // Lock the film's bar clock to the song's, and pulse the picture on every beat
      const ph = cinema.barPhase();
      if (ph !== null) {
        const filmPh = ((tRef.current % BAR_MS) + BAR_MS) % BAR_MS;
        let e = ph * 1000 + LEAD_MS - filmPh;
        e = ((((e + BAR_MS / 2) % BAR_MS) + BAR_MS) % BAR_MS) - BAR_MS / 2;
        const cap = dt * 0.15; // glide, never jump
        tRef.current += Math.max(-cap, Math.min(cap, e));
        const into = (ph % BEAT_S) / BEAT_S;
        rootRef.current?.style.setProperty('--beat', String(Math.pow(1 - into, 2.5) * (ph < BEAT_S ? 1 : 0.6)));
      }

      if (tRef.current >= tl.total) {
        setFinished(true); setPlaying(false); // the film ends — THE END, no auto-advance
        return;
      }
      const isLead = tRef.current < 0;
      setLead(c => (c === isLead ? c : isLead));
      let pi = 0;
      while (pi < tl.phases.length - 1 && tRef.current >= tl.phases[pi].start + tl.phases[pi].dur) pi++;
      setPhaseIdx(c => (c === pi ? c : pi));
      tl.phases.forEach((ph, k) => {
        const f = fillRefs.current[k];
        if (f) f.style.transform = `scaleX(${Math.max(0, Math.min(1, (tRef.current - ph.start) / ph.dur))})`;
      });
      if (tcRef.current) {
        const s = Math.max(0, tRef.current) / 1000;
        tcRef.current.textContent = `${two(Math.floor(s / 60))}:${two(Math.floor(s % 60))}:${two(Math.floor((s % 1) * 24))}`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, view, playing, finished, leaving, idx, timelines]);

  // Progress segments (one per part of this film): all full once it has ended, empty on a fresh start
  useEffect(() => {
    fillRefs.current.forEach(el => { if (el) el.style.transform = `scaleX(${finished ? 1 : 0})`; });
  }, [idx, finished, view]);

  // The score builds across the reel (synth fallback); pause stops the music
  useEffect(() => { cinema.scoreIntensity(n > 1 ? idx / (n - 1) : 1); }, [idx, n]);
  const pauseMixInit = useRef(true);
  useEffect(() => {
    if (pauseMixInit.current) { pauseMixInit.current = false; return; } // keep the opening fade-in intact
    cinema.pauseScore(!playing || leaving); // pausing the film (or the leave prompt) really stops the music
    if (!playing || leaving) rootRef.current?.style.setProperty('--beat', '0');
  }, [playing, leaving]);

  // Sound design (all no-ops when sound is off)
  const phase = timelines[idx].phases[phaseIdx];
  useEffect(() => {
    if (!ready || view !== 'film') return;
    if (finished) { cinema.impact(); cinema.scoreSwell(1.8); return; }
    if (phase.kind === 'studio' && impactDone.current) cinema.whoosh();
    else if (phase.kind === 'title') { cinema.scoreSwell(); if (!impactDone.current) { impactDone.current = true; cinema.impact(); } else cinema.shing(); }
    else if (phase.kind === 'scene') cinema.tick(phase.n);
  }, [ready, view, finished, idx, phase.kind, phase.n]);

  const next = useCallback(() => { if (idx < n - 1) goTo(idx + 1); else { setFinished(true); setPlaying(false); } }, [idx, n, goTo]);
  const prev = useCallback(() => { if (finished || tRef.current > 2500) goTo(idx); else goTo(Math.max(0, idx - 1)); }, [finished, idx, goTo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (exiting) return;
      if (leaving) { if (e.key === 'Escape') { e.preventDefault(); stay(); } return; }   // the prompt owns the keys
      if (e.key === 'Escape') { e.preventDefault(); if (entered && view === 'film' && fromLobby.current) backToLobby(); else askLeave(); }
      else if (e.key === 'm' || e.key === 'M') toggleSound();
      else if (!entered || view !== 'film') return;
      else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) { e.preventDefault(); if (!finished) setPlaying(p => !p); }
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, finished, toggleSound, view, backToLobby, leaving, exiting, entered, askLeave, stay]);

  const p = projects[idx];
  const inLobby = view === 'lobby';
  const theme = themeOf(p);
  const accent = theme.accent;
  const barH = inLobby ? BAR_FOR.IMAX : BAR_FOR[theme.format];
  // The backdrop previews whichever screen you point at in the lobby
  const bIdx = inLobby ? hover : idx;
  const bTheme = bIdx === null ? DEFAULT_THEME : themeOf(projects[bIdx]);
  const bAccent = bTheme.accent;
  const bFormat: Format | null = bIdx === null ? null : bTheme.format;
  const total = timelines[idx].total;
  const nextProject = idx < n - 1 ? projects[idx + 1] : null;

  return (
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Projects theatre"
      tabIndex={-1}
      className={`fixed inset-0 overflow-hidden${!ready && direct ? ' tb-opening' : ''}`}
      style={{ zIndex: 180, backgroundColor: '#02050a', outline: 'none', overscrollBehavior: 'contain' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}
    >
      <style>{CSS}</style>

      {/* ── Backdrop: slow push-in, accent glow, light sweep, ghost numeral ── */}
      <div className="absolute inset-0 overflow-hidden">
        <div
          key={`bg-${view}-${bIdx}`}
          style={{
            position: 'absolute', inset: '-6%',
            background: `radial-gradient(ellipse at 28% 30%, ${hexA(accent, 0.22)} 0%, transparent 55%),
                         radial-gradient(ellipse at 78% 78%, rgba(var(--color-primary-rgb), 0.12) 0%, transparent 50%),
                         linear-gradient(180deg, #03070d, #02050a)`,
            animation: `tb-zoom ${inLobby ? 24000 : total}ms linear forwards`,
            animationPlayState: playing ? 'running' : 'paused',
          }}
        />
        {(!inLobby || bIdx !== null) && (bFormat === 'SCREENX'
          ? <div key={`art-${view}-${bIdx}`} className="absolute inset-0">
              <CurvedScreen accent={bAccent} angle={11} side={3} center={0.34} depth={80} style={{ top: '11%', bottom: '11%', left: '1.5%', right: '1.5%' }}
                render={() => <TheatreArt kind={bTheme.art} accent={bAccent} />} />
            </div>
          : <TheatreArt key={`art-${view}-${bIdx}`} kind={bTheme.art} accent={bAccent} />)}
        {bFormat && <FormatFX key={`fx-${view}-${bIdx}`} format={bFormat} accent={bAccent} />}
        <div
          key={`sw-${view}-${idx}-${phase.kind}`}
          style={{
            position: 'absolute', top: 0, bottom: 0, left: 0, width: '38%',
            background: `linear-gradient(90deg, transparent, ${hexA(bAccent, 0.1)}, transparent)`,
            animation: 'tb-sweep 3.4s ease-in-out forwards',
            animationPlayState: playing ? 'running' : 'paused',
          }}
        />
        <div
          aria-hidden
          style={{
            position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 'calc(var(--beat, 0) * 0.55)',
            background: `radial-gradient(ellipse at 50% 55%, ${hexA(bAccent, 0.22)} 0%, transparent 62%)`,
          }}
        />
        <span
          aria-hidden
          style={{
            position: 'absolute', right: '-2vw', bottom: '-6vw', fontWeight: 900, lineHeight: 1,
            fontSize: 'clamp(10rem, 34vw, 30rem)', color: 'transparent',
            WebkitTextStroke: `1.5px ${hexA(bAccent, 0.12)}`, userSelect: 'none',
          }}
        >
          {bIdx !== null && two(bIdx + 1)}
        </span>
      </div>

      {/* ── Stage ── */}
      <div className="absolute inset-x-0" style={{
        top: barH, bottom: barH, transition: 'top 0.9s cubic-bezier(0.22,1,0.36,1), bottom 0.9s cubic-bezier(0.22,1,0.36,1)',
        // 4DX: the whole picture kicks on every beat of the song
        transform: !inLobby && theme.format === 'FOURDX' ? 'translateY(calc(var(--beat, 0) * -7px))' : undefined,
      }}>
        <AnimatePresence mode="wait">
          {ready && view === 'film' && !lead && !finished && phase.kind === 'studio' && <Studio key={`st-${idx}`} p={p} idx={idx} total={n} accent={accent} theme={theme} />}
          {ready && view === 'film' && !lead && !finished && phase.kind === 'title' && <Title key={`ti-${idx}`} p={p} accent={accent} />}
          {ready && view === 'film' && !lead && !finished && phase.kind === 'scene' && <SceneCard key={`sc-${idx}-${phase.n}`} p={p} n={phase.n} accent={accent} dur={phase.dur} />}
          {ready && view === 'film' && !lead && !finished && phase.kind === 'end' && <EndCard key={`en-${idx}`} p={p} idx={idx} total={n} accent={accent} theme={theme} next={nextProject} playing={playing} dur={phase.dur} />}
        </AnimatePresence>

        {/* Opening splash */}
        <AnimatePresence>
          {entered && !ready && !direct && (
            <motion.div
              key="open"
              className="absolute inset-0 flex flex-col items-center justify-center text-center"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}
            >
              <motion.p
                initial={{ letterSpacing: '1em', opacity: 0 }} animate={{ letterSpacing: '0.5em', opacity: 1 }} transition={{ duration: 1.5, ease: 'easeOut' }}
                style={{ fontFamily: mono, fontSize: 'clamp(0.8rem, 2vw, 1.2rem)', color: 'var(--color-primary)', paddingLeft: '0.5em', textShadow: '0 0 20px rgba(var(--color-primary-rgb), 0.6)' }}
              >
                PROJECTS THEATRE
              </motion.p>
              <p style={{ fontFamily: mono, fontSize: '0.66rem', letterSpacing: '0.3em', color: '#6f857a', marginTop: 14 }}>
                {n} SCREENS · LIGHTS DOWN
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Lobby: choose a screen */}
        <AnimatePresence>
          {ready && inLobby && (
            <Lobby key="lobby" projects={projects} timelines={timelines} hover={hover} onHover={setHover} onPick={i => goTo(i)} />
          )}
        </AnimatePresence>

        {/* THE END — of this one film */}
        <AnimatePresence>
          {view === 'film' && finished && (
            <motion.div
              key={`the-end-${idx}`}
              className="absolute inset-0 flex flex-col items-center justify-center text-center px-6"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}
              style={{ overflowY: 'auto' }}
            >
              <motion.h2
                initial={{ opacity: 0, letterSpacing: '0.9em' }} animate={{ opacity: 1, letterSpacing: '0.38em' }} transition={{ duration: 1.6, ease: 'easeOut' }}
                style={{
                  fontWeight: 900, fontSize: 'clamp(2.4rem, 9vw, 6.5rem)', color: '#fff', paddingLeft: '0.38em',
                  textShadow: `0 0 40px ${hexA(accent, 0.6)}, 0 0 100px ${hexA(accent, 0.3)}`,
                }}
              >
                THE END
              </motion.h2>
              <p style={{ fontFamily: mono, fontSize: '0.7rem', letterSpacing: '0.26em', color: '#9fb5a8', marginTop: 12, textTransform: 'uppercase' }}>
                <span style={{ color: accent }}>{p.name}</span> · screen {two(idx + 1)} of {two(n)}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 30 }}>
                <button className="tb-btn" onClick={() => goTo(idx)}>↺ Replay</button>
                {nextProject && (
                  <button className="tb-btn" onClick={() => goTo(idx + 1)} style={{ color: themeOf(nextProject).accent, borderColor: hexA(themeOf(nextProject).accent, 0.5) }}>
                    ▶ Next screen · {nextProject.name}
                  </button>
                )}
                <button className="tb-btn" onClick={backToLobby}>▦ All screens</button>
                <button className="tb-btn" onClick={leaveNow}>✕ Back to portfolio</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {entered && !ready && direct && <IMAXOpening key="imax-open" idx={idx} total={n} theme={theme} />}
        {!entered && (
          <Entrance
            key="entrance"
            label={direct ? 'NOW SHOWING' : 'NOW SHOWING · ALL SCREENS'}
            ticket={direct ? `Screen ${two(idx + 1)} · ${FORMAT_INFO[theme.format].short.split(' · ')[0]} · ${p.name}` : `All ${n} screens · Projects theatre`}
            accent={direct ? accent : '#00ff41'}
            soundOn={soundOn} onSound={toggleSound} paused={leaving} onDone={() => setEntered(true)} onExit={askLeave}
          />
        )}
      </AnimatePresence>

      {/* ── Letterbox bars with the controls ── */}
      <motion.div
        className="absolute inset-x-0 top-0 flex items-center justify-between px-4 sm:px-8"
        style={{ height: barH, backgroundColor: '#000', zIndex: 20, transition: 'height 0.9s cubic-bezier(0.22,1,0.36,1)' }}
        initial={{ y: '-100%' }} animate={{ y: 0 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <span style={{ fontFamily: mono, fontSize: '0.66rem', letterSpacing: '0.22em', color: '#9fb5a8', textTransform: 'uppercase' }}>
          <span style={{ color: '#ff3b3b', animation: 'tb-blink 1.4s infinite', marginRight: 8 }}>●</span>
          {inLobby ? 'Lobby' : 'Now showing'}{!inLobby && !finished && <> · screen <span style={{ color: accent }}>{two(idx + 1)}</span>/{two(n)}</>}
        </span>
        <span className="tb-hide-sm" style={{ fontFamily: mono, fontSize: '0.66rem', letterSpacing: '0.22em', color: '#6f857a' }}>
          {inLobby ? `${n} screens` : finished ? 'END OF FEATURE' : <><span ref={tcRef}>00:00:00</span> · {p.name}</>}
        </span>
      </motion.div>

      <motion.div
        className="absolute inset-x-0 bottom-0 flex items-center gap-3 px-4 sm:px-8"
        style={{ height: barH, backgroundColor: '#000', zIndex: 20, transition: 'height 0.9s cubic-bezier(0.22,1,0.36,1)' }}
        initial={{ y: '100%' }} animate={{ y: 0 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        {inLobby ? (
          <>
            <button className="tb-btn" onClick={askLeave} aria-label="Leave the theatre">← <span className="tb-hide-sm">Back to portfolio</span></button>
            <p className="tb-hide-sm" style={{ flex: 1, textAlign: 'center', fontFamily: mono, fontSize: '0.62rem', letterSpacing: '0.2em', color: '#6f857a', textTransform: 'uppercase' }}>
              Point at a screen to preview · click to play
            </p>
            <span style={{ flex: 1 }} className="tb-show-sm" />
          </>
        ) : (
          <div className="tb-ctl" style={{ display: 'contents' }}>
            <button className="tb-btn" onClick={backToLobby} aria-label="All screens" title="All screens">▦</button>
            <button className="tb-btn" onClick={prev} aria-label="Previous screen">⏮</button>
            <button
              className="tb-btn" aria-label={playing ? 'Pause' : 'Play'}
              onClick={() => { if (finished) goTo(idx); else setPlaying(v => !v); }}
              style={{ minWidth: 46, color: accent, borderColor: hexA(accent, 0.5) }}
            >
              {finished ? '↺' : playing ? '❚❚' : '▶'}
            </button>
            <button className="tb-btn" onClick={next} aria-label="Next screen">⏭</button>

            <div style={{ flex: 1, display: 'flex', gap: 4, minWidth: 0, margin: '0 6px' }}>
              {timelines[idx].phases.map((ph, k) => (
                <div key={k} className="tb-seg" style={{ flex: `${ph.dur} 1 0`, cursor: 'default' }}
                  title={ph.kind === 'scene' ? `Scene ${ph.n + 1}` : ph.kind === 'end' ? 'End credits' : ph.kind === 'studio' ? 'Opening' : 'Title'}>
                  <span>
                    <span
                      ref={el => { fillRefs.current[k] = el; }}
                      style={{ display: 'block', height: '100%', transformOrigin: 'left', transform: 'scaleX(0)', background: accent }}
                    />
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <button className="tb-btn" onClick={toggleSound} aria-pressed={soundOn} aria-label={soundOn ? 'Mute' : 'Sound on'}>
          {soundOn ? '♪ On' : '♪ Off'}
        </button>
        <button className="tb-btn" onClick={askLeave} aria-label="Exit the theatre">✕ <span className="tb-hide-sm">Exit</span></button>
      </motion.div>

      <AnimatePresence>
        {leaving && !exiting && <LeavePrompt key="leave" accent={direct || !inLobby ? accent : '#00ff41'} onStay={stay} onLeave={leaveNow} />}
      </AnimatePresence>

      {exiting && <ExitScene filmName={direct || !inLobby ? p.name : 'Projects theatre'} accent={direct || !inLobby ? accent : '#00ff41'} onDone={onClose} />}

      {/* Film grain + vignette */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 30 }}>
        <div className="tb-grain" />
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.6) 100%)' }} />
      </div>
    </motion.div>
  );
}

export default function ProjectsTheatre({
  open, onClose, projects, startIndex,
}: {
  open: boolean; onClose: () => void; projects: Project[]; startIndex?: number;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && <Reel key="reel" projects={projects} onClose={onClose} startIndex={startIndex} />}
    </AnimatePresence>,
    document.body,
  );
}
