import { useMemo } from 'react';
import { Mascot } from './Mascot';
import type { Mood } from '../lib/store';

type Props = { pct: number; mood: Mood; bump: number; splash: number };

function wavePath(width: number, amp: number, wavelength: number, y0: number, depth: number) {
  let d = `M0 ${y0}`;
  for (let x = 0; x < width; x += wavelength) {
    d += ` q ${wavelength / 4} ${-amp} ${wavelength / 2} 0 t ${wavelength / 2} 0`;
  }
  d += ` L ${width} ${y0 + depth} L 0 ${y0 + depth} Z`;
  return d;
}

export function Orb({ pct, mood, bump, splash }: Props) {
  const p = Math.max(0, Math.min(1, pct));
  // Water surface y in orb coordinates (300×300, circle r=132 centered at 150,150).
  const level = 286 - p * 196;
  // Mizu floats at the surface, but sits on the bottom when the orb is nearly empty.
  const mizuY = Math.min(208, Math.max(106, level - 6));
  const scale = 0.78 + 0.22 * p;

  const back = useMemo(() => wavePath(600, 9, 150, 0, 340), []);
  const front = useMemo(() => wavePath(600, 7, 120, 0, 340), []);

  const bubbles = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => ({
        x: 40 + ((i * 97) % 220),
        r: 2 + ((i * 7) % 5),
        dur: 3 + ((i * 13) % 5),
        delay: -((i * 1.7) % 6),
      })),
    [],
  );

  return (
    <svg className="orb" viewBox="0 0 300 300" role="img" aria-label={`Water progress ${Math.round(p * 100)} percent`}>
      <defs>
        <clipPath id="orbClip">
          <circle cx="150" cy="150" r="132" />
        </clipPath>
        <radialGradient id="orbGlass" cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#1c4f73" />
          <stop offset="100%" stopColor="#0a2840" />
        </radialGradient>
        <linearGradient id="waterBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3fb8ff" />
          <stop offset="100%" stopColor="#1366c9" />
        </linearGradient>
        <linearGradient id="waterFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7fe0ff" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#1c7fe0" stopOpacity="0.75" />
        </linearGradient>
        <radialGradient id="mzBody" cx="40%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#6ff0d8" />
          <stop offset="100%" stopColor="#25aab0" />
        </radialGradient>
      </defs>

      {/* glass back */}
      <circle cx="150" cy="150" r="140" fill="none" stroke="rgba(160,220,255,.18)" strokeWidth="6" />
      <circle cx="150" cy="150" r="132" fill="url(#orbGlass)" />

      <g clipPath="url(#orbClip)">
        {/* sandy floor */}
        <ellipse cx="150" cy="292" rx="150" ry="40" fill="#e9d6a8" opacity="0.25" />

        {/* back wave */}
        <g className="water" style={{ transform: `translateY(${level}px)` }}>
          <path className="wave wave-back" d={back} fill="url(#waterBack)" />
        </g>

        {/* Mizu */}
        <g className="mizu-pos" style={{ transform: `translate(150px, ${mizuY}px) scale(${scale})` }}>
          <Mascot mood={mood} bump={bump} />
        </g>

        {/* front wave + bubbles */}
        <g className="water" style={{ transform: `translateY(${level + 10}px)` }}>
          <path className="wave wave-front" d={front} fill="url(#waterFront)" />
          {bubbles.map((b, i) => (
            <circle
              key={i}
              className="bubble"
              cx={b.x}
              cy={300}
              r={b.r}
              style={{ animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }}
            />
          ))}
        </g>

        {/* splash ripple at the surface */}
        {splash > 0 && (
          <g key={splash} style={{ transform: `translateY(${level}px)` }} className="water">
            <ellipse className="ripple" cx="150" cy="4" rx="20" ry="5" />
            <ellipse className="ripple ripple-2" cx="150" cy="4" rx="20" ry="5" />
            {[-1, -0.5, 0.5, 1].map((d, i) => (
              <circle key={i} className="splash-drop" cx="150" cy="0" r="4" style={{ ['--dx' as string]: `${d * 34}px` }} />
            ))}
          </g>
        )}
      </g>

      {/* glass highlight */}
      <path d="M68 92 A 96 96 0 0 1 132 38" stroke="rgba(255,255,255,.35)" strokeWidth="9" fill="none" strokeLinecap="round" />
      <circle cx="62" cy="114" r="5" fill="rgba(255,255,255,.3)" />
    </svg>
  );
}
