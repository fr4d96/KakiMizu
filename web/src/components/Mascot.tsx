import type { Mood } from '../lib/store';
import type { ComponentType } from 'react';
import type { PetId } from '../lib/pets';
import type { Wear, WearId } from '../lib/shop';

type Props = {
  mood: Mood;
  /** Which water creature to draw (default: Mizu the sea-dragon). */
  pet?: PetId;
  /** Changes every time a drink is added → replays the splash reaction. */
  bump: number;
  /** Wardrobe items to draw on the pet (one per slot). */
  wear?: Wear;
};

/**
 * The pet. Every creature is drawn at origin (0,0), roughly 130×150 user units,
 * with a round body about 46×42 so the shared face (eyes at y≈-10, mouth at y≈8),
 * ghost, sweat drop and mood animations (.mz-* in styles.css) fit all of them.
 * A creature only supplies its body; parts that should animate reuse the shared
 * classes: mz-tail, mz-fin-l / mz-fin-r, mz-arm-l / mz-arm-r, mz-drop / mz-glow.
 */
export function Mascot({ mood, pet = 'mizu', bump, wear }: Props) {
  const Body = BODIES[pet] ?? BODIES.mizu;
  return (
    <g className={`mz mz-${mood} pet-${pet}`}>
      {(mood === 'fainted' || mood === 'overfed') && (
        <g className="mz-ghost" aria-hidden="true">
          <path d="M-14 -96 C -14 -116, 14 -116, 14 -96 L 14 -80 L 9 -84 L 4 -80 L -1 -84 L -6 -80 L -11 -84 L -14 -80 Z" fill="#fff" opacity="0.85" />
          <circle cx="-5" cy="-98" r="2" fill="#1b1653" />
          <circle cx="5" cy="-98" r="2" fill="#1b1653" />
        </g>
      )}
      <g className="mz-bob">
        <g className="mz-react" key={bump}>
          <Body />
          {/* cheeks */}
          <ellipse cx="-26" cy="2" rx="7" ry="4.5" fill="#ff9aa8" opacity="0.7" />
          <ellipse cx="26" cy="2" rx="7" ry="4.5" fill="#ff9aa8" opacity="0.7" />
          {/* face */}
          <Eyes mood={mood} />
          <Mouth mood={mood} />
          {mood === 'parched' && (
            <g className="mz-cracks" stroke="#7a5a3a" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.7">
              <path d="M-34 -18 l6 5 -3 6 5 4" />
              <path d="M30 18 l-5 4 2 6 -5 3" />
              <path d="M10 -36 l-3 6 4 4" />
            </g>
          )}
          {mood === 'parched' && (
            <g className="mz-dust" fill="#e9d6a8">
              <circle cx="-50" cy="30" r="5" />
              <circle cx="52" cy="26" r="4" />
              <circle cx="-44" cy="-40" r="3" />
            </g>
          )}
          {(mood === 'stuffed' || mood === 'thirsty' || mood === 'parched') && (
            <path className="mz-sweat" d="M40 -34 C 45 -26 46 -22 40 -18 C 34 -22 35 -26 40 -34 Z" fill="#bfefff" stroke="#14324a" strokeWidth="1.5" />
          )}
          {mood === 'sleepy' && (
            <g className="mz-zz" fill="#cfe9ff" fontFamily="system-ui" fontWeight="800">
              <text x="34" y="-42" fontSize="14">z</text>
              <text x="44" y="-56" fontSize="18">z</text>
            </g>
          )}
          {/* outfit: inside mz-react so it bobs, squashes and flips belly-up with the body in every mood */}
          {wear && <Outfit wear={wear} />}
          {mood === 'ecstatic' && (
            <g className="mz-sparkles" fill="#fff6a8">
              <path d="M-58 -50 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" />
              <path d="M60 -46 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" />
              <path d="M52 34 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
            </g>
          )}
        </g>
      </g>
    </g>
  );
}

/** Body gradient. Ids are per creature; identical copies in several SVGs on a page are harmless. */
function BodyGradient({ id, from, to }: { id: string; from: string; to: string }) {
  return (
    <defs>
      <radialGradient id={id} cx="40%" cy="30%" r="80%">
        <stop offset="0%" stopColor={from} />
        <stop offset="100%" stopColor={to} />
      </radialGradient>
    </defs>
  );
}

