import { useState, type ReactNode } from 'react';
import { dateLabel, monthKeyOf, monthName } from '../lib/dates';
import { averageDays, categoryTotals, dailySeries, expenseCounts, monthEntries, monthlySeries, sparkline, sum } from '../lib/totals';
import type { Entry } from '../lib/types';
import { displayCategory, rm } from '../format';
import { MonthChart } from './MonthChart';
import { Sparkline } from './Sparkline';

const Amt = ({ children }: { children: ReactNode }) => <span className="sensitive">{children}</span>;

/** The daily-average sparkline card and the "Spending rhythm" chart for the selected month (lives on Insights). */
export function RhythmCards({ entries, month, now, hideAmounts, onMonth }: { entries: Entry[]; month: string; now: Date; hideAmounts: boolean; onMonth: (key: string) => void }) {
  const [mode, setMode] = useState<'daily' | 'monthly'>('daily');
  const [picked, setPicked] = useState<string | null>(null);
  const currentMonth = monthKeyOf(now);
  const list = monthEntries(entries, month);
  const total = sum(list);
  const days = averageDays(month, now);
  const avg = total / days;
  const counts = expenseCounts(list);
  const bars = mode === 'daily' ? dailySeries(list, month, now) : monthlySeries(entries, month, now);
  const top = categoryTotals(list)[0];
  const pickedBar = bars.find((b) => b.key === picked);
  const nameOf = (b: { key: string }) => (mode === 'daily' ? dateLabel(b.key, true) : monthName(b.key, true));
  const undated = list.filter((e) => e.date.length === 7);
  const refunds = list.filter((e) => e.amount < 0);
  const insight =
    mode === 'daily' && undated.length
      ? `${undated.length} month-only record${undated.length === 1 ? ' is' : 's are'} in your total, not this daily chart.`
      : mode === 'daily' && refunds.length
        ? 'Daily bars show net spending. Negative daily totals sit at the baseline.'
        : top && total > 0
          ? `${displayCategory(top.key)} is your biggest category this month.`
          : 'A little awareness goes a long way.';
  const pickBar = (b: { key: string }) => {
    setPicked(b.key);
    if (mode === 'monthly') onMonth(b.key);
  };

  return (
    <>
      <section className="b-card b-avg">
        <div className="b-avg-text">
          <p className="b-eyebrow">A DAY, ON AVERAGE · {monthName(month, true).toUpperCase()}</p>
          <p className="b-avg-value sensitive">{rm(avg)}</p>
          <p className="b-foot">
            {month === currentMonth ? `Across ${days} day${days === 1 ? '' : 's'} this month` : month > currentMonth ? 'Planned, across the full month' : `Across all ${days} days`}
          </p>
          <p className="b-foot">
            {counts.expenses} expense{counts.expenses === 1 ? '' : 's'}
            {counts.refunds ? ` · plus ${counts.refunds} refund${counts.refunds === 1 ? '' : 's'}` : ''}
          </p>
        </div>
        <Sparkline values={sparkline(list, days)} />
      </section>

      <section className="b-card">
        <div className="b-head">
          <div>
            <h2>Spending rhythm</h2>
            <p>{mode === 'daily' ? 'Your month, one day at a time.' : 'A little perspective on the past year.'}</p>
          </div>
          <div className="b-seg small" role="group" aria-label="Chart period">
            {(['daily', 'monthly'] as const).map((m) => (
              <button key={m} className={mode === m ? 'on' : ''} aria-pressed={mode === m} onClick={() => { setMode(m); setPicked(null); }}>
                {m === 'daily' ? 'Daily' : 'Monthly'}
              </button>
            ))}
          </div>
        </div>
        <div className="b-readout" aria-live="polite">
          {pickedBar ? (
            <>
              {mode === 'daily' ? dateLabel(pickedBar.key) : monthName(pickedBar.key)} · <Amt>{rm(pickedBar.value)}</Amt>
            </>
          ) : mode === 'monthly' ? 'Tap a month to explore' : 'Tap a bar to explore'}
        </div>
        <MonthChart bars={bars} picked={picked} nameOf={nameOf} onPick={pickBar} disabled={hideAmounts} />
        <p className="b-foot">{insight}</p>
      </section>
    </>
  );
}
