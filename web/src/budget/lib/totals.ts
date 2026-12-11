import { daysInMonth, MONTHS, dayKeyOf, monthKeyOf, monthOf, pad, shiftMonth, sortNewest, yearOf } from './dates';
import type { Entry, Fund, Prefs } from './types';
import { round } from './util';

/** Sum of amounts (refunds are negative), rounded to 2 decimals. */
export const sum = (list: { amount: number }[]): number => round(list.reduce((t, r) => t + r.amount, 0));

/** Entries in a YYYY-MM month, newest first. Year-only entries belong to no month. */
export const monthEntries = (entries: Entry[], month: string): Entry[] =>
  entries.filter((e) => monthOf(e) === month).sort(sortNewest);

export const monthTotal = (entries: Entry[], month: string): number => sum(monthEntries(entries, month));

export type Group<T> = { key: string; items: T[]; total: number };

/** Group by key, largest total first, then key. */
export function groupBy<T extends { amount: number }>(list: T[], keyFn: (row: T) => string): Group<T>[] {
  const map = new Map<string, T[]>();
  for (const row of list) {
    const key = keyFn(row);
    const items = map.get(key);
    if (items) items.push(row);
    else map.set(key, [row]);
  }
  return [...map].map(([key, items]) => ({ key, items, total: sum(items) })).sort((a, b) => b.total - a.total || a.key.localeCompare(b.key));
}

/** Category totals for a list, largest first. */
export const categoryTotals = (list: Entry[]): Group<Entry>[] => groupBy(list, (e) => e.category);

/** Share of a category among positive totals (null = net refund, shown as "net refund"). */
export function categoryShare(groups: Group<Entry>[], group: Group<Entry>): number | null {
  const positive = groups.reduce((s, g) => s + Math.max(0, g.total), 0);
  return positive > 0 && group.total >= 0 ? Math.round((group.total / positive) * 100) : null;
}

export type MonthComparison = {
  /** Percent change, 1-2 decimals; null when there is nothing to compare (no last month, or nothing this month). */
  deltaPct: number | null;
  /** This month's total, or its first-N-days total when comparing a part month. */
  compareTotal: number;
  prevTotal: number;
  /** Wording used by KakiBudget, e.g. "vs Oct 2026", "vs 1–11 Oct", "vs full Oct". */
  label: string;
};

/**
 * This month vs last month. While the current month is in progress and no record is month- or year-only,
 * only last month's days up to today's date are compared (app.js behaviour).
 */
export function compareToLastMonth(entries: Entry[], selected: string, now: Date = new Date()): MonthComparison {
  const currentMonth = monthKeyOf(now);
  const list = monthEntries(entries, selected);
  const total = sum(list);
  const prevKey = shiftMonth(selected, -1);
  let previous = entries.filter((e) => monthOf(e) === prevKey);
  let label = `vs ${MONTHS[Number(prevKey.slice(5, 7)) - 1]} ${prevKey.slice(0, 4)}`;
  let compareTotal = total;
  const dom = now.getDate();
  if (selected === currentMonth && ![...list, ...previous].some((e) => e.date.length < 10)) {
    previous = previous.filter((e) => Number(e.date.slice(8, 10)) <= dom);
    compareTotal = sum(list.filter((e) => Number(e.date.slice(8, 10)) <= dom));
    label = `vs 1–${Math.min(dom, daysInMonth(prevKey))} ${MONTHS[Number(prevKey.slice(5, 7)) - 1]}`;
  } else if (selected === currentMonth) label = `vs full ${MONTHS[Number(prevKey.slice(5, 7)) - 1]}`;
  const prevTotal = sum(previous);
  const deltaPct = prevTotal > 0 && list.length ? round(((compareTotal - prevTotal) / prevTotal) * 100) : null;
  return { deltaPct, compareTotal, prevTotal, label };
}

/** Days the daily average divides by: days so far for the current month, the whole month otherwise. */
export const averageDays = (selected: string, now: Date = new Date()): number =>
  selected === monthKeyOf(now) ? now.getDate() : daysInMonth(selected);

/** Month total / days (unrounded, like app.js; round when displaying). */
export const dailyAverage = (entries: Entry[], selected: string, now: Date = new Date()): number =>
  monthTotal(entries, selected) / averageDays(selected, now);

/** The 7 daily totals ending at the last counted day, for the sparkline. Month-only entries are not in any day. */
export function sparkline(list: Entry[], days: number): number[] {
  return Array.from({ length: 7 }, (_, i) =>
    sum(list.filter((e) => e.date.length === 10 && Number(e.date.slice(8, 10)) === Math.max(1, days - 6 + i))));
}

export type Bar = { key: string; value: number; label: string; tick: boolean; current: boolean; future: boolean };

