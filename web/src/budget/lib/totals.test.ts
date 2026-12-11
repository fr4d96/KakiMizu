import { describe, expect, it } from 'vitest';
import { averageDays, budgetFor, budgetProgress, categoryShare, categoryTotals, chartScale, compareToLastMonth, dailyAverage, dailySeries, fundsTotal, insights, monthEntries, monthTotal, monthlySeries, sparkline, sum, yearRow, yearTotals } from './totals';
import type { Entry } from './types';

let n = 0;
const e = (date: string, amount: number, category = 'Grocery'): Entry => ({ id: `e${n++}`, date, amount, category, description: '', note: '' });
const NOW = new Date(2026, 11, 11); // 11 Dec 2026

describe('month totals', () => {
  const entries = [e('2026-12-01', 10.1), e('2026-12-05', 20.2), e('2026-12', 5), e('2026', 999), e('2026-11-30', 7)];
  it('includes month-only, excludes year-only and other months', () => {
    expect(monthTotal(entries, '2026-12')).toBe(35.3);
    expect(monthEntries(entries, '2026-12')).toHaveLength(3);
  });
  it('sums without float drift', () => {
    expect(sum([{ amount: 0.1 }, { amount: 0.2 }])).toBe(0.3);
  });
  it('refunds reduce the total', () => {
    expect(monthTotal([e('2026-12-01', 100), e('2026-12-02', -30)], '2026-12')).toBe(70);
  });
});

describe('compareToLastMonth', () => {
  it('compares same days of last month while the month is in progress', () => {
    const entries = [e('2026-11-05', 100), e('2026-11-20', 900), e('2026-12-03', 150)];
    const c = compareToLastMonth(entries, '2026-12', NOW);
    expect(c.prevTotal).toBe(100); // 20 Nov is after day 11
    expect(c.compareTotal).toBe(150);
    expect(c.deltaPct).toBe(50);
    expect(c.label).toBe('vs 1–11 Nov');
  });
  it('compares to the full previous month when a record is month-only', () => {
    const entries = [e('2026-11', 200), e('2026-12-03', 100)];
    const c = compareToLastMonth(entries, '2026-12', NOW);
    expect(c.prevTotal).toBe(200);
    expect(c.deltaPct).toBe(-50);
    expect(c.label).toBe('vs full Nov');
  });
  it('uses the whole of both months for a past month', () => {
    const entries = [e('2026-10-02', 50), e('2026-11-02', 40), e('2026-11-28', 60)];
    const c = compareToLastMonth(entries, '2026-11', NOW);
    expect(c.prevTotal).toBe(50);
    expect(c.compareTotal).toBe(100);
    expect(c.deltaPct).toBe(100);
    expect(c.label).toBe('vs Oct 2026');
  });
  it('has no delta without last month or without this month', () => {
    expect(compareToLastMonth([e('2026-12-01', 5)], '2026-12', NOW).deltaPct).toBeNull();
    expect(compareToLastMonth([e('2026-11-01', 5)], '2026-12', NOW).deltaPct).toBeNull();
  });
});

describe('daily average', () => {
  const entries = [e('2026-12-02', 110), e('2026-11-02', 300)];
  it('divides by days so far in the current month', () => {
    expect(averageDays('2026-12', NOW)).toBe(11);
    expect(dailyAverage(entries, '2026-12', NOW)).toBe(10);
  });
  it('divides by the full month otherwise', () => {
    expect(averageDays('2026-11', NOW)).toBe(30);
    expect(dailyAverage(entries, '2026-11', NOW)).toBe(10);
  });
  it('sparkline takes the last 7 days, skipping month-only records', () => {
    const list = [e('2026-12-11', 5), e('2026-12-05', 2), e('2026-12-04', 99), e('2026-12', 50)];
    expect(sparkline(list, 11)).toEqual([2, 0, 0, 0, 0, 0, 5]);
  });
});

