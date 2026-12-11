/** Seven daily totals as a small line (app.js: viewBox 0 0 67 30). */
export function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const points = values.map((n, i) => `${i * 11},${25 - (20 * Math.max(0, n)) / max}`).join(' ');
  return (
    <svg className="b-spark" viewBox="0 0 67 30" fill="none" aria-hidden="true">
      <polyline points={points} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
