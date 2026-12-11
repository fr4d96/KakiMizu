import { loadBudgetState } from './lib/store';
import { monthKeyOf } from './lib/dates';
import { monthTotal } from './lib/totals';
import { rm } from './format';
import { STORAGE_KEY } from './lib/types';

/** One line for the title menu ("RM 1,284.50 this month"), read straight from saved data. Never throws. */
export function budgetSummary(now: Date = new Date()): string {
  try {
    const s = loadBudgetState();
    if (s.dataBlocked) return 'Needs attention';
    let stored = false;
    try { stored = localStorage.getItem(STORAGE_KEY) !== null; } catch { /* blocked */ }
    if (!stored && !s.prefs.started) return 'Sample data';
    return `${rm(monthTotal(s.data.entries, monthKeyOf(now)))} this month`;
  } catch {
    return '';
  }
}