describe('series', () => {
  it('daily series has a bar per day and marks today/future', () => {
    const bars = dailySeries([e('2026-12-11', 12), e('2026-12-11', -2), e('2026-12', 50)], '2026-12', NOW);
    expect(bars).toHaveLength(31);
    expect(bars[10]).toMatchObject({ key: '2026-12-11', value: 10, current: true, future: false });
    expect(bars[11].future).toBe(true);
    expect(bars.reduce((s, b) => s + b.value, 0)).toBe(10);
  });
  it('monthly series spans 12 months ending at the selected one', () => {
    const bars = monthlySeries([e('2026-12-01', 5), e('2025-12-01', 9), e('2026-01', 4)], '2026-12', NOW);
    expect(bars.map((b) => b.key)[0]).toBe('2026-01');
    expect(bars).toHaveLength(12);
    expect(bars[0].value).toBe(4);
    expect(bars[11]).toMatchObject({ value: 5, current: true });
  });
  it('chart scale', () => {
    expect(chartScale([{ value: 0 } as never]).ceiling).toBe(10);
    expect(chartScale([{ value: 260 } as never]).ceiling).toBe(300);
    expect(chartScale([{ value: 1200 } as never]).ceiling).toBe(1500);
  });
});

describe('categories', () => {
  const list = [e('2026-12-01', 50, 'Food'), e('2026-12-02', 30, 'Food'), e('2026-12-03', 20, 'Fuel'), e('2026-12-04', -5, 'Fuel')];
  it('groups largest first', () => {
    const g = categoryTotals(list);
    expect(g.map((x) => [x.key, x.total])).toEqual([['Food', 80], ['Fuel', 15]]);
    expect(categoryShare(g, g[0])).toBe(84);
  });
  it('net refunds have no share', () => {
    const g = categoryTotals([e('2026-12-01', 10, 'A'), e('2026-12-02', -20, 'B')]);
    expect(categoryShare(g, g[1])).toBeNull();
  });
});

describe('yearly and all-time', () => {
  const entries = [e('2025', 1200), e('2026-01-10', 100), e('2026-03', 200), e('2026-12-01', 300)];
  it('year totals newest first', () => {
    const y = yearTotals(entries);
    expect(y.map((g) => g.key)).toEqual(['2026', '2025']);
    expect(yearRow(y[0])).toEqual({ year: '2026', months: 3, average: 200, total: 600 });
    expect(yearRow(y[1])).toEqual({ year: '2025', months: 0, average: null, total: 1200 });
  });
  it('insights', () => {
    const i = insights(entries, '2026-12', NOW);
    expect(i.allTime).toBe(1800);
    expect(i.yearTotal).toBe(600);
    expect(i.yearOnlyCount).toBe(0);
    expect(i.firstMonth).toBe('2026-01');
    expect(i.spanMonths).toBe(12);
    expect(i.monthlyAverage).toBe(50); // year-only excluded
    expect(insights(entries, '2025-06', NOW).yearOnlyCount).toBe(1);
  });
  it('empty data is zero, not NaN', () => {
    const i = insights([], '2026-12', NOW);
    expect(i).toMatchObject({ allTime: 0, monthlyAverage: 0, spanMonths: 0 });
  });
});

describe('funds and budget', () => {
  it('funds total', () => expect(fundsTotal([{ id: 'a', description: '', amount: 10.1 }, { id: 'b', description: '', amount: 0.2 }])).toBe(10.3));
  it('budgetFor honours a null override', () => {
    const p = { defaultBudget: 500, budgets: { '2026-11': 800, '2026-12': null } };
    expect(budgetFor(p, '2026-11')).toBe(800);
    expect(budgetFor(p, '2026-12')).toBeNull();
    expect(budgetFor(p, '2026-10')).toBe(500);
  });
  it('progress', () => {
    expect(budgetProgress(100, null)).toBeNull();
    expect(budgetProgress(100, 400)).toEqual({ budget: 400, left: 300, pct: 25, over: false });
    expect(budgetProgress(500, 400)).toMatchObject({ left: -100, over: true });
    expect(budgetProgress(-20, 400)?.pct).toBe(0);
  });
  it('averageDays/dailyAverage never NaN', () => expect(Number.isFinite(dailyAverage([], '2026-12', NOW))).toBe(true));
});