/** Mizu: an original round sea-dragon hatchling with a glowing droplet antenna. */
function SeaDragon() {
  return (
    <>
      <BodyGradient id="mzBody-mizu" from="#6ff0d8" to="#25aab0" />
      <path className="mz-tail" d="M34 22 C 62 30, 78 6, 64 -10 C 70 6, 58 16, 40 10 Z" fill="#1f9aa3" />
      <g className="mz-fin mz-fin-l">
        <path d="M-36 -20 C -62 -40, -74 -10, -60 -2 C -66 -14, -56 -20, -48 -12 C -54 -22, -44 -26, -36 -20 Z" fill="#ff8f7d" />
      </g>
      <g className="mz-fin mz-fin-r">
        <path d="M36 -20 C 62 -40, 74 -10, 60 -2 C 66 -14, 56 -20, 48 -12 C 54 -22, 44 -26, 36 -20 Z" fill="#ff8f7d" />
      </g>
      <path d="M0 -40 Q 6 -52 0 -60" stroke="#1f9aa3" strokeWidth="4" fill="none" strokeLinecap="round" />
      <g className="mz-drop">
        <circle cx="0" cy="-70" r="12" fill="#9ff3ff" opacity="0.35" className="mz-glow" />
        <path d="M0 -80 C 7 -71 9 -66 0 -61 C -9 -66 -7 -71 0 -80 Z" fill="#6fe3ff" stroke="#fff" strokeWidth="1.5" />
      </g>
      <ellipse cx="0" cy="0" rx="46" ry="42" fill="url(#mzBody-mizu)" />
      <ellipse cx="0" cy="14" rx="30" ry="22" fill="#dcfbf3" />
      <path d="M-18 8 Q 0 14 18 8 M-20 17 Q 0 23 20 17 M-16 26 Q 0 31 16 26" stroke="#a9e9dc" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse className="mz-arm mz-arm-l" cx="-40" cy="16" rx="8" ry="12" fill="#2bb3b0" />
      <ellipse className="mz-arm mz-arm-r" cx="40" cy="16" rx="8" ry="12" fill="#2bb3b0" />
    </>
  );
}

/** Feathery gill stalks fanning out from one side of the head (side = -1 left, 1 right). */
function Gills({ side }: { side: 1 | -1 }) {
  return (
    <g className={`mz-fin ${side < 0 ? 'mz-fin-l' : 'mz-fin-r'}`}>
      {[40, 12, -18].map((deg) => {
        // Each frond points away from the head at `deg` above horizontal, pivoting near the cheek.
        const r = (deg * Math.PI) / 180;
        const x = side * (36 + Math.cos(r) * 20);
        const y = -16 - Math.sin(r) * 20;
        const rot = side > 0 ? -deg : deg;
        return (
          <g key={deg} transform={`rotate(${rot} ${x} ${y})`}>
            <ellipse cx={x} cy={y} rx="17" ry="6.5" fill="#ff5c95" />
            <ellipse cx={x} cy={y} rx="11" ry="2.4" fill="#ffc2d8" opacity="0.8" />
          </g>
        );
      })}
    </g>
  );
}

/** Momo: an original baby axolotl with fluffy gills and a ribbon tail. */
function Axolotl() {
  return (
    <>
      <BodyGradient id="mzBody-axo" from="#ffd2e4" to="#ff8fbd" />
      <path className="mz-tail" d="M34 18 C 64 34, 88 20, 82 2 C 74 16, 58 18, 40 8 Z" fill="#ff9cc6" stroke="#ff6fa8" strokeWidth="2" />
      <Gills side={-1} />
      <Gills side={1} />
      <ellipse cx="0" cy="0" rx="46" ry="42" fill="url(#mzBody-axo)" />
      <ellipse cx="0" cy="16" rx="28" ry="20" fill="#ffeaf2" />
      <circle cx="-10" cy="-31" r="3" fill="#f0609a" opacity="0.45" />
      <circle cx="0" cy="-35" r="2.5" fill="#f0609a" opacity="0.45" />
      <circle cx="10" cy="-31" r="3" fill="#f0609a" opacity="0.45" />
      <ellipse className="mz-arm mz-arm-l" cx="-40" cy="18" rx="7" ry="11" fill="#ff7fb2" />
      <ellipse className="mz-arm mz-arm-r" cx="40" cy="18" rx="7" ry="11" fill="#ff7fb2" />
    </>
  );
}

