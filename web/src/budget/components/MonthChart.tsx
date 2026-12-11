import { chartScale, type Bar } from '../lib/totals';
import { rm } from '../format';

type Props = {
  bars: Bar[];
  /** The bar picked by tapping (daily chart) */
  picked: string | null;
  /** Label for a bar, used for the screen reader and the readout. */
  nameOf: (b: Bar) => string;
  onPick: (b: Bar) => void;
  disabled?: boolean;
};

const W = 320;
const H = 150;
const LEFT = 30;
const TOP = 8;
const BOTTOM = 20;

const tick = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n)));

/** Daily or monthly bars as plain SVG (no chart library). Every bar is a button-like hit area. */
export function MonthChart({ bars, picked, nameOf, onPick, disabled }: Props) {
  const { ceiling } = chartScale(bars);
  const plotH = H - TOP - BOTTOM;
  const slot = (W - LEFT) / bars.length;
  const barW = Math.max(3, slot * 0.62);
  const y = (v: number) => TOP + plotH - (Math.max(0, v) / ceiling) * plotH;
  return (
    <svg className="b-chart" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Spending chart">
      {[0, 0.5, 1].map((f) => (
        <g key={f} aria-hidden="true">
          <line x1={LEFT} x2={W} y1={TOP + plotH * (1 - f)} y2={TOP + plotH * (1 - f)} className="b-grid" />
          <text x={LEFT - 6} y={TOP + plotH * (1 - f) + 3.5} className="b-axis" textAnchor="end">{tick(ceiling * f)}</text>
        </g>
      ))}
      {bars.map((b, i) => {
        const x = LEFT + i * slot + (slot - barW) / 2;
        const top = y(b.value);
        const h = Math.max(b.value > 0 ? 2 : 0, TOP + plotH - top);
        const cls = `b-bar${b.current ? ' current' : ''}${b.future ? ' future' : ''}${picked === b.key ? ' picked' : ''}`;
        return (
          <g key={b.key}>
            <rect x={x} y={TOP + plotH - h} width={barW} height={h} rx={Math.min(3, barW / 2)} className={cls} />
            {b.tick && (
              <text x={x + barW / 2} y={H - 5} className="b-axis" textAnchor="middle" aria-hidden="true">{b.label}</text>
            )}
            {!disabled && (
              <rect
                x={LEFT + i * slot}
                y={TOP}
                width={slot}
                height={plotH + BOTTOM}
                className="b-hit"
                role="button"
                tabIndex={-1}
                aria-label={`${nameOf(b)}: ${rm(b.value)}`}
                onClick={() => onPick(b)}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
