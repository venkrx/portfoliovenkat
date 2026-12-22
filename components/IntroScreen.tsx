'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useHeroNameRect } from './HeroNameContext';
import { useTheatre } from './TheatreContext';
import { cinema } from '@/lib/cinemaAudio';

// ── Timeline (ms from the moment the viewer enters) ─────────────────────────
//   0      letterbox bars slide in, ambience swells
//   500    riser starts
//   650–3250  rapid-cut montage of keywords, accelerating, ticking
//   3250   blackout — a beat of silence
//   3700   IMPACT: white flash, boom, bars open to full frame, name slams in
//   ~8000  dissolve into the hero (whose green glow wave then plays)
const MONTAGE_START = 650;
const MONTAGE_END = 3250;
const IMPACT_AT = 3700;
const EXIT_AT = IMPACT_AT + 4300;
const DISSOLVE_MS = 700;
const MIN_SKIP_MS = 700; // ignore stray clicks right after entering
const BAR_VH = 13; // letterbox bar height

const NAME = 'K S Venkatram';
const NAME_LETTERS = NAME.split('');
const BOOT_LINE = '> welcome_to_the_portfolio()';
const NAME_FONT_CLASS = 'text-5xl md:text-7xl lg:text-8xl font-bold whitespace-nowrap';
const EXPO_EASE = [0.22, 1, 0.36, 1] as const;
const BLACK = '#02050a';

const WORDS = [
  'VISION', 'AGENTS', 'RAG', 'LLM', 'PYTORCH', 'YOLO', 'TRANSFORMERS', 'NEXT.JS',
  'FASTAPI', 'EDGE AI', 'IEEE', 'AMRITA', 'MULTIMODAL', 'PGVECTOR', 'DETR', 'RE-ID',
  'BUILD WITH INDIA', 'FULL-STACK', 'OPENCV', 'K S V',
];

// Cut times for the montage: starts slow, accelerates to ~70ms per cut.
const FLASH_TIMES: number[] = (() => {
  const out: number[] = [];
  let t = MONTAGE_START;
  let interval = 300;
  while (t < MONTAGE_END) {
    out.push(t);
    t += interval;
    interval = Math.max(70, interval * 0.88);
  }
  return out;
})();

// Closed captions — a theatre in-joke that doubles as pacing.
const CAPTIONS: { at: number; text: string }[] = [
  { at: 350, text: '[ projector whirs to life ]' },
  { at: 1300, text: '[ tension builds ]' },
  { at: MONTAGE_END + 50, text: '[ silence ]' },
  { at: IMPACT_AT + 120, text: '[ deep, resonant boom ]' },
  { at: IMPACT_AT + 2100, text: '“K S Venkatram.”' },
];

const SPARKS = [
  { top: '28%', left: '24%', size: 6, delay: 0 },
  { top: '68%', left: '70%', size: 4, delay: 0.6 },
  { top: '22%', left: '74%', size: 5, delay: 1.1 },
  { top: '72%', left: '22%', size: 4, delay: 1.7 },
  { top: '46%', left: '12%', size: 3, delay: 2.3 },
  { top: '18%', left: '48%', size: 3, delay: 2.9 },
];

// Embers thrown outward by the impact (deterministic — no hydration concerns)
const EMBERS = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2 + ((i * 17) % 10) / 30;
  const d = 140 + ((i * 53) % 100) * 3.2;
  return {
    x: Math.cos(a) * d,
    y: Math.sin(a) * d * 0.6,
    s: 2 + (i % 4),
    dur: 0.9 + ((i * 11) % 10) / 12,
    c: i % 3 === 0 ? '#00e5ff' : '#00ff41',
  };
});

// Dust floating in the projector beam on the entry gate
const MOTES = Array.from({ length: 16 }, (_, i) => ({
  left: 18 + ((i * 37) % 64),
  top: 30 + ((i * 53) % 55),
  size: 2 + (i % 3),
  dur: 7 + (i % 5) * 1.6,
  delay: (i * 0.9) % 6,
  mx: ((i * 29) % 60) - 30,
}));