/** Fugu: an original round pufferfish whose spikes pop out when it's full. */
function Pufferfish() {
  const spikes = Array.from({ length: 14 }, (_, i) => (i * 360) / 14 + 6);
  return (
    <>
      <BodyGradient id="mzBody-puff" from="#fff1a0" to="#ffb21f" />
      <path className="mz-tail" d="M38 4 C 54 -10, 70 -14, 70 -2 C 76 4, 76 12, 70 18 C 70 28, 54 24, 38 12 Z" fill="#ff9a3c" stroke="#e5781a" strokeWidth="2" />
      <path d="M-12 -40 C -8 -56, 10 -58, 14 -40 Z" fill="#ff9a3c" stroke="#e5781a" strokeWidth="2" />
      <g className="mz-spikes">
        {spikes.map((a) => {
          const r = (a * Math.PI) / 180;
          const p = (rad: number, d: number) => `${(Math.cos(rad) * d).toFixed(1)} ${(Math.sin(rad) * d).toFixed(1)}`;
          return <path key={a} d={`M${p(r - 0.12, 40)} L ${p(r, 54)} L ${p(r + 0.12, 40)} Z`} fill="#e8901a" stroke="#c86f0c" strokeWidth="1.2" strokeLinejoin="round" />;
        })}
      </g>
      <circle cx="0" cy="0" r="45" fill="url(#mzBody-puff)" />
      <path d="M-34 14 C -20 44, 20 44, 34 14 C 20 22, -20 22, -34 14 Z" fill="#fff8dc" />
      <circle cx="-22" cy="-30" r="3.5" fill="#d98a1a" opacity="0.6" />
      <circle cx="16" cy="-34" r="3" fill="#d98a1a" opacity="0.6" />
      <circle cx="30" cy="-20" r="2.5" fill="#d98a1a" opacity="0.6" />
      <path className="mz-fin mz-fin-l" d="M-42 6 C -58 -6, -64 14, -56 22 C -52 16, -48 14, -42 16 Z" fill="#ff9a3c" stroke="#e5781a" strokeWidth="2" />
      <path className="mz-fin mz-fin-r" d="M42 6 C 58 -6, 64 14, 56 22 C 52 16, 48 14, 42 16 Z" fill="#ff9a3c" stroke="#e5781a" strokeWidth="2" />
    </>
  );
}

/** Kumo: an original baby whale with a little cloud of a spout. */
function BabyWhale() {
  return (
    <>
      <BodyGradient id="mzBody-whale" from="#9fd8ff" to="#3d7fe0" />
      <g className="mz-tail">
        <path d="M36 14 C 56 12, 62 -2, 60 -16" stroke="#3d7fe0" strokeWidth="12" fill="none" strokeLinecap="round" />
        <path d="M60 -14 C 46 -24, 46 -38, 56 -36 C 58 -30, 60 -26, 61 -22 C 62 -28, 66 -36, 74 -36 C 80 -32, 74 -20, 60 -14 Z" fill="#3d7fe0" />
      </g>
      <g className="mz-drop mz-spout">
        <path d="M0 -40 C -2 -48, 2 -52, 0 -58" stroke="#bfefff" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M0 -58 C -6 -70, -20 -70, -22 -58 M0 -58 C 6 -70, 20 -70, 22 -58" stroke="#bfefff" strokeWidth="4" fill="none" strokeLinecap="round" />
        <circle className="mz-glow" cx="-23" cy="-52" r="3.5" fill="#dff8ff" />
        <circle className="mz-glow" cx="23" cy="-52" r="3.5" fill="#dff8ff" />
      </g>
      <ellipse cx="0" cy="0" rx="48" ry="41" fill="url(#mzBody-whale)" />
      <path d="M-36 14 C -26 40, 26 40, 36 14 C 20 22, -20 22, -36 14 Z" fill="#e8f7ff" />
      <path d="M-20 24 Q 0 28 20 24 M-14 31 Q 0 34 14 31" stroke="#b9def5" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="0" cy="-37" rx="5" ry="2.2" fill="#24529b" />
      {/* the animated class sits on a wrapper so the CSS transform doesn't replace the tilt */}
      <g className="mz-arm mz-arm-l">
        <ellipse cx="-44" cy="16" rx="7" ry="13" fill="#3d7fe0" transform="rotate(25 -44 16)" />
      </g>
      <g className="mz-arm mz-arm-r">
        <ellipse cx="44" cy="16" rx="7" ry="13" fill="#3d7fe0" transform="rotate(-25 44 16)" />
      </g>
    </>
  );
}

