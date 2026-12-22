'use client';

import { motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTheatre } from './TheatreContext';

// After the title sequence and the name-glow reveal, the page rolls upward on
// its own like end credits. The viewer is always in charge: any wheel, touch,
// key press, click or scrollbar drag pauses it, and the pill resumes it.
const ROLL_SPEED = 62;   // px per second
const START_DELAY = 1600; // ms after the hero finishes revealing
const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Spacebar']);

function EqBars({ active }: { active: boolean }) {
  return (
    <span className="inline-flex items-end gap-[2px]" style={{ height: 12 }} aria-hidden>
      <style>{`
        @keyframes hud-eq { 0%,100% { transform: scaleY(0.35); } 50% { transform: scaleY(1); } }
      `}</style>
      {[0, 1, 2].map(i => (
        <span
          key={i}
          style={{
            width: 2.5, height: 12, borderRadius: 1, backgroundColor: 'currentColor',
            transformOrigin: 'bottom',
            transform: active ? undefined : 'scaleY(0.3)',
            animation: active ? `hud-eq ${0.9 + i * 0.25}s ease-in-out ${i * 0.15}s infinite` : 'none',
          }}
        />
      ))}
    </span>
  );
}

export default function CreditsRoll() {
  const { phase, heroReady, soundOn, toggleSound } = useTheatre();
  const [rolling, setRolling] = useState(false);
  const [ended, setEnded] = useState(false);

  const rollingRef = useRef(false);
  const posRef = useRef(0);
  const lastTsRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const controlTakenRef = useRef(false);
  const replayTimerRef = useRef<number | null>(null);
  // Showreel holds: rows tagged [data-reel] get a camera pan while the roll waits
  const holdRef = useRef(false);
  const reelsPlayedRef = useRef<WeakSet<Element>>(new WeakSet());

  const stop = useCallback(() => {
    rollingRef.current = false;
    holdRef.current = false;
    delete document.documentElement.dataset.rolling;
    document.querySelectorAll('[data-reel]').forEach(el => el.dispatchEvent(new Event('theatre-reel-cancel')));
    setRolling(false);
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, []);

  const start = useCallback(() => {
    if (rollingRef.current) return;
    rollingRef.current = true;
    document.documentElement.dataset.rolling = '1';
    posRef.current = window.scrollY;
    lastTsRef.current = 0;
    setEnded(false);
    setRolling(true);

    const tick = (ts: number) => {
      if (!rollingRef.current) return;
      const last = lastTsRef.current || ts;
      lastTsRef.current = ts;
      const dt = Math.min(0.05, (ts - last) / 1000);

      // The full-screen projects theatre took over → stand down
      if (document.documentElement.dataset.cinema === '1') { stop(); return; }

      // Something else moved the page (scrollbar drag, nav link, anchor jump) → yield
      if (Math.abs(window.scrollY - posRef.current) > 4) {
        stop();
        return;
      }

      // A row in the middle of the frame gets its showreel pan; the roll waits for it
      if (!holdRef.current) {
        for (const el of Array.from(document.querySelectorAll('[data-reel]'))) {
          const r = el.getBoundingClientRect();
          const played = reelsPlayedRef.current;
          if (played.has(el)) {
            if (r.top > window.innerHeight) played.delete(el); // scrolled back above it → can play again
            continue;
          }
          if (r.top + r.height / 2 > window.innerHeight * 0.52) break;
          played.add(el);
          if (r.bottom > 80) {
            holdRef.current = true;
            el.dispatchEvent(new CustomEvent('theatre-reel', {
              detail: { done: () => { holdRef.current = false; lastTsRef.current = 0; } },
            }));
            break;
          }
        }
      }
      if (holdRef.current) {
        posRef.current = window.scrollY;
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      const max = document.documentElement.scrollHeight - window.innerHeight;
      const next = posRef.current + ROLL_SPEED * dt;
      if (next >= max - 1) {
        window.scrollTo(0, max);
        stop();
        setEnded(true);
        return;
      }
      posRef.current = next;
      window.scrollTo({ top: next, behavior: 'instant' as ScrollBehavior });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [stop]);

  // Roll the credits shortly after the hero has finished revealing
  useEffect(() => {
    if (!heroReady || controlTakenRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setTimeout(() => {
      if (!controlTakenRef.current) start();
    }, START_DELAY);
    return () => clearTimeout(id);
  }, [heroReady, start]);

  // Viewer input always wins
  useEffect(() => {
    if (phase !== 'done') return;
    const takeControl = (e: Event) => {
      // Clicks on the pill itself are handled by its own buttons
      if (e.target instanceof Element && e.target.closest('[data-theatre-hud]')) return;
      controlTakenRef.current = true;
      if (replayTimerRef.current !== null) {
        clearTimeout(replayTimerRef.current);
        replayTimerRef.current = null;
      }
      if (rollingRef.current) stop();
    };
    const onKey = (e: KeyboardEvent) => {
      if (NAV_KEYS.has(e.key) || e.key === 'Tab') takeControl(e);
    };
    window.addEventListener('wheel', takeControl, { passive: true });
    window.addEventListener('touchstart', takeControl, { passive: true });
    window.addEventListener('pointerdown', takeControl);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', takeControl);
      window.removeEventListener('touchstart', takeControl);
      window.removeEventListener('pointerdown', takeControl);
      window.removeEventListener('keydown', onKey);
    };
  }, [phase, stop]);

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    if (replayTimerRef.current !== null) clearTimeout(replayTimerRef.current);
  }, []);

  const onCreditsClick = () => {
    if (rolling) {
      controlTakenRef.current = true;
      stop();
    } else if (ended) {
      // Back to the top, then roll again
      controlTakenRef.current = false;
      setEnded(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      replayTimerRef.current = window.setTimeout(() => {
        replayTimerRef.current = null;
        start();
      }, 1400);
    } else {
      controlTakenRef.current = false;
      start();
    }
  };

  const pillStyle: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 8,
    padding: '7px 13px', borderRadius: 999,
    fontFamily: 'ui-monospace, monospace', fontSize: '0.64rem', letterSpacing: '0.14em',
    textTransform: 'uppercase', whiteSpace: 'nowrap',
    color: 'var(--text-body)',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-primary)',
    backdropFilter: 'blur(12px)',
    boxShadow: 'var(--shadow-card)',
    transition: 'border-color 0.25s, color 0.25s',
  };

  const creditsLabel = rolling ? '❚❚ Pause credits' : ended ? '↺ Replay credits' : '▶ Roll credits';

  return (
    <>
      {/* Top / bottom fades: content drifts in and out of the frame like a credit roll */}
      <motion.div
        className="fixed inset-x-0 top-0 pointer-events-none"
        style={{ height: 96, zIndex: 45, background: 'linear-gradient(var(--bg-base), transparent)' }}
        animate={{ opacity: rolling ? 0.9 : 0 }}
        transition={{ duration: 0.8 }}
      />
      <motion.div
        className="fixed inset-x-0 bottom-0 pointer-events-none"
        style={{ height: 120, zIndex: 45, background: 'linear-gradient(transparent, var(--bg-base))' }}
        animate={{ opacity: rolling ? 0.9 : 0 }}
        transition={{ duration: 0.8 }}
      />

      <motion.div
        data-theatre-hud
        className="fixed bottom-5 left-5 flex items-center gap-2"
        style={{ zIndex: 60 }}
        initial={{ opacity: 0, y: 12 }}
        animate={phase === 'done' ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
        transition={{ duration: 0.7, delay: phase === 'done' ? 0.9 : 0 }}
      >
        <button
          onClick={toggleSound}
          aria-label={soundOn ? 'Mute sound' : 'Turn sound on'}
          aria-pressed={soundOn}
          style={{ ...pillStyle, color: soundOn ? 'var(--color-primary)' : 'var(--text-muted)' }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-hover)'; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-primary)'; }}
        >
          <EqBars active={soundOn} />
          {soundOn ? 'Sound on' : 'Sound off'}
        </button>
        <button
          onClick={onCreditsClick}
          aria-label={creditsLabel}
          style={{ ...pillStyle, color: rolling ? 'var(--color-primary)' : 'var(--text-body)' }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-hover)'; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-primary)'; }}
        >
          {creditsLabel}
        </button>
      </motion.div>
    </>
  );
}
