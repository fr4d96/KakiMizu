import { useMemo } from 'react';
import { Mascot } from './Mascot';
import type { Mood } from '../lib/store';
import type { PetId } from '../lib/pets';
import type { TankId, Wear } from '../lib/shop';

type Props = { pct: number; mood: Mood; bump: number; splash: number; pet?: PetId; wear?: Wear; tank?: readonly TankId[] };

function wavePath(width: number, amp: number, wavelength: number, y0: number, depth: number) {
  let d = `M0 ${y0}`;
  for (let x = 0; x < width; x += wavelength) {
    d += ` q ${wavelength / 4} ${-amp} ${wavelength / 2} 0 t ${wavelength / 2} 0`;
  }
  d += ` L ${width} ${y0 + depth} L 0 ${y0 + depth} Z`;
  return d;
}

/** Where the pet floats for a fill level: its centre y and scale, in orb coordinates (300×300). */
function petPos(pct: number) {
  const p = Math.max(0, Math.min(1, pct));
  // Water surface y in orb coordinates (300×300, circle r=132 centered at 150,150).
  const level = 286 - p * 196;
  // The pet floats at the surface, but sits on the bottom when the orb is nearly empty.
  const mizuY = Math.min(208, Math.max(106, level - 6));
  return { p, level, mizuY, scale: 0.78 + 0.22 * p };
}

/** The pet's rough top and bottom (antenna to belly) in orb coordinates, so overlays can keep clear of it. */
export function petBox(pct: number): { top: number; bottom: number } {
  const { mizuY, scale } = petPos(pct);
  return { top: mizuY - 62 * scale, bottom: mizuY + 44 * scale };
}