const BODIES: Record<PetId, ComponentType> = {
  mizu: SeaDragon,
  axo: Axolotl,
  puff: Pufferfish,
  whale: BabyWhale,
};

function Eyes({ mood }: { mood: Mood }) {
  if (mood === 'thirsty') {
    // tired, heavy-lidded eyes
    return (
      <g>
        {[-16, 16].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={-8} rx="8" ry="8" fill="#14324a" />
            <circle cx={x + 3} cy={-8} r="2.4" fill="#fff" />
            <path d={`M${x - 10} -11 Q ${x} -15 ${x + 10} -11 L ${x + 10} -18 L ${x - 10} -18 Z`} fill="currentColor" className="mz-lid" />
            <path d={`M${x - 10} -11 Q ${x} -15 ${x + 10} -11`} stroke="#14324a" strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>
        ))}
      </g>
    );
  }
  if (mood === 'parched') {
    // dry pinprick pupils with dark rings under them
    return (
      <g>
        {[-16, 16].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={-2} rx="9" ry="4" fill="#5a3f6b" opacity="0.35" />
            <circle cx={x} cy={-10} r="9" fill="#fff" stroke="#14324a" strokeWidth="2.5" />
            <circle cx={x} cy={-9} r="2.5" fill="#14324a" />
          </g>
        ))}
      </g>
    );
  }
  if (mood === 'overfed') {
    // dizzy spirals
    return (
      <g className="mz-dizzy" stroke="#14324a" strokeWidth="2.5" fill="none" strokeLinecap="round">
        {[-16, 16].map((x) => (
          <path key={x} d={`M${x} -10 m0 0 a2 2 0 1 1 3 1 a5 5 0 1 1 -7 -4 a8 8 0 1 1 11 7`} />
        ))}
      </g>
    );
  }
  if (mood === 'stuffed') {
    return (
      <g stroke="#14324a" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-24 -16 L -12 -10 L -24 -4" />
        <path d="M24 -16 L 12 -10 L 24 -4" />
      </g>
    );
  }
  if (mood === 'fainted') {
    return (
      <g stroke="#14324a" strokeWidth="4" strokeLinecap="round">
        <path d="M-23 -17 L -9 -3 M-9 -17 L -23 -3" />
        <path d="M9 -17 L 23 -3 M23 -17 L 9 -3" />
      </g>
    );
  }
  if (mood === 'ecstatic') {
    return (
      <g stroke="#14324a" strokeWidth="4" fill="none" strokeLinecap="round">
        <path d="M-24 -10 Q -16 -20 -8 -10" />
        <path d="M8 -10 Q 16 -20 24 -10" />
      </g>
    );
  }
  if (mood === 'sleepy') {
    return (
      <g stroke="#14324a" strokeWidth="3.5" fill="none" strokeLinecap="round">
        <path d="M-24 -10 Q -16 -5 -8 -10" />
        <path d="M8 -10 Q 16 -5 24 -10" />
      </g>
    );
  }
  const big = mood === 'happy';
  return (
    <g className="mz-eyes">
      {[-16, 16].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={-10} rx={big ? 9 : 8} ry={big ? 11 : 10} fill="#14324a" />
          <circle cx={x + 3} cy={-14} r={big ? 3.6 : 3} fill="#fff" />
          <circle cx={x - 3} cy={-6} r={1.6} fill="#fff" opacity="0.8" />
        </g>
      ))}
    </g>
  );
}

