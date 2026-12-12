import { daysInMonth, MONTHS_LONG, monthKeyOf, monthOf, shiftMonth } from './dates';
import { budgetFor, categoryTotals, monthEntries, monthTotal } from './totals';
import type { Entry, Prefs } from './types';
import { round } from './util';

/**
 * KakiBudget's game layer, by the month. Spending is logged by month (`YYYY-MM`), often in one sitting, so nothing
 * here looks at a day of the month in the data. Like KakiMizu's `game.ts`, everything is derived from the records:
 * deleting an entry takes its reward back, and there is no second source of truth. The one stored thing is which
 * months you marked "logged everything" (`prefs.gameClosed`), kept on this device and in backups, never in the Sheet.
 *
 * The rule throughout: the game rewards honest logging. Going over the limit costs a star, never the streak.
 */

export const QUEST_COINS = 5;
export const CLOSE_COINS = 10;
export const STAR_COINS = 5;
export const NOTES_TARGET = 3;
/** Months before this earn nothing, so turning the game on doesn't pour years of back-pay into the shop. */
export const GAME_START = '2026-12';

type LimitPrefs = Pick<Prefs, 'budgets' | 'defaultBudget'>;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** `prefs.gameClosed`, cleaned: valid YYYY-MM strings only, sorted, no repeats. */
export function closedMonths(prefs: Record<string, unknown>): string[] {
  const raw = prefs.gameClosed;
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((m): m is string => typeof m === 'string' && MONTH_RE.test(m)))].sort();
}

/** The month a report was last opened for (`prefs.gameSeen`), or ''. */
export const seenReport = (prefs: Record<string, unknown>): string =>
  typeof prefs.gameSeen === 'string' && MONTH_RE.test(prefs.gameSeen) ? prefs.gameSeen : '';

/** Months with at least one entry. Year-only entries belong to no month. */
export function loggedMonths(entries: Entry[]): Set<string> {
  const out = new Set<string>();
  for (const e of entries) {
    const m = monthOf(e);
    if (m) out.add(m);
  }
  return out;
}

export type Streak = { months: number; /** This month already has an entry. */ current: boolean };

/**
 * Months in a row with at least one entry, ending this month. This month doesn't break it while it's still empty:
 * the run then ends last month, and logging anything this month makes it one longer.
 */
export function streak(entries: Entry[], now: Date = new Date()): Streak {
  const logged = loggedMonths(entries);
  let m = monthKeyOf(now);
  const current = logged.has(m);
  if (!current) m = shiftMonth(m, -1);
  let months = 0;
  while (logged.has(m) && months < 12000) {
    months++;
    m = shiftMonth(m, -1);
  }
  return { months, current };
}

export type Mood = 'calm' | 'close' | 'over';

export type Run = {
  limit: number;
  spent: number;
  /** Where spending "should" be by today: limit × days gone ÷ days in the month. The full limit once the month is over. */
  pace: number;
  day: number;
  days: number;
  daysLeft: number;
  /** Money left (negative = over). */
  left: number;
  /** Left ÷ days left, or null when nothing is left or the month is over. */
  perDay: number | null;
  mood: Mood;
  finished: boolean;
};

/** The month as a run against its limit. Null when the month has no limit, or hasn't started yet. */
export function monthRun(entries: Entry[], prefs: LimitPrefs, month: string, now: Date = new Date()): Run | null {
  const limit = budgetFor(prefs, month);
  const current = monthKeyOf(now);
  if (!limit || limit <= 0 || month > current) return null;
  const finished = month < current;
  const days = daysInMonth(month);
  const day = finished ? days : now.getDate();
  const daysLeft = days - day;
  const spent = monthTotal(entries, month);
  const pace = round((limit * day) / days);
  const left = round(limit - spent);
  const mood: Mood = spent > limit ? 'over' : spent > pace ? 'close' : 'calm';
  const perDay = !finished && left > 0 ? round(left / Math.max(1, daysLeft)) : null;
  return { limit, spent, pace, day, days, daysLeft, left, perDay, mood, finished };
}

export type Zone = { category: string; spent: number; average: number; defended: boolean };

/**
 * Each category spent on this month against its own average over the last 3 months, counting only the months it
 * showed up in (a bill that comes every other month isn't averaged down by its empty months). A category with no
 * history in those 3 months has no zone yet.
 */
export function zones(entries: Entry[], month: string): Zone[] {
  const prior = [1, 2, 3].map((n) => new Map(categoryTotals(monthEntries(entries, shiftMonth(month, -n))).map((g) => [g.key, g.total])));
  return categoryTotals(monthEntries(entries, month))
    .filter((g) => g.total > 0)
    .flatMap((g) => {
      const seen = prior.map((p) => p.get(g.key)).filter((t): t is number => t !== undefined && t > 0);
      if (!seen.length) return [];
      const average = round(seen.reduce((a, b) => a + b, 0) / seen.length);
      return [{ category: g.key, spent: g.total, average, defended: g.total <= average }];
    });
}

export type QuestId = 'log' | 'notes' | 'limit';
export type Quest = { id: QuestId; icon: string; title: string; done: boolean; progress: string };

