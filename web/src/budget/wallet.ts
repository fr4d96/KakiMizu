import { progressFor } from '../lib/achievements';
import { balance } from '../lib/shop';
import { parseState, readSaved } from '../lib/store';

/**
 * KakiHome has one wallet: coins from KakiMizu and KakiBudget add up and are spent in Mizu's shop
 * (`settings.shop.spent` in `mizu.v1`). Read fresh from storage; the water app is unmounted while this home shows.
 */
export function walletCoins(budgetEarned: number): number {
  try {
    const st = parseState(readSaved());
    if (!st) return budgetEarned;
    return balance(progressFor(st).earned + budgetEarned, st.settings.shop);
  } catch {
    return budgetEarned;
  }
}
