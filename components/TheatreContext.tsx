'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { cinema } from '@/lib/cinemaAudio';

// Shared "showtime" state:
//   phase     — pending (not decided yet) → intro (gate + title sequence) → done
//   heroReady — Hero's name-glow reveal has finished (credits can start rolling)
//   soundOn   — viewer's audio preference (persisted)
export type Phase = 'pending' | 'intro' | 'done';

interface TheatreValue {
  phase: Phase;
  setPhase: (p: Phase) => void;
  heroReady: boolean;
  setHeroReady: (v: boolean) => void;
  soundOn: boolean;
  /** Must be called from a user-gesture handler when turning sound on. */
  setSound: (on: boolean) => void;
  toggleSound: () => void;
}

const Ctx = createContext<TheatreValue>({
  phase: 'pending',
  setPhase: () => {},
  heroReady: false,
  setHeroReady: () => {},
  soundOn: false,
  setSound: () => {},
  toggleSound: () => {},
});

const SOUND_KEY = 'ksv-sound';

export function TheatreProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('pending');
  const [heroReady, setHeroReady] = useState(false);
  const [soundOn, setSoundOn] = useState(false);

  const setSound = useCallback((on: boolean) => {
    setSoundOn(on);
    try { localStorage.setItem(SOUND_KEY, on ? 'on' : 'off'); } catch { /* storage unavailable */ }
    if (on) {
      cinema.unlock();
      cinema.setEnabled(true);
    } else {
      cinema.setEnabled(false);
    }
  }, []);

  const toggleSound = useCallback(() => setSound(!soundOn), [setSound, soundOn]);

  // Restore the saved preference. Browsers won't play audio until the viewer
  // interacts, so if they previously chose sound, start it on their first
  // click/keypress instead of at load.
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(SOUND_KEY); } catch { /* ignore */ }
    if (saved === 'on') setSoundOn(true);
  }, []);

  useEffect(() => {
    if (!soundOn || cinema.isUnlocked()) return;
    const arm = () => {
      cinema.unlock();
      cinema.setEnabled(true);
      window.removeEventListener('pointerdown', arm);
      window.removeEventListener('keydown', arm);
    };
    window.addEventListener('pointerdown', arm);
    window.addEventListener('keydown', arm);
    return () => {
      window.removeEventListener('pointerdown', arm);
      window.removeEventListener('keydown', arm);
    };
  }, [soundOn]);

  const value = useMemo(
    () => ({ phase, setPhase, heroReady, setHeroReady, soundOn, setSound, toggleSound }),
    [phase, heroReady, soundOn, setSound, toggleSound],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheatre = () => useContext(Ctx);
