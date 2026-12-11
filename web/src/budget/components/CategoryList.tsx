import { categoryShare, type Group } from '../lib/totals';
import type { Entry } from '../lib/types';
import { categoryStyle, displayCategory, rm } from '../format';

type Props = {
  groups: Group<Entry>[];
  /** Plan and Insights: a bar per row and "of spending" (app.js `withBars`). Home: a spectrum strip and "N moments". */
  bars?: boolean;
  /** Show only the first N rows (Home shows 4). */
  limit?: number;
  onOpen: (key: string) => void;
};

/** KakiBudget's category rows (app.js `categoriesHTML`). Each row opens the category detail pop-up. */
export function CategoryList({ groups, bars = false, limit = Infinity, onOpen }: Props) {
  if (groups.length === 0) {
    return (
      <div className="b-empty-box">
        <p><b>A place for every ringgit.</b></p>
        <p>Your categories will take shape as you add expenses.</p>
      </div>
    );
  }
  const positive = groups.reduce((s, g) => s + Math.max(0, g.total), 0);
  const max = Math.max(...groups.map((g) => Math.max(0, g.total)), 1);
  const shown = groups.slice(0, limit);
  const hasNet = groups.some((g) => g.total < 0);
  return (
    <>
      {!bars && (
        <div className="b-spectrum" aria-hidden="true">
          {groups.filter((g) => g.total > 0).map((g) => (
            <span key={g.key} style={{ width: `${(g.total / positive) * 100}%`, background: categoryStyle(g.key).bar }} />
          ))}
        </div>
      )}
      <ul className="b-list">
        {shown.map((g) => {
          const c = categoryStyle(g.key);
          const share = categoryShare(groups, g);
          const n = g.items.length;
          return (
            <li key={g.key}>
              <button
                className="b-row b-tap"
                onClick={() => onOpen(g.key)}
                aria-haspopup="dialog"
                aria-label={`See ${n} transaction${n === 1 ? '' : 's'} in ${displayCategory(g.key)}, ${rm(g.total)}`}
              >
                <span className="b-icon" style={{ background: c.bg, color: c.color }} aria-hidden="true">{c.icon}</span>
                <span className="b-row-main">
                  <b>{displayCategory(g.key)}</b>
                  {bars ? (
                    <span className="b-minitrack" aria-hidden="true"><span style={{ width: `${(Math.max(0, g.total) / max) * 100}%`, background: c.bar }} /></span>
                  ) : (
                    <small>{n} moment{n === 1 ? '' : 's'}</small>
                  )}
                </span>
                <span className="b-row-end">
                  <b className="sensitive">{rm(g.total)}</b>
                  <small>{share === null ? 'net refund' : `${share}%${bars ? (hasNet ? ' of positive totals' : ' of spending') : ''}`}</small>
                </span>
                <span className="b-chev" aria-hidden="true">›</span>
              </button>
            </li>
          );
        })}
      </ul>
      {groups.length > shown.length && (
        <p className="b-foot">And {groups.length - shown.length} more categor{groups.length - shown.length === 1 ? 'y' : 'ies'}. All part of the picture.</p>
      )}
    </>
  );
}
