/** Plan, funds and category-detail logic from KakiBudget's app.js (budget / fund forms, `renderCategoryDetail`). Pure, so it can be tested. */
import { monthOf, sortNewest, yearOf } from './dates';
import { sum } from './totals';
import type { Entry, Prefs } from './types';
import { MAX_AMOUNT, round } from './util';

/** An amount for an input being edited: always two decimals ("46.80", not "46.8"). */
export const amountText = (n: number): string => Math.abs(n).toFixed(2);

/** Message if the limit text is not allowed (empty, not above zero, too large), else null. */
export function limitError(text: string): string | null {
  const v = Number(text);
  return text.trim() === '' || !Number.isFinite(v) || v <= 0 || v > MAX_AMOUNT ? 'Enter a valid monthly limit greater than zero.' : null;
}

/** Message if the fund form is not allowed, else null. */
export function fundError(amountStr: string, description: string): string | null {
  const v = Number(amountStr);
  return amountStr.trim() === '' || !Number.isFinite(v) || v < 0 || v > MAX_AMOUNT || !description.trim()
    ? 'Add a description and a valid non-negative amount.'
    : null;
}

type LimitPrefs = Pick<Prefs, 'budgets' | 'defaultBudget'>;

/** Saving the limit: this month's own limit, and the default for other months too if asked. */
export function limitPatch(prefs: LimitPrefs, month: string, amount: number, asDefault: boolean): LimitPrefs {
  return {
    budgets: { ...prefs.budgets, [month]: round(amount) },
    defaultBudget: asDefault ? round(amount) : prefs.defaultBudget,
  };
}

/** Removing the limit for one month: `null` there means "none", even when a default exists. */
export function removeLimitPatch(prefs: LimitPrefs, month: string): LimitPrefs {
  return { budgets: { ...prefs.budgets, [month]: null }, defaultBudget: prefs.defaultBudget };
}

export type CategoryScope = 'month' | 'all';

export type CategoryDetail = {
  list: Entry[];
  total: number;
  /** Expenses (>= 0) in the list and refunds (< 0). */
  spent: number;
  refunds: number;
  /** Share of all positive spending in the period, or null (then the average is shown). */
  share: number | null;
  /** Average of the expenses only. */
  average: number;
};

/** Everything behind one category row: Home and Plan use the selected month, Insights all time. */
export function categoryDetail(entries: Entry[], key: string, scope: CategoryScope, month: string): CategoryDetail {
  const list = entries.filter((e) => e.category === key && (scope === 'all' || monthOf(e) === month)).sort(sortNewest);
  const total = sum(list);
  const expenses = list.filter((e) => e.amount >= 0);
  const context = scope === 'all' ? entries : entries.filter((e) => monthOf(e) === month);
  const positive = sum(context.filter((e) => e.amount >= 0));
  return {
    list,
    total,
    spent: expenses.length,
    refunds: list.length - expenses.length,
    share: positive > 0 && total > 0 ? Math.round((total / positive) * 100) : null,
    average: expenses.length ? sum(expenses) / expenses.length : 0,
  };
}

/** Group key for the all-time list: the month, or the year for year-only records. */
export const detailGroup = (e: Entry): string => monthOf(e) || yearOf(e);