function Mouth({ mood }: { mood: Mood }) {
  switch (mood) {
    case 'thirsty':
      // panting, tongue out
      return (
        <g>
          <path d="M-9 4 Q 0 16 9 4 Z" fill="#14324a" />
          <path className="mz-tongue" d="M-3 9 Q -4 20 2 20 Q 7 20 5 9 Z" fill="#ff7b8f" stroke="#14324a" strokeWidth="1.5" />
        </g>
      );
    case 'parched':
      // dry, cracked zig-zag lips
      return <path d="M-11 9 l4 -3 4 3 3 -3 4 3 4 -3 3 3" stroke="#14324a" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />;
    case 'stuffed':
      return <path d="M-8 8 Q -4 4 0 8 Q 4 12 8 8" stroke="#14324a" strokeWidth="3" fill="none" strokeLinecap="round" />;
    case 'overfed':
      return <path d="M-11 9 Q -6 3 -1 9 Q 4 15 9 9" stroke="#3f7a3a" strokeWidth="3.5" fill="#bde58f" strokeLinecap="round" />;
    case 'fainted':
      return (
        <g>
          <path d="M-10 6 Q 0 0 10 6" stroke="#14324a" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M2 5 Q 3 15 8 14 Q 11 12 8 5 Z" fill="#ff7b8f" stroke="#14324a" strokeWidth="1.5" />
        </g>
      );
    case 'sleepy':
      return <ellipse cx="0" cy="8" rx="4" ry="3" fill="#14324a" opacity="0.8" />;
    case 'meh':
      return <path d="M-6 6 Q 0 10 6 6" stroke="#14324a" strokeWidth="3" fill="none" strokeLinecap="round" />;
    case 'happy':
      return <path d="M-10 4 Q 0 16 10 4" stroke="#14324a" strokeWidth="3.5" fill="none" strokeLinecap="round" />;
    case 'ecstatic':
      return (
        <g>
          <path d="M-12 2 Q 0 22 12 2 Z" fill="#14324a" />
          <path d="M-6 11 Q 0 16 6 11 Q 0 9 -6 11 Z" fill="#ff7b8f" />
        </g>
      );
  }
}

const INK = '#1b1653';

/**
 * Wardrobe overlays. Every creature shares the ~46×42 head-body at the origin
 * (top of the head at y≈-42, eyes at (±16,-10), mouth at y≈8, chin at y≈42), so
 * one drawing fits all four. Hats sit tilted to the left so they clear Mizu's
 * antenna, Kumo's spout and Fugu's top fin.
 */
