import { weekMap } from '../lib/game';
import type { State } from '../lib/store';

const fmt = new Intl.DateTimeFormat(undefined, { weekday: 'short' });

/** The last 7 days as a level-select path: each day is a node with 0–3 stars. */
export function WeekChart({ state }: { state: State }) {
  const days = weekMap(state);
  const earned = days.reduce((n, d) => n + d.stars, 0);
  return (
    <section className="card panel week">
      <div className="panel-head">
        <h3>🗺️ Week map</h3>
        <span className="pill">⭐ {earned}/21</span>
      </div>
      <ol className="map">
        {days.map((d, i) => (
          <li key={d.key} className={`node s${d.stars} ${d.today ? 'today' : ''}`} style={{ animationDelay: `${i * 60}ms` }}>
            <span className="stars" aria-label={`${d.stars} of 3 stars`}>
              {[0, 1, 2].map((s) => (
                <span key={s} className={s < d.stars ? 'on' : ''}>★</span>
              ))}
            </span>
            <span className="dot">{d.today ? '💧' : d.stars === 3 ? '👑' : d.date.getDate()}</span>
            <span className="day">{d.today ? 'Today' : fmt.format(d.date)}</span>
          </li>
        ))}
      </ol>
      <p className="map-key">★ half the goal · ★★ goal · ★★★ goal + all quests</p>
    </section>
  );
}