/** One bar per day of the selected month. */
export function dailySeries(list: Entry[], selected: string, now: Date = new Date()): Bar[] {
  const days = daysInMonth(selected);
  const today = dayKeyOf(now);
  return Array.from({ length: days }, (_, i) => {
    const day = i + 1;
    const key = `${selected}-${pad(day)}`;
    return { key, value: sum(list.filter((e) => e.date === key)), label: String(day), tick: day === 1 || day % 5 === 0 || day === days, current: key === today, future: key > today };
  });
}

/** 12 bars: the selected month and the 11 before it. */
export function monthlySeries(entries: Entry[], selected: string, now: Date = new Date()): Bar[] {
  const currentMonth = monthKeyOf(now);
  return Array.from({ length: 12 }, (_, i) => {
    const key = shiftMonth(selected, i - 11);
    return { key, value: sum(entries.filter((e) => monthOf(e) === key)), label: MONTHS[Number(key.slice(5, 7)) - 1], tick: i % 2 === 0 || i === 11, current: key === selected, future: key > currentMonth };
  });
}

/** Axis ceiling and step for a bar chart (app.js scale). */
export function chartScale(bars: Bar[]): { max: number; ceiling: number } {
  const max = Math.max(...bars.map((b) => Math.max(0, b.value)), 1);
  const unit = max > 1000 ? 500 : max > 250 ? 100 : max > 50 ? 25 : 10;
  return { max, ceiling: Math.max(unit, Math.ceil(max / unit) * unit) };
}

export const yearTotals = (entries: Entry[]): Group<Entry>[] => groupBy(entries, yearOf).sort((a, b) => b.key.localeCompare(a.key));

export type Insights = {
  allTime: number;
  count: number;
  firstMonth: string | null;
  year: string;
  yearTotal: number;
  yearCount: number;
  yearOnlyCount: number;
  /** Average per calendar month across the whole span, including empty months. Year-only entries excluded. */
  monthlyAverage: number;
  spanMonths: number;
};

/** All-time and yearly totals for the Insights page. `selected` picks the year. */
export function insights(entries: Entry[], selected: string, now: Date = new Date()): Insights {
  const currentMonth = monthKeyOf(now);
  const year = selected.slice(0, 4);
  const yearEntries = entries.filter((e) => yearOf(e) === year);
  const months = [...new Set(entries.map(monthOf).filter((m): m is string => !!m))].sort();
  const last = months.length ? (months[months.length - 1] > currentMonth ? months[months.length - 1] : currentMonth) : currentMonth;
  const distance = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)) + 1;
  const span = months.length ? distance(months[0], last) : 0;
  return {
    allTime: sum(entries),
    count: entries.length,
    firstMonth: months[0] ?? null,
    year,
    yearTotal: sum(yearEntries),
    yearCount: yearEntries.length,
    yearOnlyCount: yearEntries.filter((e) => e.date.length === 4).length,
    monthlyAverage: span ? sum(entries.filter((e) => monthOf(e))) / span : 0,
    spanMonths: span,
  };
}

/** One row of the yearly table: months with records, average per such month, year total. */
export function yearRow(g: Group<Entry>): { year: string; months: number; average: number | null; total: number } {
  const months = new Set(g.items.map(monthOf).filter(Boolean)).size;
  return { year: g.key, months, average: months ? sum(g.items.filter((e) => monthOf(e))) / months : null, total: g.total };
}

export const fundsTotal = (funds: Fund[]): number => sum(funds);

/** The limit for a month: its own override (null = none) else the default. */
export const budgetFor = (prefs: Pick<Prefs, 'budgets' | 'defaultBudget'>, month: string): number | null =>
  Object.prototype.hasOwnProperty.call(prefs.budgets, month) ? prefs.budgets[month] : prefs.defaultBudget;

export type BudgetProgress = { budget: number; left: number; pct: number; over: boolean };

/** Progress against a limit; null when there is no limit. `pct` is unclamped, 0 minimum. */
export function budgetProgress(total: number, budget: number | null): BudgetProgress | null {
  if (!budget || budget <= 0) return null;
  const left = round(budget - total);
  const pct = Math.max(0, (total / budget) * 100);
  return { budget, left, pct, over: pct > 100 };
}

/** Counts shown under the month total: expenses (>= 0) and refunds (< 0). */
export function expenseCounts(list: Entry[]): { expenses: number; refunds: number } {
  const expenses = list.filter((e) => e.amount >= 0).length;
  return { expenses, refunds: list.length - expenses };
}

/** Category names offered when adding: the defaults plus any already used, sorted. */
export function categoryOptions(entries: Entry[], defaults: string[]): string[] {
  return [...new Set([...defaults, ...entries.map((e) => e.category)])].sort((a, b) => a.localeCompare(b));
}