export function Orb({ pct, mood, bump, splash, pet, wear, tank = [] }: Props) {
  const has = (id: TankId) => tank.includes(id);
  const { p, level, mizuY, scale } = petPos(pct);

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
          <stop offset="0%" stopColor="#3a4fd0" />
          <stop offset="100%" stopColor="#1a1866" />
        </radialGradient>
        <linearGradient id="waterBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3fb8ff" />
          <stop offset="100%" stopColor="#1366c9" />
        </linearGradient>
        <linearGradient id="waterFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7fe0ff" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#1c7fe0" stopOpacity="0.75" />
        </linearGradient>
      </defs>

      {/* glass back (and the golden rim upgrade) */}
      <circle cx="150" cy="150" r="140" fill="none" stroke="#1b1653" strokeWidth="8" />
      {has('gold') && <GoldRim />}
      <circle cx="150" cy="150" r="132" fill="url(#orbGlass)" />

      <g clipPath="url(#orbClip)">
        {/* sandy floor */}
        <ellipse cx="150" cy="292" rx="150" ry="40" fill="#e9d6a8" opacity="0.25" />

        {/* back wave */}
        <g className="water" style={{ transform: `translateY(${level}px)` }}>
          <path className="wave wave-back" d={back} fill="url(#waterBack)" />
        </g>

        {/* the pet */}
        <g className="mizu-pos" style={{ transform: `translate(150px, ${mizuY}px) scale(${scale})` }}>
          <Mascot mood={mood} pet={pet} bump={bump} wear={wear} />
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
          {has('glow') && <Glow />}
        </g>

        {/* tank decor sits on the sand in front of the water tint, so it stays bright at any level */}
        {has('seaweed') && <Seaweed />}
        {has('castle') && <Castle />}
        {has('chest') && <Chest />}
        {has('coral') && <Coral />}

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

const SAND_INK = '#7a5a2a';

function Seaweed() {
  return (
    <g className="tk tk-seaweed" fill="none" strokeLinecap="round">
      <path className="tk-sway" d="M52 250 C 44 226, 62 212, 50 192 C 42 178, 56 168, 52 156" stroke="#1f9e5a" strokeWidth="8" />
      <path className="tk-sway tk-sway-2" d="M66 258 C 74 236, 58 222, 70 202 C 76 190, 66 182, 72 172" stroke="#2fd07e" strokeWidth="9" />
      <path className="tk-sway tk-sway-3" d="M80 264 C 74 248, 88 238, 82 222" stroke="#1fb36a" strokeWidth="7" />
    </g>
  );
}

function Coral() {
  return (
    <g className="tk tk-coral" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M222 268 L 222 236 M222 252 C 210 246, 206 236, 208 222 M222 244 C 234 238, 240 226, 238 214 M222 236 C 220 226, 226 218, 224 206 M208 232 L 200 226 M236 226 L 244 222" stroke="#c2185b" strokeWidth="11" />
      <path d="M222 268 L 222 236 M222 252 C 210 246, 206 236, 208 222 M222 244 C 234 238, 240 226, 238 214 M222 236 C 220 226, 226 218, 224 206 M208 232 L 200 226 M236 226 L 244 222" stroke="#ff6f91" strokeWidth="7" />
      <g fill="#ffd1dc">
        <circle cx="208" cy="222" r="2" />
        <circle cx="238" cy="214" r="2" />
        <circle cx="224" cy="206" r="2" />
      </g>
    </g>
  );
}

function Castle() {
  return (
    <g className="tk tk-castle" stroke={SAND_INK} strokeWidth="2.5" strokeLinejoin="round">
      <path d="M86 280 V 250 H 92 V 244 H 98 V 250 H 106 V 244 H 112 V 250 H 120 V 280 Z" fill="#f0d49a" />
      <path d="M94 250 V 226 H 97 V 221 H 101 V 226 H 105 V 221 H 109 V 226 H 112 V 250" fill="#f6dfae" />
      <path d="M98 280 V 266 A 5 5 0 0 1 108 266 V 280" fill="#a07a3c" />
      <rect x="100" y="232" width="5" height="7" rx="2.5" fill="#5b4220" stroke="none" />
      <path d="M103 221 V 208" fill="none" />
      <path d="M103 208 L 113 211 L 103 214 Z" fill="#ff5c6c" strokeWidth="1.8" />
      <g fill="#e2c07e" stroke="none">
        <circle cx="90" cy="258" r="1.6" />
        <circle cx="115" cy="262" r="1.6" />
        <circle cx="94" cy="272" r="1.4" />
      </g>
    </g>
  );
}

function Chest() {
  return (
    <g className="tk tk-chest" stroke="#4a2410" strokeWidth="2.5" strokeLinejoin="round">
      <circle cx="160" cy="274" r="4" fill="#ffd23f" />
      <circle cx="205" cy="270" r="3.5" fill="#ffd23f" />
      <rect x="166" y="254" width="34" height="20" rx="3" fill="#b5652c" />
      <path d="M166 256 C 166 240, 200 240, 200 256 Z" fill="#cf7a3a" />
      <path d="M166 256 H 200" stroke="#ffd23f" strokeWidth="4" />
      <path d="M172 244 V 274 M194 244 V 274" stroke="#8a4a1e" strokeWidth="2" />
      <rect x="180" y="253" width="6" height="9" rx="1.5" fill="#ffd23f" />
      <path className="tk-twinkle" d="M206 240 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#fff6a8" stroke="none" />
    </g>
  );
}

/** Sparkles and a soft light inside the water (drawn in the front-wave group, so they ride the water level). */
function Glow() {
  const dots = [
    [60, 40], [110, 90], [175, 30], [235, 70], [90, 150], [205, 130], [150, 190], [255, 160], [40, 110],
  ];
  return (
    <g className="tk tk-glow" style={{ pointerEvents: 'none' }}>
      <ellipse cx="150" cy="110" rx="170" ry="140" fill="#bff8ff" opacity="0.16" />
      {dots.map(([x, y], i) => (
        <path
          key={i}
          className="tk-twinkle"
          d={`M${x} ${y - 6} l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6z`}
          fill={i % 2 ? '#fff6a8' : '#c9fbff'}
          style={{ animationDelay: `${-(i * 0.37) % 2}s` }}
        />
      ))}
    </g>
  );
}

function GoldRim() {
  return (
    <g className="tk tk-gold">
      <defs>
        <linearGradient id="tkGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff3a6" />
          <stop offset="45%" stopColor="#ffd23f" />
          <stop offset="100%" stopColor="#e08a00" />
        </linearGradient>
      </defs>
      <circle cx="150" cy="150" r="140" fill="none" stroke="#1b1653" strokeWidth="14" />
      <circle cx="150" cy="150" r="140" fill="none" stroke="url(#tkGold)" strokeWidth="8" />
      {[0, 90, 180, 270].map((a) => {
        const r = (a * Math.PI) / 180;
        return <circle key={a} cx={150 + Math.cos(r) * 140} cy={150 + Math.sin(r) * 140} r="6" fill="#3fd0ff" stroke="#1b1653" strokeWidth="2.5" />;
      })}
    </g>
  );
}
