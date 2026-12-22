'use client';

import { createContext, useContext, useState, ReactNode } from 'react';

// Reports where Hero's real name heading actually sits on screen, so the intro
// can position its own letters at that exact spot from the start — no
// mid-flight repositioning, no shared-layout handoff, nothing to go wrong.
// width/height let the intro center its impact effects (shockwave, lens streak)
// on the name itself.
export type NameRect = { left: number; top: number; width?: number; height?: number } | null;

const Ctx = createContext<{ rect: NameRect; setRect: (r: NameRect) => void }>({
  rect: null,
  setRect: () => {},
});

export function HeroNameProvider({ children }: { children: ReactNode }) {
  const [rect, setRect] = useState<NameRect>(null);
  return <Ctx.Provider value={{ rect, setRect }}>{children}</Ctx.Provider>;
}

export function useHeroNameRect() {
  return useContext(Ctx);
}
