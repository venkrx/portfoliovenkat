'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaGithub } from 'react-icons/fa';
import { cinema, BAR_S, BEAT_S } from '@/lib/cinemaAudio';
import { useTheatre } from './TheatreContext';
import type { Project } from './Projects';
import TheatreArt, { THEMES, DEFAULT_THEME, FORMAT_LABEL, type Theme } from './TheatreArt';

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
const BAR_FOR = { IMAX: 'clamp(54px, 7.5vh, 74px)', SCOPE: 'clamp(70px, 14vh, 128px)' } as const;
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
  @media (max-width: 640px) { .tb-hide-sm { display: none !important; } }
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
        Feature {two(idx + 1)} of {two(total)} · {FORMAT_LABEL[theme.format]}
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
            {role(theme.format === 'IMAX' ? 'Presented in' : 'Shot in', theme.format === 'IMAX' ? 'IMAX · 1.43:1' : 'CinemaScope · 2.39:1')}
            {cinema.hasTrack() && role('Music', 'LUZ — HDN')}
            {role('Special thanks', ['The open-source community', 'Everyone who read the code'])}
            <p style={{ fontFamily: mono, fontSize: '0.62rem', letterSpacing: '0.2em', color: '#6f857a', marginTop: 8 }}>© 2026 K S VENKATRAM · FEATURE {two(idx + 1)} OF {two(total)}</p>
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
        <div style={{ marginTop: 14, width: 'min(340px, 70vw)' }}>
          <p style={{ fontFamily: mono, fontSize: '0.6rem', letterSpacing: '0.22em', color: '#6f857a', textTransform: 'uppercase', marginBottom: 6, textAlign: 'center' }}>
            {next
              ? <>Up next · <span style={{ color: '#cfe3d6' }}>{next.name}</span> · {two(idx + 2)}/{two(total)}</>
              : <>Final feature · {two(idx + 1)}/{two(total)}</>}
          </p>
          <div style={{ height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
            <div style={{
              height: '100%', background: accent, transformOrigin: 'left',
              animation: `tb-next ${dur}ms linear forwards`, animationPlayState: playing ? 'running' : 'paused',
            }} />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ── The cinema ─────────────────────────────────────────────────────────────
function Reel({ projects, onClose, startIndex }: { projects: Project[]; onClose: () => void; startIndex: number }) {
  const { soundOn, toggleSound } = useTheatre();
  const n = projects.length;
  const timelines = useMemo(() => projects.map(buildTimeline), [projects]);

  const [ready, setReady] = useState(false);       // opening splash finished
  const [idx, setIdx] = useState(startIndex);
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
    setPhaseIdx(0);
    setFinished(false);
    setPlaying(true);
  }, [startOffset]);

  // Lock the page behind us, flag it for other components, focus the dialog
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.dataset.cinema = '1';
    const prevFocus = document.activeElement as HTMLElement | null;
    rootRef.current?.focus();
    cinema.riser(1.6);
    cinema.startScore(); // the film score fades in under the opening
    // Opening splash: at least 1.8 s, and wait (briefly) until we know whether the song is loaded
    const t0 = performance.now();
    const iv = window.setInterval(() => {
      const el = performance.now() - t0;
      if ((el >= 1800 && !cinema.trackLoading()) || el >= 4500) { clearInterval(iv); setReady(true); }
    }, 100);
    return () => {
      clearInterval(iv);
      cinema.stopScore();
      document.body.style.overflow = prevOverflow;
      delete document.documentElement.dataset.cinema;
      prevFocus?.focus?.();
    };
  }, []);

  // First film starts on a bar line too
  useEffect(() => {
    if (!ready) return;
    tRef.current = startOffset();
    setLead(tRef.current < 0);
  }, [ready, startOffset]);

  // The single clock
  useEffect(() => {
    if (!ready || !playing || finished) return;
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
        const over = tRef.current - tl.total;
        if (idx < n - 1) goTo(idx + 1, over); else { setFinished(true); setPlaying(false); }
        return;
      }
      const isLead = tRef.current < 0;
      setLead(c => (c === isLead ? c : isLead));
      let pi = 0;
      while (pi < tl.phases.length - 1 && tRef.current >= tl.phases[pi].start + tl.phases[pi].dur) pi++;
      setPhaseIdx(c => (c === pi ? c : pi));
      const f = fillRefs.current[idx];
      if (f) f.style.transform = `scaleX(${Math.max(0, tRef.current) / tl.total})`;
      if (tcRef.current) {
        const s = Math.max(0, tRef.current) / 1000;
        tcRef.current.textContent = `${two(Math.floor(s / 60))}:${two(Math.floor(s % 60))}:${two(Math.floor((s % 1) * 24))}`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, playing, finished, idx, n, timelines, goTo]);

  // Chapter segments: everything before the current film is full, after is empty
  useEffect(() => {
    fillRefs.current.forEach((el, i) => { if (el) el.style.transform = `scaleX(${i < idx || finished ? 1 : 0})`; });
  }, [idx, finished, ready]);

  // The score builds across the reel (synth fallback); pause stops the music
  useEffect(() => { cinema.scoreIntensity(n > 1 ? idx / (n - 1) : 1); }, [idx, n]);
  const pauseMixInit = useRef(true);
  useEffect(() => {
    if (pauseMixInit.current) { pauseMixInit.current = false; return; } // keep the opening fade-in intact
    cinema.pauseScore(!playing); // pausing the film really pauses the music
    if (!playing) rootRef.current?.style.setProperty('--beat', '0');
  }, [playing]);

  // Sound design (all no-ops when sound is off)
  const phase = timelines[idx].phases[phaseIdx];
  useEffect(() => {
    if (!ready) return;
    if (finished) { cinema.impact(); cinema.scoreIntensity(1); cinema.scoreSwell(1.8); return; }
    if (phase.kind === 'studio' && idx > 0) cinema.whoosh();
    else if (phase.kind === 'title') { cinema.scoreSwell(); if (idx === startIndex) cinema.impact(); else cinema.shing(); }
    else if (phase.kind === 'scene') cinema.tick(phase.n);
  }, [ready, finished, idx, phase.kind, phase.n, startIndex]);

  const next = useCallback(() => { if (idx < n - 1) goTo(idx + 1); else { setFinished(true); setPlaying(false); } }, [idx, n, goTo]);
  const prev = useCallback(() => { if (finished) goTo(n - 1); else if (tRef.current > 2500) goTo(idx); else goTo(Math.max(0, idx - 1)); }, [finished, idx, n, goTo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) { e.preventDefault(); if (!finished) setPlaying(p => !p); }
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'm' || e.key === 'M') toggleSound();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, next, prev, finished, toggleSound]);

  const p = projects[idx];
  const theme = themeOf(p);
  const accent = theme.accent;
  const barH = BAR_FOR[theme.format];
  const total = timelines[idx].total;
  const nextProject = idx < n - 1 ? projects[idx + 1] : null;

  return (
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Projects theatre"
      tabIndex={-1}
      className="fixed inset-0 overflow-hidden"
      style={{ zIndex: 180, backgroundColor: '#02050a', outline: 'none', overscrollBehavior: 'contain' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}
    >
      <style>{CSS}</style>

      {/* ── Backdrop: slow push-in, accent glow, light sweep, ghost numeral ── */}
      <div className="absolute inset-0 overflow-hidden">
        <div
          key={`bg-${idx}`}
          style={{
            position: 'absolute', inset: '-6%',
            background: `radial-gradient(ellipse at 28% 30%, ${hexA(accent, 0.22)} 0%, transparent 55%),
                         radial-gradient(ellipse at 78% 78%, rgba(var(--color-primary-rgb), 0.12) 0%, transparent 50%),
                         linear-gradient(180deg, #03070d, #02050a)`,
            animation: `tb-zoom ${total}ms linear forwards`,
            animationPlayState: playing ? 'running' : 'paused',
          }}
        />
        <TheatreArt key={`art-${idx}`} kind={theme.art} accent={accent} />
        <div
          key={`sw-${idx}-${phase.kind}`}
          style={{
            position: 'absolute', top: 0, bottom: 0, left: 0, width: '38%',
            background: `linear-gradient(90deg, transparent, ${hexA(accent, 0.1)}, transparent)`,
            animation: 'tb-sweep 3.4s ease-in-out forwards',
            animationPlayState: playing ? 'running' : 'paused',
          }}
        />
        <div
          aria-hidden
          style={{
            position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 'calc(var(--beat, 0) * 0.55)',
            background: `radial-gradient(ellipse at 50% 55%, ${hexA(accent, 0.22)} 0%, transparent 62%)`,
          }}
        />
        <span
          aria-hidden
          style={{
            position: 'absolute', right: '-2vw', bottom: '-6vw', fontWeight: 900, lineHeight: 1,
            fontSize: 'clamp(10rem, 34vw, 30rem)', color: 'transparent',
            WebkitTextStroke: `1.5px ${hexA(accent, 0.12)}`, userSelect: 'none',
          }}
        >
          {two(idx + 1)}
        </span>
      </div>

      {/* ── Stage ── */}
      <div className="absolute inset-x-0" style={{ top: barH, bottom: barH, transition: 'top 0.9s cubic-bezier(0.22,1,0.36,1), bottom 0.9s cubic-bezier(0.22,1,0.36,1)' }}>
        <AnimatePresence mode="wait">
          {ready && !lead && !finished && phase.kind === 'studio' && <Studio key={`st-${idx}`} p={p} idx={idx} total={n} accent={accent} theme={theme} />}
          {ready && !lead && !finished && phase.kind === 'title' && <Title key={`ti-${idx}`} p={p} accent={accent} />}
          {ready && !lead && !finished && phase.kind === 'scene' && <SceneCard key={`sc-${idx}-${phase.n}`} p={p} n={phase.n} accent={accent} dur={phase.dur} />}
          {ready && !lead && !finished && phase.kind === 'end' && <EndCard key={`en-${idx}`} p={p} idx={idx} total={n} accent={accent} theme={theme} next={nextProject} playing={playing} dur={phase.dur} />}
        </AnimatePresence>

        {/* Opening splash */}
        <AnimatePresence>
          {!ready && (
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
                {n} FEATURES · LIGHTS DOWN
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* THE END */}
        <AnimatePresence>
          {finished && (
            <motion.div
              key="the-end"
              className="absolute inset-0 flex flex-col items-center justify-center text-center px-6"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}
              style={{ overflowY: 'auto' }}
            >
              <motion.h2
                initial={{ opacity: 0, letterSpacing: '0.9em' }} animate={{ opacity: 1, letterSpacing: '0.38em' }} transition={{ duration: 1.6, ease: 'easeOut' }}
                style={{
                  fontWeight: 900, fontSize: 'clamp(2.4rem, 9vw, 6.5rem)', color: '#fff', paddingLeft: '0.38em',
                  textShadow: '0 0 40px rgba(var(--color-primary-rgb), 0.6), 0 0 100px rgba(var(--color-primary-rgb), 0.3)',
                }}
              >
                THE END
              </motion.h2>
              <p style={{ fontFamily: mono, fontSize: '0.7rem', letterSpacing: '0.26em', color: '#9fb5a8', marginTop: 12, textTransform: 'uppercase' }}>
                {n} features screened · thanks for watching
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', maxWidth: '52rem', margin: '26px 0' }}>
                {projects.map((q, i) => (
                  <button key={q.id} className="tb-btn" onClick={() => goTo(i)} style={{ textTransform: 'none', letterSpacing: '0.04em', fontSize: '0.74rem' }}>
                    <span style={{ color: themeOf(q).accent }}>{two(i + 1)}</span> {q.name}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="tb-btn" onClick={() => goTo(0)}>↺ Replay all</button>
                <button className="tb-btn" onClick={onClose}>✕ Back to portfolio</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Letterbox bars with the controls ── */}
      <motion.div
        className="absolute inset-x-0 top-0 flex items-center justify-between px-4 sm:px-8"
        style={{ height: barH, backgroundColor: '#000', zIndex: 20, transition: 'height 0.9s cubic-bezier(0.22,1,0.36,1)' }}
        initial={{ y: '-100%' }} animate={{ y: 0 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <span style={{ fontFamily: mono, fontSize: '0.66rem', letterSpacing: '0.22em', color: '#9fb5a8', textTransform: 'uppercase' }}>
          <span style={{ color: '#ff3b3b', animation: 'tb-blink 1.4s infinite', marginRight: 8 }}>●</span>
          Now showing{!finished && <> · <span style={{ color: accent }}>{two(idx + 1)}</span>/{two(n)}</>}
        </span>
        <span className="tb-hide-sm" style={{ fontFamily: mono, fontSize: '0.66rem', letterSpacing: '0.22em', color: '#6f857a' }}>
          {finished ? 'END OF REEL' : <><span ref={tcRef}>00:00:00</span> · {p.name}</>}
        </span>
      </motion.div>

      <motion.div
        className="absolute inset-x-0 bottom-0 flex items-center gap-3 px-4 sm:px-8"
        style={{ height: barH, backgroundColor: '#000', zIndex: 20, transition: 'height 0.9s cubic-bezier(0.22,1,0.36,1)' }}
        initial={{ y: '100%' }} animate={{ y: 0 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <button className="tb-btn" onClick={prev} aria-label="Previous feature">⏮</button>
        <button
          className="tb-btn" aria-label={playing ? 'Pause' : 'Play'}
          onClick={() => { if (finished) goTo(0); else setPlaying(v => !v); }}
          style={{ minWidth: 46, color: accent, borderColor: hexA(accent, 0.5) }}
        >
          {finished ? '↺' : playing ? '❚❚' : '▶'}
        </button>
        <button className="tb-btn" onClick={next} aria-label="Next feature">⏭</button>

        <div style={{ flex: 1, display: 'flex', gap: 4, minWidth: 0, margin: '0 6px' }}>
          {projects.map((q, i) => (
            <button key={q.id} className="tb-seg" title={`${two(i + 1)} · ${q.name}`} aria-label={`Play ${q.name}`} onClick={() => goTo(i)}>
              <span>
                <span
                  ref={el => { fillRefs.current[i] = el; }}
                  style={{ display: 'block', height: '100%', transformOrigin: 'left', transform: 'scaleX(0)', background: themeOf(q).accent }}
                />
              </span>
            </button>
          ))}
        </div>

        <button className="tb-btn" onClick={toggleSound} aria-pressed={soundOn} aria-label={soundOn ? 'Mute' : 'Sound on'}>
          {soundOn ? '♪ On' : '♪ Off'}
        </button>
        <button className="tb-btn" onClick={onClose} aria-label="Close theatre">✕ <span className="tb-hide-sm">Exit</span></button>
      </motion.div>

      {/* Film grain + vignette */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 30 }}>
        <div className="tb-grain" />
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.6) 100%)' }} />
      </div>
    </motion.div>
  );
}

export default function ProjectsTheatre({
  open, onClose, projects, startIndex = 0,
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
