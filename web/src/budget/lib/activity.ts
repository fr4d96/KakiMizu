/** Activity page logic from KakiBudget's app.js `renderActivity`: scope, category, search, sort. Pure, so it can be tested. */
import { displayCategory } from '../format';
import { monthOf, sortNewest } from './dates';
import type { Entry } from './types';

export type ActivityScope = 'month' | 'all';
export type ActivitySort = 'newest' | 'oldest' | 'largest';
export type ActivityFilters = { scope: ActivityScope; query: string; category: string; sort: ActivitySort };

export const defaultFilters = (): ActivityFilters => ({ scope: 'month', query: '', category: '', sort: 'newest' });

// The lowercase text a search runs against; built once per entry, not once per keystroke.
const haystacks = new WeakMap<Entry, string>();
function haystack(e: Entry): string {
  let h = haystacks.get(e);
  if (h === undefined) {
    h = `${e.description} ${e.note} ${e.category} ${displayCategory(e.category)} ${e.date}`.toLowerCase();
    haystacks.set(e, h);
  }
  return h;
}

const sorters: Record<ActivitySort, (a: Entry, b: Entry) => number> = {
  largest: (a, b) => b.amount - a.amount || sortNewest(a, b),
  oldest: (a, b) => a.date.localeCompare(b.date) || a.amount - b.amount,
  newest: sortNewest,
};

/** Entries for the Activity list. `month` is the selected YYYY-MM; month-only dates belong to that month, year-only ones only show in All time. */
export function filterActivity(entries: Entry[], f: ActivityFilters, month: string): Entry[] {
  const q = f.query.trim().toLowerCase();
  const list = entries.filter(
    (e) => (f.scope === 'all' || monthOf(e) === month) && (!f.category || e.category === f.category) && (!q || haystack(e).includes(q)),
  );
  return list.sort(sorters[f.sort]);
}

/** Distinct categories in use, sorted, for the filter menu. */
export const usedCategories = (entries: Entry[]): string[] => [...new Set(entries.map((e) => e.category))].sort((a, b) => a.localeCompare(b));

export const hasFilters = (f: ActivityFilters): boolean => !!(f.query.trim() || f.category);