const CSS = `
  @keyframes intro-grain {
    0%   { transform: translate(0, 0); }
    20%  { transform: translate(-6%, -9%); }
    40%  { transform: translate(7%, 4%); }
    60%  { transform: translate(-3%, 8%); }
    80%  { transform: translate(5%, -6%); }
    100% { transform: translate(0, 0); }
  }
  .intro-grain {
    position: absolute; inset: -50%; width: 200%; height: 200%;
    pointer-events: none; opacity: 0.075; mix-blend-mode: screen;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
    animation: intro-grain 0.8s steps(1) infinite;
  }
  @keyframes intro-flicker {
    0%, 100% { opacity: 0.9; } 8% { opacity: 0.7; } 12% { opacity: 1; }
    30% { opacity: 0.82; } 55% { opacity: 0.95; } 70% { opacity: 0.74; }
  }
  @keyframes intro-mote {
    0%   { transform: translate(0, 0); opacity: 0; }
    20%  { opacity: 0.7; }
    100% { transform: translate(var(--mx), -130px); opacity: 0; }
  }
  @keyframes intro-pop {
    from { transform: scale(1.1); } to { transform: scale(1); }
  }
  @keyframes intro-btn-pulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(0,255,65,0.35), 0 0 24px rgba(0,255,65,0.22); }
    50%      { box-shadow: 0 0 0 14px rgba(0,255,65,0), 0 0 38px rgba(0,255,65,0.42); }
  }
  .intro-btn { animation: intro-btn-pulse 2.4s ease-in-out infinite; transition: background-color .25s, color .25s, transform .25s !important; }
  .intro-btn:hover { background-color: #00ff41 !important; color: #02050a !important; transform: scale(1.04); }
  .intro-flash { animation: intro-pop 0.14s ease-out; }
  .intro-glint {
    color: transparent;
    background: linear-gradient(100deg, transparent 35%, rgba(255,255,255,0.95) 50%, transparent 65%);
    background-size: 300% 100%;
    background-position: 100% 0;
    -webkit-background-clip: text;
    background-clip: text;
  }
  .intro-glint.go { animation: intro-glint-sweep 0.9s ease-in-out forwards; animation-delay: var(--d); }
  @keyframes intro-glint-sweep {
    from { background-position: 100% 0; } to { background-position: 0% 0; }
  }
`;

// One hard-cut flash frame of the montage
function FlashCard({ k }: { k: number }) {
  const word = WORDS[k % WORDS.length];
  const variant = k % 5;
  const inverted = variant === 3;
  const outline = variant === 4;
  const color = ['#00ff41', '#ffffff', '#00e5ff', BLACK, '#00ff41'][variant];
  const rot = ((k * 37) % 9) - 4;
  const dx = ((k * 53) % 21) - 10;
  const scale = 0.9 + ((k * 29) % 7) / 20;
  const vw = Math.min(15, 150 / word.length);

  return (
    <div
      className="intro-flash absolute inset-0 flex items-center justify-center overflow-hidden"
      style={{ backgroundColor: inverted ? '#00ff41' : 'transparent' }}
    >
      {inverted && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'radial-gradient(rgba(2,5,10,0.28) 1.2px, transparent 1.6px)',
            backgroundSize: '8px 8px',
          }}
        />
      )}
      <div style={{ transform: `translateX(${dx}%) rotate(${rot}deg) scale(${scale})`, textAlign: 'center' }}>
        <span
          style={{
            display: 'block',
            fontSize: `clamp(2.2rem, ${vw}vw, 12rem)`,
            fontWeight: 900,
            letterSpacing: '-0.04em',
            lineHeight: 1,
            whiteSpace: 'nowrap',
            color: outline ? 'transparent' : color,
            WebkitTextStroke: outline ? '2px #00ff41' : undefined,
            textShadow: inverted || outline ? 'none' : `0 0 44px ${color}88`,
          }}
        >
          {word}
        </span>
        <span
          style={{
            display: 'block',
            marginTop: 14,
            fontFamily: 'ui-monospace, monospace',
            fontSize: '0.8rem',
            letterSpacing: '0.3em',
            color: inverted ? BLACK : 'rgba(0,255,65,0.7)',
          }}
        >
          {`// ${String(k + 1).padStart(2, '0')}`}
        </span>
      </div>
    </div>
  );
}

