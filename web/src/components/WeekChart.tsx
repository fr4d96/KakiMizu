import { dayKey, lastNDays, totalFor, type State } from '../lib/store';

const fmt = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });

export function WeekChart({ state }: { state: State }) {
  const goal = state.settings.goal;
  const days = lastNDays(7);
  const today = dayKey();
  return (
    <section className="card week">
      <h3>This week</h3>
      <div className="bars">
        {days.map((d, i) => {
          const k = dayKey(d);
          const v = totalFor(state, k);
          const h = Math.min(1, v / goal);
          return (
            <div key={k} className={`bar ${k === today ? 'today' : ''} ${v >= goal ? 'done' : ''}`}>
              <div className="bar-track">
                <div className="bar-fill" style={{ height: `${Math.max(4, h * 100)}%`, animationDelay: `${i * 60}ms` }} />
              </div>
              <span>{fmt.format(d)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
