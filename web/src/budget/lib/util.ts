/** Round to 2 decimals, as KakiBudget does for every stored amount. */
export const round = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/** A fresh id (crypto.randomUUID where available). */
export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

/** Largest amount KakiBudget accepts (either sign). */
export const MAX_AMOUNT = 999999999.99;
