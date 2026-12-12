import { useMemo } from 'react';
import { PanelSheet } from '../../components/PanelSheet';
import { Coin } from '../../components/ShopSheet';
import { MONTHS, monthKeyOf, monthName, pad } from '../lib/dates';
import { GAME_START, report, stars } from '../lib/game';
import type { Entry, Prefs } from '../lib/types';
import { displayCategory, categoryStyle, rm } from '../format';

type Props = {
  open: boolean;
  onClose: () => void;
  entries: Entry[];
  prefs: Prefs;
  month: string;
  now: Date;
  onMonth: (month: string) => void;
};

const Stars = ({ n, big }: { n: number; big?: boolean }) => (
  <span className={`g-stars${big ? ' big' : ''}`} aria-label={`${n} of 3 stars`}>
    {'★'.repeat(n)}<span className="off">{'★'.repeat(3 - n)}</span>
  </span>
);

/** A month's report card, its category zones, and the year's star map. */
export function GameSheet({ open, onClose, entries, prefs, month, now, onMonth }: Props) {
  const current = monthKeyOf(now);
  const finished = month < current;
  const r = useMemo(() => report(entries, prefs, month, now), [entries, prefs, month, now]);
  const year = month.slice(0, 4);
  const map = useMemo(
    () => MONTHS.map((label, i) => {
      const key = `${year}-${pad(i + 1)}`;
      return { key, label, state: key > current ? 'future' : key === current ? 'now' : 'done', stars: key < current ? stars(entries, prefs, key) : 0 };
    }),
    [entries, prefs, year, current],
  );
  const total = map.reduce((n, m) => n + m.stars, 0);
  const defended = r.zones.filter((z) => z.defended).length;
  const questsDone = r.quests.filter((q) => q.done).length;
  const under = r.limit !== null && r.spent <= r.limit;

  return (
    <PanelSheet open={open} onClose={onClose} label={`${monthName(month, true)} report`}>
      <div className="card panel g-sheet">
        <h3 className="g-title">{monthName(month, true)}</h3>
        <p className="g-lead">{finished ? 'Month report' : month === current ? 'In progress · stars come when the month ends' : 'Not started yet'}</p>
        {finished && <Stars n={r.stars} big />}
        <ul className="g-crit">
          <li><span>✍️ {r.entries ? `Logged: ${r.entries} entr${r.entries === 1 ? 'y' : 'ies'}` : 'Nothing logged'}</span><b className={r.entries ? 'ok' : 'no'}>{r.entries ? '★' : '–'}</b></li>
          <li>
            <span className="sensitive">💰 {r.limit !== null ? `${rm(r.spent)} of ${rm(r.limit)}` : 'No monthly limit'}</span>
            <b className={under ? 'ok' : 'no'}>{r.limit === null ? '–' : !finished ? (under ? 'On track' : 'Over') : under ? '★' : 'Over'}</b>
          </li>
          <li><span>🛡 Zones defended {defended}/{r.zones.length}</span><b className={r.zones.length && defended === r.zones.length ? 'ok' : 'no'}>{r.zones.length ? (defended === r.zones.length ? (finished && r.stars === 3 ? '★' : 'All') : 'Not all') : '–'}</b></li>
          <li><span>📜 Quests cleared {questsDone}/3{r.closed ? ' · logged ✅' : ''}</span><b className="ok">{month < GAME_START ? 'Before coins' : <>+{r.coins} <Coin small /></>}</b></li>
        </ul>

        {r.zones.length > 0 && (
          <>
            <h4 className="g-sub">Category zones <small>· line = your 3-month average</small></h4>
            <ul className="g-zones">
              {r.zones.map((z) => {
                const max = Math.max(z.spent, z.average) * 1.15;
                return (
                  <li key={z.category}>
                    <span className="g-zic" aria-hidden="true">{categoryStyle(z.category).icon}</span>
                    <span className="g-zname">{displayCategory(z.category)}</span>
                    <span className={`g-ztag${z.defended ? '' : ' hot'}`}>{z.defended ? 'Defended 🛡' : 'Under attack'}</span>
                    <span className="g-zbar" aria-hidden="true">
                      <i className={z.defended ? '' : 'hot'} style={{ width: `${(z.spent / max) * 100}%` }} />
                      <u style={{ left: `${(z.average / max) * 100}%` }} />
                    </span>
                    <span className="g-zamt sensitive">{rm(z.spent)} · avg {rm(z.average)}</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <h4 className="g-sub">{year} map <span className="g-total">{total} ★</span></h4>
        <div className="g-year">
          {map.map((m) => (
            <button key={m.key} className={`g-mo ${m.state}${m.key === month ? ' on' : ''}`} disabled={m.state === 'future'} onClick={() => onMonth(m.key)} aria-label={`${monthName(m.key, true)}${m.state === 'done' ? `, ${m.stars} stars` : ''}`}>
              <b>{m.label}</b>
              {m.state === 'done' ? <Stars n={m.stars} /> : <span className="g-dots">{m.state === 'now' ? '…' : ''}</span>}
            </button>
          ))}
        </div>
        <p className="b-foot g-legend">★ month logged · ★★ under your limit · ★★★ under your limit and every zone defended</p>
        <button className="b-btn g-done" onClick={onClose}>Done</button>
      </div>
    </PanelSheet>
  );
}
