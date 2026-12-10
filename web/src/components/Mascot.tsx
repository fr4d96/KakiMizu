import type { Mood } from '../lib/store';

type Props = {
  mood: Mood;
  /** Changes every time a drink is added → replays the splash reaction. */
  bump: number;
};

/**
 * Mizu — an original round sea-dragon hatchling.
 * Drawn at origin (0,0), roughly 130×150 user units.
 */
export function Mascot({ mood, bump }: Props) {
  return (
    <g className={`mz mz-${mood}`}>
      <g className="mz-bob">
        <g className="mz-react" key={bump}>
          {/* tail */}
          <path
            className="mz-tail"
            d="M34 22 C 62 30, 78 6, 64 -10 C 70 6, 58 16, 40 10 Z"
            fill="#1f9aa3"
          />
          {/* frilly ear-fins */}
          <g className="mz-fin mz-fin-l">
            <path d="M-36 -20 C -62 -40, -74 -10, -60 -2 C -66 -14, -56 -20, -48 -12 C -54 -22, -44 -26, -36 -20 Z" fill="#ff8f7d" />
          </g>
          <g className="mz-fin mz-fin-r">
            <path d="M36 -20 C 62 -40, 74 -10, 60 -2 C 66 -14, 56 -20, 48 -12 C 54 -22, 44 -26, 36 -20 Z" fill="#ff8f7d" />
          </g>
          {/* antenna with glowing droplet */}
          <path d="M0 -40 Q 6 -52 0 -60" stroke="#1f9aa3" strokeWidth="4" fill="none" strokeLinecap="round" />
          <g className="mz-drop">
            <circle cx="0" cy="-70" r="12" fill="#9ff3ff" opacity="0.35" className="mz-glow" />
            <path d="M0 -80 C 7 -71 9 -66 0 -61 C -9 -66 -7 -71 0 -80 Z" fill="#6fe3ff" stroke="#fff" strokeWidth="1.5" />
          </g>
          {/* body */}
          <ellipse cx="0" cy="0" rx="46" ry="42" fill="url(#mzBody)" />
          <ellipse cx="0" cy="14" rx="30" ry="22" fill="#dcfbf3" />
          <path d="M-18 8 Q 0 14 18 8 M-20 17 Q 0 23 20 17 M-16 26 Q 0 31 16 26" stroke="#a9e9dc" strokeWidth="2" fill="none" strokeLinecap="round" />
          {/* arms */}
          <ellipse className="mz-arm mz-arm-l" cx="-40" cy="16" rx="8" ry="12" fill="#2bb3b0" />
          <ellipse className="mz-arm mz-arm-r" cx="40" cy="16" rx="8" ry="12" fill="#2bb3b0" />
          {/* cheeks */}
          <ellipse cx="-26" cy="2" rx="7" ry="4.5" fill="#ff9aa8" opacity="0.7" />
          <ellipse cx="26" cy="2" rx="7" ry="4.5" fill="#ff9aa8" opacity="0.7" />
          {/* face */}
          <Eyes mood={mood} />
          <Mouth mood={mood} />
          {mood === 'sleepy' && (
            <g className="mz-zz" fill="#cfe9ff" fontFamily="system-ui" fontWeight="800">
              <text x="34" y="-42" fontSize="14">z</text>
              <text x="44" y="-56" fontSize="18">z</text>
            </g>
          )}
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

function Eyes({ mood }: { mood: Mood }) {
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