const longMonth = (month: string): string => MONTHS_LONG[Number(month.slice(5, 7)) - 1] ?? month;

/**
 * Three quests a month. "Under your limit" only counts once the month is over: until then it says On track or Over.
 * With no limit set, that quest asks you to set one (and stays open).
 */
export function quests(entries: Entry[], prefs: LimitPrefs, month: string, now: Date = new Date()): Quest[] {
  const list = monthEntries(entries, month);
  const name = longMonth(month);
  const finished = month < monthKeyOf(now);
  const notes = list.filter((e) => e.note.trim()).length;
  const limit = budgetFor(prefs, month);
  const spent = monthTotal(entries, month);
  const under = !!limit && spent <= limit;
  const limitQuest: Quest = !limit
    ? { id: 'limit', icon: '💰', title: 'Set a monthly limit', done: false, progress: 'Not set' }
    : {
        id: 'limit', icon: '💰', title: `Finish ${name} under your limit`, done: finished && under,
        progress: finished ? (under ? 'Done' : 'Missed') : under ? 'On track' : 'Over',
      };
  return [
    { id: 'log', icon: '✍️', title: `Log ${name}'s spending`, done: list.length > 0, progress: list.length > 0 ? 'Done' : 'Not yet' },
    { id: 'notes', icon: '📝', title: `Add notes to ${NOTES_TARGET} expenses`, done: notes >= NOTES_TARGET, progress: notes >= NOTES_TARGET ? 'Done' : `${notes}/${NOTES_TARGET}` },
    limitQuest,
  ];
}

/**
 * 0–3 stars for a month: ★ logged anything, ★★ also finished under its limit, ★★★ also every category zone defended.
 * A month with no limit can't go past ★. Only finished months are scored; the current one is still in play.
 */
export function stars(entries: Entry[], prefs: LimitPrefs, month: string): number {
  const list = monthEntries(entries, month);
  if (!list.length) return 0;
  const limit = budgetFor(prefs, month);
  if (!limit || monthTotal(entries, month) > limit) return 1;
  return zones(entries, month).every((z) => z.defended) ? 3 : 2;
}

/** Coins one month has earned: quests cleared, closing it, and its stars once it's over. Nothing before GAME_START. */
export function monthCoins(entries: Entry[], prefs: LimitPrefs, closed: string[], month: string, now: Date = new Date()): number {
  if (month < GAME_START || month > monthKeyOf(now)) return 0;
  const done = quests(entries, prefs, month, now).filter((q) => q.done).length;
  const logged = done > 0 && monthEntries(entries, month).length > 0;
  const finished = month < monthKeyOf(now);
  return done * QUEST_COINS + (logged && closed.includes(month) ? CLOSE_COINS : 0) + (finished ? stars(entries, prefs, month) * STAR_COINS : 0);
}

/** Every coin KakiBudget has earned, for KakiHome's one wallet (spent in Mizu's shop). */
export function coinsEarned(entries: Entry[], prefs: LimitPrefs & Record<string, unknown>, now: Date = new Date()): number {
  const closed = closedMonths(prefs);
  const months = new Set([...loggedMonths(entries), ...closed]);
  let total = 0;
  for (const m of months) total += monthCoins(entries, prefs, closed, m, now);
  return total;
}

/** Last month, when it has entries and its report hasn't been opened yet. */
export function pendingReport(entries: Entry[], prefs: Record<string, unknown>, now: Date = new Date()): string | null {
  const last = shiftMonth(monthKeyOf(now), -1);
  if (last < GAME_START || seenReport(prefs) >= last) return null;
  return monthEntries(entries, last).length ? last : null;
}

export type Report = {
  month: string;
  stars: number;
  entries: number;
  spent: number;
  limit: number | null;
  zones: Zone[];
  quests: Quest[];
  closed: boolean;
  coins: number;
};

export function report(entries: Entry[], prefs: LimitPrefs & Record<string, unknown>, month: string, now: Date = new Date()): Report {
  const closed = closedMonths(prefs);
  return {
    month,
    stars: stars(entries, prefs, month),
    entries: monthEntries(entries, month).length,
    spent: monthTotal(entries, month),
    limit: budgetFor(prefs, month),
    zones: zones(entries, month),
    quests: quests(entries, prefs, month, now),
    closed: closed.includes(month),
    coins: monthCoins(entries, prefs, closed, month, now),
  };
}

/** What the jar says. Never scolds: over the limit still points at the star that logging earns. */
export function moodLine(run: Run, money: (n: number) => string): string {
  if (run.finished) return run.mood === 'over' ? `Finished ${money(-run.left)} over. Logging it all still earned a ★.` : `Finished with ${money(run.left)} to spare. Nice run!`;
  if (run.mood === 'over') return `Over by ${money(-run.left)}. Keep logging anyway: that still earns your first ★.`;
  if (run.mood === 'close') return `${money(run.spent - run.pace)} over pace. A few quiet days and we're back.`;
  return `Nice! ${money(run.pace - run.spent)} under pace.`;
}
