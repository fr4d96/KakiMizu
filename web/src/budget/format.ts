/** Money and category display, taken from KakiBudget's app.js. */

const fmt = new Intl.NumberFormat('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const money = (value: number): string => fmt.format(value);
/** "RM 1,284.50" */
export const rm = (value: number): string => 'RM ' + fmt.format(value);

/** "1,284" and ".50" for the big number. */
export function splitMoney(value: number): { whole: string; cents: string } {
  const [whole, cents] = fmt.format(value).split('.');
  return { whole, cents: '.' + cents };
}

export const displayCategory = (name: string): string =>
  name === 'Grocery' ? 'Groceries' : name === 'Food ordering' ? 'Food & dining' : name === '家用' ? 'Household · 家用' : name;

export type CategoryStyle = { icon: string; color: string; bg: string; bar: string };

const PALETTE: CategoryStyle[] = [
  { icon: '🛒', color: '#77966b', bg: '#edf2e2', bar: '#75966b' },
  { icon: '🏠', color: '#ab9168', bg: '#f4ecdf', bar: '#ccb994' },
  { icon: '🍜', color: '#c58d63', bg: '#fbefe2', bar: '#e3bd98' },
  { icon: '⚡', color: '#ab9d59', bg: '#f4f0db', bar: '#c8c48c' },
  { icon: '🚗', color: '#76968e', bg: '#eaf1ed', bar: '#9dbbb0' },
  { icon: '📶', color: '#8b8eae', bg: '#eeedf5', bar: '#b5b5ce' },
  { icon: '🩺', color: '#ad8390', bg: '#f5eaef', bar: '#ceabb4' },
  { icon: '💧', color: '#7a9cab', bg: '#eaf2f4', bar: '#a5c4d0' },
  { icon: '🌿', color: '#8e9b6b', bg: '#f0f3e4', bar: '#b1bd8e' },
  { icon: '📱', color: '#8c97a4', bg: '#edf1f5', bar: '#bac5d0' },
  { icon: '📺', color: '#a18caa', bg: '#f1ecf4', bar: '#c4b2cc' },
  { icon: '🧩', color: '#9a9c8a', bg: '#f1f2eb', bar: '#c5c9b9' },
];

/** Same keyword rules as app.js `categoryStyle`. */
export function categoryStyle(name: string): CategoryStyle {
  const key = name.toLowerCase();
  if (/grocer|pasar|market/.test(key)) return PALETTE[0];
  if (/house|rent|home|家用/.test(key)) return PALETTE[1];
  if (/food|dining|coffee|restaurant/.test(key)) return PALETTE[2];
  if (/electric/.test(key)) return PALETTE[3];
  if (/transport|petrol|car|fuel/.test(key)) return PALETTE[4];
  if (/internet|unifi|wifi/.test(key)) return PALETTE[5];
  if (/medical|health|clinic/.test(key)) return PALETTE[6];
  if (/water|coway/.test(key)) return PALETTE[7];
  if (/supplement/.test(key)) return PALETTE[8];
  if (/phone|hotlink/.test(key)) return PALETTE[9];
  if (/astro|subscription|tv/.test(key)) return PALETTE[10];
  return PALETTE[11];
}

/** A steady colour for a payment QR tile, chosen from its id (app.js `tone`; the last grey is never used). */
export function qrTone(id: string): CategoryStyle {
  return PALETTE[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % (PALETTE.length - 1)];
}
