'use client';

import type { CSSProperties, ReactNode } from 'react';

// A wraparound (ScreenX-style) screen. One picture is sliced across a centre panel and
// a chain of hinged side panels that angle in towards the viewer — each panel is nested
// in the one before it, so the angles add up and the wall bends smoothly round you.
// `render` is called once per panel and must fill its box (position: absolute; inset: 0).

const hexA = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

interface Props {
  render: () => ReactNode;
  accent: string;
  /** degrees each side panel turns relative to the one before it */
  angle?: number;
  /** panels per side */
  side?: number;
  /** share of the width the flat centre panel takes (0..1) */
  center?: number;
  /** perspective distance, in % of the screen's own width */
  depth?: number;
  style?: CSSProperties;
}

export default function CurvedScreen({ render, accent, angle = 16, side = 2, center = 0.42, depth = 95, style }: Props) {
  const sw = (1 - center) / 2 / side;      // width of one side panel, as a share of the whole
  const L = sw * side;                      // where the centre panel starts
  const edge = `inset 0 0 0 1px ${hexA(accent, 0.42)}`;

  // Crops the full-width picture to this panel's slice. The picture box is 1/w as wide as the panel.
  const slice = (x0: number, w: number, shade: number, hinge: 'left' | 'right' | null) => (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', boxShadow: edge, background: '#02050a' }}>
      <div style={{ position: 'absolute', top: 0, bottom: 0, width: `${100 / w}%`, left: `${(-x0 / w) * 100}%` }}>{render()}</div>
      {shade > 0 && (
        <div aria-hidden style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          background: `linear-gradient(${hinge === 'right' ? 90 : 270}deg, rgba(0,0,0,${shade}), rgba(0,0,0,${shade * 0.15}))`,
        }} />
      )}
      {hinge && (
        <div aria-hidden style={{
          position: 'absolute', top: 0, bottom: 0, [hinge]: 0, width: 2,
          background: `linear-gradient(180deg, transparent, ${hexA(accent, 0.85)}, transparent)`, boxShadow: `0 0 10px ${hexA(accent, 0.7)}`,
        }} />
      )}
    </div>
  );

  // One chain of side panels, built from the inside out. The panel next to the centre is the
  // outermost element of the chain; the last panel is nested deepest.
  const chain = (dir: -1 | 1, i: number): ReactNode => {
    if (i > side) return null;
    // panel i spans, from the centre outwards, [L - i*sw, L - (i-1)*sw] on the left and the mirror on the right
    const x0 = dir < 0 ? L - i * sw : L + center + (i - 1) * sw;
    const parentW = i === 1 ? center : sw;  // the width of the element this panel hangs off
    return (
      <div
        key={`${dir}-${i}`}
        style={{
          position: 'absolute', top: 0, bottom: 0, width: `${(sw / parentW) * 100}%`,
          [dir < 0 ? 'right' : 'left']: '100%',
          transformOrigin: dir < 0 ? 'right center' : 'left center',
          transform: `rotateY(${dir * angle}deg)`, transformStyle: 'preserve-3d',
        }}
      >
        {slice(x0, sw, 0.03 + i * 0.045, dir < 0 ? 'right' : 'left')}
        {chain(dir, i + 1)}
      </div>
    );
  };

  return (
    <div style={{ position: 'absolute', inset: 0, containerType: 'inline-size', ...style }}>
      <div style={{ position: 'absolute', inset: 0, perspective: `${depth}cqw`, perspectiveOrigin: '50% 50%' }}>
        <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${L * 100}%`, width: `${center * 100}%`, transformStyle: 'preserve-3d' }}>
          {slice(L, center, 0, null)}
          {chain(-1, 1)}
          {chain(1, 1)}
        </div>
      </div>
    </div>
  );
}
