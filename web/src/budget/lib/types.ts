/** Data shapes shared with KakiBudget (app.js) so its backups and the Google Sheet keep working. */

/** One spending record. `amount` is signed: a negative amount is a refund. `date` is YYYY-MM-DD, YYYY-MM or YYYY. */
export type Entry = {
  id: string;
  date: string;
  amount: number;
  category: string;
  description: string;
  note: string;
};

/** Funds received (all-time, not tied to a month). */
export type Fund = { id: string; description: string; amount: number };

/** What `house-spending-tracker.v1` holds. */
export type BudgetRecords = { entries: Entry[]; funds: Fund[] };

/** `kakibudget.preferences.v2`. Unknown fields (e.g. KakiBudget's `accent`) are kept, never dropped. */
export type Prefs = {
  started: boolean;
  /** Monthly limit used when a month has no override. */
  defaultBudget: number | null;
  /** Per-month limits keyed YYYY-MM; `null` means "no limit this month" even if a default exists. */
  budgets: Record<string, number | null>;
  hideAmounts: boolean;
  /** true = animations off. */
  reduceMotion: boolean;
} & Record<string, unknown>;

/** A payment QR code image (`kakibudget.qr.v1`). `image` is a data: URL. */
export type QrCode = { id: string; label: string; note: string; image: string };

export type BudgetData = BudgetRecords;

export const DEFAULT_CATEGORIES = [
  'Electricity', 'Water', 'Internet (Unifi)', 'Astro', 'Coway', 'Phone (Hotlink)', 'Grocery',
  'Food ordering', '家用', 'Supplements', 'Medical', 'Transport', 'Other',
];

export const STORAGE_KEY = 'house-spending-tracker.v1';
export const PREFS_KEY = 'kakibudget.preferences.v2';
export const QR_KEY = 'kakibudget.qr.v1';

export const emptyPrefs = (): Prefs => ({
  started: false, defaultBudget: null, budgets: {}, hideAmounts: false, reduceMotion: false,
});