export default function IntroScreen() {
  const [stage, setStage] = useState<'off' | 'gate' | 'play'>('off');
  const [dissolving, setDissolving] = useState(false);
  const [flashIdx, setFlashIdx] = useState(-1);
  const [impact, setImpact] = useState(false);
  const [caption, setCaption] = useState('');

  const stageRef = useRef<'off' | 'gate' | 'play'>('off');
  const timers = useRef<number[]>([]);
  const playStartRef = useRef(0);
  const dismissedRef = useRef(false);
  const finishedRef = useRef(false);

  const { rect } = useHeroNameRect();
  const { setPhase, setSound } = useTheatre();

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    document.body.style.overflow = '';
    document.documentElement.removeAttribute('data-intro');
    try { sessionStorage.setItem('ksv-intro-seen', '1'); } catch { /* ignore */ }
    stageRef.current = 'off';
    setStage('off');
  }, []);

  const dismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    cinema.duck();
    setCaption('');
    setDissolving(true);
    // Hero's green name-glow wave starts as the curtain lifts.
    setPhase('done');
    // Backstop in case the backdrop's onAnimationComplete is missed.
    window.setTimeout(finish, DISSOLVE_MS + 150);
  }, [finish, setPhase]);

  // Decide whether to show the intro at all
  useEffect(() => {
    let seen = false;
    try { seen = !!sessionStorage.getItem('ksv-intro-seen'); } catch { /* ignore */ }
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (seen || reduceMotion) {
      document.documentElement.removeAttribute('data-intro');
      setPhase('done');
      return;
    }
    setPhase('intro');
    document.body.style.overflow = 'hidden';
    stageRef.current = 'gate';
    setStage('gate');
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [setPhase]);

  // The viewer's click on the gate: unlocks audio and starts the show
  const begin = useCallback((withSound: boolean) => {
    if (stageRef.current !== 'gate') return;
    stageRef.current = 'play';
    playStartRef.current = performance.now();
    setSound(withSound); // inside the click handler → browsers allow audio
    setStage('play');

    const at = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };

    at(500, () => cinema.riser((MONTAGE_END - 500) / 1000));
    FLASH_TIMES.forEach((t, k) => at(t, () => { setFlashIdx(k); cinema.tick(k); }));
    at(MONTAGE_END, () => setFlashIdx(-1));
    at(IMPACT_AT, () => {
      setImpact(true);
      cinema.impact();
      cinema.whoosh();
    });
    at(IMPACT_AT + 650, () => cinema.shing());
    CAPTIONS.forEach(c => at(c.at, () => setCaption(c.text)));
    at(EXIT_AT, dismiss);
  }, [setSound, dismiss]);

  // Any key skips (once the show is running)
  useEffect(() => {
    if (stage !== 'play') return;
    const onKey = () => {
      if (performance.now() - playStartRef.current > MIN_SKIP_MS) dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, dismiss]);

  if (stage === 'off') return null;

  // Hero reports its real position via a layout-timed effect before first
  // paint, so `rect` is essentially always already accurate here — the
  // fallback only covers a hypothetical missed report.
  const left = rect?.left ?? (typeof window !== 'undefined' ? window.innerWidth / 2 - 220 : 0);
  const top = rect?.top ?? (typeof window !== 'undefined' ? window.innerHeight / 2 - 70 : 0);
  const cx = left + (rect?.width ?? 440) / 2;
  const cy = top + (rect?.height ?? 110) / 2;
  const barsOpen = impact || dissolving;

  return (
    <motion.div
      className="fixed inset-0 z-[200] overflow-hidden"
      style={{ pointerEvents: dissolving ? 'none' : 'auto' }}
      onClick={() => {
        if (stageRef.current === 'play' && performance.now() - playStartRef.current > MIN_SKIP_MS) dismiss();
      }}
    >
      <style>{CSS}</style>

      {/* Solid backdrop — always cinema-black, whatever the site theme */}
      <motion.div
        className="absolute inset-0"
        style={{ backgroundColor: BLACK }}
        animate={{ opacity: dissolving ? 0 : 1 }}
        transition={{ duration: DISSOLVE_MS / 1000, ease: 'easeInOut' }}
        onAnimationComplete={() => {
          if (dissolving) finish();
        }}
      />

      {/* Ambient grid, matching the rest of the site */}
      <motion.div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(rgba(0,255,65,0.05) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0,255,65,0.05) 1px, transparent 1px)
          `,
          backgroundSize: '50px 50px',
        }}
        animate={{ opacity: dissolving ? 0 : 0.5 }}
        transition={{ duration: 0.5 }}
      />

      {/* Centre glow pulse — the site's green, dim until the hit, then blazing */}
      <motion.div
        className="absolute rounded-full pointer-events-none"
        style={{
          width: 760, height: 760,
          left: '50%', top: '50%', marginLeft: -380, marginTop: -380,
          background: 'radial-gradient(circle, rgba(0,255,65,0.16) 0%, transparent 68%)',
          filter: 'blur(50px)',
        }}
        animate={{
          scale: [1, 1.1, 1],
          opacity: dissolving ? 0 : impact ? [0.7, 1, 0.7] : [0.15, 0.35, 0.15],
        }}
        transition={
          dissolving
            ? { duration: 0.5 }
            : { duration: impact ? 3.6 : 2.4, repeat: Infinity, ease: 'easeInOut' }
        }
      />

      {/* ══ ENTRY GATE — "feature presentation", and the click that unlocks audio ══ */}
      <AnimatePresence>
        {stage === 'gate' && (
          <motion.div
            key="gate"
            className="absolute inset-0 z-[5] flex flex-col items-center justify-center px-6 text-center"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
          >
            {/* Projector beam */}
            <div
              className="absolute pointer-events-none"
              style={{
                top: '-6%', left: '50%', width: '78vw', height: '112vh', transform: 'translateX(-50%)',
                background: 'linear-gradient(180deg, rgba(0,255,65,0.13), rgba(0,229,255,0.03) 70%, transparent)',
                clipPath: 'polygon(46.5% 0, 53.5% 0, 100% 100%, 0 100%)',
                filter: 'blur(16px)',
                animation: 'intro-flicker 3.2s linear infinite',
              }}
            />
            {MOTES.map((m, i) => (
              <span
                key={i}
                className="absolute rounded-full pointer-events-none"
                style={{
                  left: `${m.left}%`, top: `${m.top}%`, width: m.size, height: m.size,
                  backgroundColor: 'rgba(200,255,220,0.8)',
                  ['--mx' as string]: `${m.mx}px`,
                  animation: `intro-mote ${m.dur}s ease-in-out ${m.delay}s infinite`,
                }}
              />
            ))}

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              style={{
                position: 'relative',
                fontFamily: 'ui-monospace, monospace', fontSize: '0.78rem',
                letterSpacing: '0.42em', color: 'var(--color-primary)',
              }}
            >
              FEATURE PRESENTATION
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, letterSpacing: '0.2em' }}
              animate={{ opacity: 1, letterSpacing: '0.5em' }}
              transition={{ duration: 1.6, delay: 0.4, ease: EXPO_EASE }}
              className="relative mt-5 mb-12 font-light"
              style={{ fontSize: 'clamp(1.3rem, 4.2vw, 2.6rem)', color: '#e8f4ff', paddingLeft: '0.5em' }}
            >
              K S VENKATRAM
            </motion.h1>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 1.0 }}
              className="relative flex flex-col items-center gap-5"
            >
              <button
                autoFocus
                onClick={e => { e.stopPropagation(); begin(true); }}
                className="intro-btn rounded-full px-9 py-3.5 font-semibold"
                style={{
                  fontFamily: 'ui-monospace, monospace', fontSize: '0.88rem', letterSpacing: '0.28em',
                  color: '#00ff41', backgroundColor: 'rgba(0,255,65,0.07)',
                  border: '1px solid rgba(0,255,65,0.65)',
                }}
              >
                ▶&nbsp;&nbsp;ENTER THE THEATRE
              </button>
              <button
                onClick={e => { e.stopPropagation(); begin(false); }}
                style={{
                  fontFamily: 'ui-monospace, monospace', fontSize: '0.7rem', letterSpacing: '0.16em',
                  color: 'rgba(168,192,216,0.65)', textDecoration: 'underline', textUnderlineOffset: 4,
                }}
              >
                enter without sound
              </button>
            </motion.div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.55 }}
              transition={{ duration: 1, delay: 1.6 }}
              className="absolute bottom-8 left-0 right-0"
              style={{
                fontFamily: 'ui-monospace, monospace', fontSize: '0.68rem',
                letterSpacing: '0.2em', color: 'rgba(168,192,216,0.9)',
              }}
            >
              BEST EXPERIENCED WITH SOUND · HEADPHONES RECOMMENDED
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ══ THE SHOW ══ */}
      {stage === 'play' && (
        <>
          {/* Montage — hard cuts, one word per frame */}
          {flashIdx >= 0 && !dissolving && <FlashCard key={flashIdx} k={flashIdx} />}

          {/* Drifting accent sparks (appear with the hit) */}
          {SPARKS.map((s, i) => (
            <motion.span
              key={i}
              className="absolute rounded-full pointer-events-none"
              style={{
                top: s.top, left: s.left, width: s.size, height: s.size,
                backgroundColor: i % 2 === 0 ? '#00ff41' : '#00e5ff',
                boxShadow: `0 0 10px ${i % 2 === 0 ? 'rgba(0,255,65,0.7)' : 'rgba(0,229,255,0.7)'}`,
              }}
              initial={{ opacity: 0, scale: 0 }}
              animate={
                impact && !dissolving
                  ? { opacity: [0, 1, 0.4, 1], scale: [0, 1, 1, 1] }
                  : { opacity: 0, scale: 0 }
              }
              transition={
                impact && !dissolving
                  ? { duration: 1.8, delay: 0.4 + s.delay, ease: 'easeOut' }
                  : { duration: 0.35 }
              }
            />
          ))}

          {/* Impact FX — centred on the name */}
          {impact && !dissolving && (
            <>
              {/* Shockwave rings */}
              {[0, 0.14].map((d, i) => (
                <motion.div
                  key={i}
                  className="absolute rounded-full pointer-events-none"
                  style={{
                    left: cx - 60, top: cy - 60, width: 120, height: 120,
                    background:
                      'radial-gradient(circle, transparent 56%, rgba(0,255,65,0.85) 61%, rgba(0,229,255,0.45) 66%, transparent 73%)',
                  }}
                  initial={{ scale: 0.3, opacity: 0.95 }}
                  animate={{ scale: 20, opacity: 0 }}
                  transition={{ duration: 1.5, delay: d, ease: [0.16, 1, 0.3, 1] }}
                />
              ))}

              {/* Anamorphic lens streak */}
              <motion.div
                className="absolute pointer-events-none"
                style={{
                  left: 0, right: 0, top: cy - 1, height: 2,
                  background:
                    'linear-gradient(90deg, transparent, rgba(0,255,65,0) 8%, #b9ffd0 50%, rgba(0,229,255,0) 92%, transparent)',
                  boxShadow: '0 0 26px 6px rgba(0,255,65,0.5)',
                  transformOrigin: `${cx}px 50%`,
                }}
                initial={{ scaleX: 0, opacity: 1 }}
                animate={{ scaleX: [0, 1, 1], opacity: [1, 1, 0] }}
                transition={{ duration: 1.7, ease: 'easeOut', times: [0, 0.3, 1] }}
              />

              {/* Embers */}
              {EMBERS.map((e, i) => (
                <motion.span
                  key={i}
                  className="absolute rounded-full pointer-events-none"
                  style={{
                    left: cx, top: cy, width: e.s, height: e.s,
                    backgroundColor: e.c, boxShadow: `0 0 8px ${e.c}`,
                  }}
                  initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                  animate={{ x: e.x, y: e.y, opacity: 0, scale: 0.2 }}
                  transition={{ duration: e.dur, ease: [0.16, 1, 0.3, 1] }}
                />
              ))}

              {/* White-out */}
              <motion.div
                className="absolute inset-0 pointer-events-none"
                style={{ backgroundColor: '#fff' }}
                initial={{ opacity: 0.95 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            </>
          )}

          {/* Cinematic light sweep across the wordmark (kept from the original intro) */}
          <motion.div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: 'linear-gradient(100deg, transparent 42%, rgba(255,255,255,0.10) 50%, transparent 58%)',
            }}
            initial={{ x: '-130%' }}
            animate={{ x: impact && !dissolving ? '130%' : '-130%' }}
            transition={{ duration: 1.5, delay: impact && !dissolving ? 0.9 : 0, ease: [0.65, 0, 0.35, 1] }}
          />

          {/* Name — positioned exactly where Hero's real heading sits, so nothing
              needs to move when the backdrop clears. The whole group shakes on impact. */}
          <motion.div
            className="fixed"
            style={{ left, top }}
            animate={
              impact && !dissolving
                ? { x: [0, -7, 6, -4, 3, 0], y: [0, 5, -6, 3, -2, 0] }
                : { x: 0, y: 0 }
            }
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            <div className="flex flex-col items-start">
              <div className={`relative ${NAME_FONT_CLASS}`}>
                {/* Layer A: slam-in letters (green gradient), fades out on dismiss */}
                <motion.div
                  className="flex"
                  animate={{ opacity: dissolving ? 0 : 1 }}
                  transition={{ duration: DISSOLVE_MS / 1000 }}
                >
                  {NAME_LETTERS.map((ch, i) => (
                    <motion.span
                      key={i}
                      style={{ display: 'inline-block' }}
                      initial={{ opacity: 0, scale: 1.9, y: -24, filter: 'blur(12px)' }}
                      animate={
                        impact
                          ? { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }
                          : { opacity: 0, scale: 1.9, y: -24, filter: 'blur(12px)' }
                      }
                      transition={{ duration: 0.55, delay: impact ? i * 0.045 : 0, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <span className={ch === ' ' ? '' : 'text-gradient'} style={{ display: 'inline-block' }}>
                        {ch === ' ' ? '\u00A0' : ch}
                      </span>
                    </motion.span>
                  ))}
                </motion.div>

                {/* Layer C: white-hot flare that cools into the green gradient */}
                <div className="absolute inset-0 flex pointer-events-none">
                  {NAME_LETTERS.map((ch, i) => (
                    <motion.span
                      key={i}
                      style={{
                        display: 'inline-block', color: '#fff',
                        textShadow: '0 0 30px rgba(255,255,255,0.9), 0 0 70px rgba(0,255,65,0.8)',
                      }}
                      animate={
                        impact && !dissolving
                          ? { opacity: [0, 1, 1, 0] }
                          : { opacity: 0 }
                      }
                      transition={{
                        duration: 1.6, times: [0, 0.12, 0.5, 1],
                        delay: impact ? i * 0.045 : 0,
                      }}
                    >
                      {ch === ' ' ? '\u00A0' : ch}
                    </motion.span>
                  ))}
                </div>

                {/* Layer D: glint wave — a bright band passes through each letter in turn */}
                <div className="absolute inset-0 flex pointer-events-none">
                  {NAME_LETTERS.map((ch, i) => (
                    <span
                      key={i}
                      className={`intro-glint ${impact && !dissolving ? 'go' : ''}`}
                      style={{ display: 'inline-block', ['--d' as string]: `${1.2 + i * 0.055}s` }}
                    >
                      {ch === ' ' ? '\u00A0' : ch}
                    </span>
                  ))}
                </div>

                {/* Layer B: Hero's exact native look, crossfades in as A fades out —
                    same position, same size, no motion. */}
                <div className="absolute inset-0 flex pointer-events-none">
                  {NAME_LETTERS.map((ch, i) => (
                    <motion.span
                      key={i}
                      style={{
                        display: 'inline-block',
                        color: i === 0 ? '#00ff41' : '#ffffff',
                        textShadow: i === 0
                          ? '0 0 40px rgba(0,255,65,0.8), 0 0 20px rgba(0,255,65,0.6)'
                          : 'none',
                      }}
                      animate={{ opacity: dissolving ? 1 : 0 }}
                      transition={{ duration: DISSOLVE_MS / 1000 }}
                    >
                      {ch === ' ' ? '\u00A0' : ch}
                    </motion.span>
                  ))}
                </div>
              </div>

              {/* Scanning underline + boot line — fade with the backdrop */}
              <motion.div
                className="flex flex-col items-start"
                animate={{ opacity: dissolving ? 0 : 1 }}
                transition={{ duration: 0.35 }}
              >
                <motion.div
                  className="h-[3px] rounded-full mt-3"
                  style={{ background: 'linear-gradient(90deg, #00ff41, #00e5ff)' }}
                  initial={{ width: 0, opacity: 0 }}
                  animate={impact ? { width: '55%', opacity: 0.85 } : { width: 0, opacity: 0 }}
                  transition={{ duration: 0.6, delay: impact ? 1.5 : 0, ease: EXPO_EASE }}
                />

                <div
                  className="mt-6 flex"
                  style={{ fontFamily: 'ui-monospace, monospace', fontSize: '0.95rem', letterSpacing: '0.06em', color: '#00ff41' }}
                >
                  {BOOT_LINE.split('').map((ch, i) => (
                    <motion.span
                      key={i}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: impact ? 0.9 : 0 }}
                      transition={{ duration: 0.05, delay: impact ? 1.8 + i * 0.028 : 0 }}
                    >
                      {ch === ' ' ? '\u00A0' : ch}
                    </motion.span>
                  ))}
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: impact ? [1, 0, 1] : 0 }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: impact ? 1.8 + BOOT_LINE.length * 0.028 : 0 }}
                    style={{ marginLeft: 2 }}
                  >
                    ▋
                  </motion.span>
                </div>
              </motion.div>
            </div>
          </motion.div>

          {/* Letterbox: scope bars close in, then open to full frame on impact */}
          {[0, 1].map(i => (
            <motion.div
              key={i}
              className="absolute left-0 right-0 pointer-events-none"
              style={{ [i === 0 ? 'top' : 'bottom']: 0, backgroundColor: '#000', zIndex: 20 }}
              initial={{ height: 0 }}
              animate={{ height: barsOpen ? 0 : `${BAR_VH}vh` }}
              transition={{ duration: barsOpen ? 1.0 : 0.9, ease: EXPO_EASE }}
            />
          ))}

          {/* Captions — sit in the lower bar */}
          <div
            className="absolute left-0 right-0 flex justify-center pointer-events-none"
            style={{ bottom: `${BAR_VH / 2 - 1.2}vh`, zIndex: 25 }}
          >
            <AnimatePresence mode="wait">
              {caption && (
                <motion.span
                  key={caption}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  style={{
                    fontStyle: 'italic', fontSize: 'clamp(0.85rem, 1.8vw, 1.15rem)',
                    color: '#f2f2f2', letterSpacing: '0.04em',
                    textShadow: '0 1px 6px rgba(0,0,0,0.9)',
                  }}
                >
                  {caption}
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          {/* Aspect-ratio read-out + skip hint */}
          <motion.div
            className="absolute left-6 pointer-events-none"
            style={{
              bottom: '1.6vh', zIndex: 25,
              fontFamily: 'ui-monospace, monospace', fontSize: '0.66rem', letterSpacing: '0.14em',
              color: 'rgba(0,255,65,0.7)',
            }}
            animate={{ opacity: dissolving ? 0 : 1 }}
          >
            {barsOpen ? '1.43 : 1 · FULL FRAME' : '2.39 : 1 · SCOPE'}
          </motion.div>
          <motion.div
            className="absolute right-6 pointer-events-none"
            style={{
              bottom: '1.6vh', zIndex: 25,
              fontFamily: 'ui-monospace, monospace', fontSize: '0.66rem', letterSpacing: '0.1em',
              color: 'var(--text-muted)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: dissolving ? 0 : 0.7 }}
            transition={{ duration: 0.35, delay: dissolving ? 0 : 1.2 }}
          >
            click or press any key to skip
          </motion.div>
        </>
      )}

      {/* Film grain + vignette over everything */}
      <motion.div
        className="absolute inset-0 pointer-events-none overflow-hidden"
        style={{ zIndex: 30 }}
        animate={{ opacity: dissolving ? 0 : 1 }}
        transition={{ duration: 0.5 }}
      >
        <div className="intro-grain" />
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)' }}
        />
      </motion.div>
    </motion.div>
  );
}