export function WearArt({ id }: { id: WearId }) {
  switch (id) {
    case 'cap':
      return (
        <g className="wr wr-cap" transform="translate(-13 -36) rotate(-14)">
          <path d="M-20 -2 C -20 -24, 20 -24, 20 -2 Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="-23" y="-6" width="46" height="9" rx="3.5" fill="#2a4bd7" stroke={INK} strokeWidth="2.5" />
          <path d="M0 -4.5 v6 M-2.6 -1 h5.2 M-3 0.6 q3 3 6 0" stroke="#ffd23f" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <circle cx="0" cy="-20" r="4.5" fill="#ff5c6c" stroke={INK} strokeWidth="2" />
        </g>
      );
    case 'bow':
      return (
        <g className="wr wr-bow" transform="translate(-22 -32) rotate(-20)">
          <path d="M0 0 C -8 -16, -30 -14, -26 2 C -22 14, -8 8, 0 0 Z" fill="#ff6fae" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M0 0 C 8 -16, 30 -14, 26 2 C 22 14, 8 8, 0 0 Z" fill="#ff6fae" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M-18 -4 C -14 -6, -9 -4, -6 -1 M18 -4 C 14 -6, 9 -4, 6 -1" stroke="#ffc2dc" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <ellipse cx="0" cy="0" rx="6" ry="6.5" fill="#ff3f8e" stroke={INK} strokeWidth="2.5" />
        </g>
      );
    case 'flower': {
      // a ring of blooms hugging the top of the head
      const at = [-32, -16, 0, 16, 32].map((x, i) => ({ x, y: -Math.sqrt(1 - (x / 46) ** 2) * 42 + 3, c: ['#ff8fb8', '#ffd23f', '#ff6fae', '#ffffff', '#ff8fb8'][i] }));
      return (
        <g className="wr wr-flower">
          <path d={`M${at[0].x} ${at[0].y} ${at.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ')}`} stroke="#2fbf71" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {at.map((p, i) => (
            <g key={i} transform={`translate(${p.x} ${p.y})`}>
              {[0, 72, 144, 216, 288].map((a) => (
                <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 4.6} cy={Math.sin((a * Math.PI) / 180) * 4.6} r="4" fill={p.c} stroke={INK} strokeWidth="1.4" />
              ))}
              <circle r="2.8" fill="#ffb21f" stroke={INK} strokeWidth="1.2" />
            </g>
          ))}
        </g>
      );
    }
    case 'crown':
      return (
        <g className="wr wr-crown" transform="translate(-13 -37) rotate(-14)">
          <path d="M-19 2 L -21 -20 L -10 -9 L 0 -26 L 10 -9 L 21 -20 L 19 2 Z" fill="#ffd23f" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M-18 -4 H 18" stroke="#f08c00" strokeWidth="3" />
          <path d="M-15 -14 L -12 -11" stroke="#fff6c4" strokeWidth="2" strokeLinecap="round" />
          <circle cx="0" cy="-26" r="3.4" fill="#ff6fae" stroke={INK} strokeWidth="1.8" />
          <circle cx="-21" cy="-20" r="2.6" fill="#3fd0ff" stroke={INK} strokeWidth="1.6" />
          <circle cx="21" cy="-20" r="2.6" fill="#3fd0ff" stroke={INK} strokeWidth="1.6" />
          <circle cx="0" cy="-4" r="3" fill="#ff5c6c" stroke={INK} strokeWidth="1.5" />
        </g>
      );
    case 'specs':
      return (
        <g className="wr wr-specs" stroke={INK} strokeWidth="3" strokeLinecap="round">
          <circle cx="-16" cy="-10" r="12.5" fill="rgba(210, 245, 255, 0.28)" />
          <circle cx="16" cy="-10" r="12.5" fill="rgba(210, 245, 255, 0.28)" />
          <path d="M-4 -12 Q 0 -16 4 -12 M-28.5 -12 L -40 -17 M28.5 -12 L 40 -17" fill="none" />
          <path d="M-22 -16 l4 -3 M10 -16 l4 -3" stroke="#fff" strokeWidth="2" opacity="0.8" />
        </g>
      );
    case 'shades':
      return (
        <g className="wr wr-shades">
          <path d="M-31 -19 H -3 V -11 C -3 -1, -29 -1, -31 -11 Z" fill={INK} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M3 -19 H 31 V -11 C 29 -1, 3 -1, 3 -11 Z" fill={INK} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M-3 -16 Q 0 -19 3 -16 M-31 -18 L -41 -22 M31 -18 L 41 -22" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M-26 -15 l7 0 M8 -15 l7 0" stroke="#7fe0ff" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M-24 -10 l3 0 M10 -10 l3 0" stroke="#ff8fd0" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
        </g>
      );
    case 'bowtie':
      return (
        <g className="wr wr-bowtie" transform="translate(0 30)">
          <path d="M0 0 L -15 -8.5 C -17 -3, -17 3, -15 8.5 Z" fill="#ff5c6c" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M0 0 L 15 -8.5 C 17 -3, 17 3, 15 8.5 Z" fill="#ff5c6c" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="-9" cy="-1" r="1.6" fill="#fff" />
          <circle cx="9" cy="2" r="1.6" fill="#fff" />
          <rect x="-4.5" y="-5" width="9" height="10" rx="3" fill="#e2384b" stroke={INK} strokeWidth="2.2" />
        </g>
      );
    case 'scarf':
      return (
        <g className="wr wr-scarf" strokeLinejoin="round">
          <path d="M14 30 L 26 54 L 15 57 L 6 34 Z" fill="#ff5c6c" stroke={INK} strokeWidth="2.5" />
          <path d="M18 40 l7 -3 M21 47 l7 -3" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <path d="M-39 19 Q 0 34 39 19 L 37 30 Q 0 46 -37 30 Z" fill="#ff5c6c" stroke={INK} strokeWidth="2.5" />
          <path d="M-22 25.5 l-2 11 M-6 28.5 l-1 11 M10 28.5 l1 11 M26 24.5 l2 10" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
        </g>
      );
  }
}

/** Neck first, then face, then head, so a hat brim overlaps glasses arms. */
function Outfit({ wear }: { wear: Wear }) {
  return (
    <g className="mz-outfit">
      {wear.neck && <WearArt id={wear.neck} />}
      {wear.face && <WearArt id={wear.face} />}
      {wear.head && <WearArt id={wear.head} />}
    </g>
  );
}
