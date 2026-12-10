import { STUFFED_AT, dayKey, hitGoal, totalFor, type State } from './store';
import { levelFor, questsFor, starsFor, totalXp } from './game';

/**
 * Achievements and coins. Like XP, everything here is *derived* from the drink
 * log, so removing a drink can take a badge back and backups carry it for free.
 *
 * Healthy by design: a "goal day" only counts when you reached the goal WITHOUT
 * getting stuffed (≥125%). Drinking past that never earns a badge or keeps a streak.
 */

export type Stats = {
  drinks: number;        // drinks logged, all time
  daysDrank: number;     // days with at least one drink
  goalDays: number;      // healthy goal days
  bestGoalRun: number;   // longest run of healthy goal days in a row
  threeStarDays: number; // healthy ★★★ days (goal + every quest)
  questDays: number;     // healthy days with every quest cleared
  bestEarlyRun: number;  // longest run of days with a sip before 10 am
  bestPerfectRun: number; // longest run of healthy ★★★ days (7 = a perfect week on the map)
  level: number;
};

export type AchievementDef = {
  id: string;
  icon: string;
  title: string;
  desc: string;
  target: number;
  unit: string;   // for the progress text: "4/7 days"
  coins: number;
  value: (s: Stats) => number;
};

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-sip', icon: '💧', title: 'First Sip', desc: 'Log your very first drink', target: 1, unit: 'drink', coins: 5, value: (s) => s.drinks },
  { id: 'full-tank', icon: '🏆', title: 'Full Tank', desc: 'Hit your goal without overdoing it', target: 1, unit: 'day', coins: 10, value: (s) => s.goalDays },
  { id: 'streak-3', icon: '🔥', title: 'Warm-up Wave', desc: 'Hit your goal 3 days in a row', target: 3, unit: 'days', coins: 15, value: (s) => s.bestGoalRun },
  { id: 'streak-7', icon: '🌊', title: 'Week of Waves', desc: 'Hit your goal 7 days in a row', target: 7, unit: 'days', coins: 30, value: (s) => s.bestGoalRun },
  { id: 'streak-30', icon: '🐉', title: 'Tide Master', desc: 'Hit your goal 30 days in a row', target: 30, unit: 'days', coins: 120, value: (s) => s.bestGoalRun },
  { id: 'goal-10', icon: '🎯', title: 'Just Right', desc: 'Hit your goal on 10 days', target: 10, unit: 'days', coins: 25, value: (s) => s.goalDays },
  { id: 'stars-10', icon: '⭐', title: 'Star Collector', desc: 'Earn ten ★★★ days', target: 10, unit: 'days', coins: 40, value: (s) => s.threeStarDays },
  { id: 'quests-5', icon: '📜', title: 'Quest Hero', desc: 'Clear every daily quest on 5 days', target: 5, unit: 'days', coins: 25, value: (s) => s.questDays },
  { id: 'early-5', icon: '🌅', title: 'Early Bird', desc: 'Sip before 10 am 5 days in a row', target: 5, unit: 'days', coins: 20, value: (s) => s.bestEarlyRun },
  { id: 'perfect-week', icon: '👑', title: 'Perfect Week', desc: '7 ★★★ days in a row: a full map', target: 7, unit: 'days', coins: 80, value: (s) => s.bestPerfectRun },
  { id: 'regular-30', icon: '📅', title: 'Regular', desc: 'Drink water on 30 different days', target: 30, unit: 'days', coins: 40, value: (s) => s.daysDrank },
  { id: 'sips-100', icon: '🫗', title: 'Hundred Sips', desc: 'Log 100 drinks', target: 100, unit: 'drinks', coins: 25, value: (s) => s.drinks },
  { id: 'level-5', icon: '🥉', title: 'Stream Rider', desc: 'Reach level 5', target: 5, unit: 'LV', coins: 20, value: (s) => s.level },
  { id: 'level-10', icon: '🥈', title: 'River Runner', desc: 'Reach level 10', target: 10, unit: 'LV', coins: 40, value: (s) => s.level },
  { id: 'level-20', icon: '🥇', title: 'Ocean Soul', desc: 'Reach level 20', target: 20, unit: 'LV', coins: 100, value: (s) => s.level },
];

/** Coins per daily quest cleared, and per level gained. */
/**
 * Tuned slow on purpose: a perfect day earns ~9 coins plus a level-up every day or
 * two, so the first item is affordable around day 3 but the full collection
 * (~5,100 coins) takes well over a year of daily play.
 */
export const QUEST_COINS = 3;
export const LEVEL_COINS = 10;

const parseDay = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Every day from the first logged day to today, oldest first (gaps included, so runs break on missed days). */
function allDays(state: State): string[] {
  const keys = Object.keys(state.entries).filter((k) => (state.entries[k]?.length ?? 0) > 0).sort();
  if (!keys.length) return [];
  const today = dayKey();
  const out: string[] = [];
  const d = parseDay(keys[0]);
  for (let i = 0; i < 3660; i++) {
    const k = dayKey(d);
    if (k > today) break;
    out.push(k);
    d.setDate(d.getDate() + 1);
  }
  return out;
}

function bestRun(days: string[], ok: (day: string) => boolean): number {
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = ok(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export function statsFor(state: State, xp = totalXp(state)): Stats {
  const goal = state.settings.goal;
  const days = allDays(state);
  const healthy = (d: string) => {
    const t = totalFor(state, d);
    return hitGoal(state, d, t) && t < goal * STUFFED_AT;
  };
  const allQuests = (d: string) => questsFor(state, d).every((q) => q.done);
  const threeStar = (d: string) => healthy(d) && starsFor(state, d) === 3;
  const early = (d: string) => questsFor(state, d)[0].done;
  let drinks = 0;
  let daysDrank = 0;
  for (const list of Object.values(state.entries)) {
    drinks += list.length;
    if (list.length) daysDrank++;
  }
  return {
    drinks,
    daysDrank,
    goalDays: days.filter(healthy).length,
    bestGoalRun: bestRun(days, healthy),
    threeStarDays: days.filter(threeStar).length,
    questDays: days.filter((d) => healthy(d) && allQuests(d)).length,
    bestEarlyRun: bestRun(days, early),
    bestPerfectRun: bestRun(days, threeStar),
    level: levelFor(xp).level,
  };
}

export type Badge = AchievementDef & { have: number; unlocked: boolean; progress: string };

export function badgesFor(stats: Stats): Badge[] {
  return ACHIEVEMENTS.map((a) => {
    const v = a.value(stats);
    const have = Math.min(v, a.target);
    const unlocked = v >= a.target;
    const progress = a.unit === 'LV' ? `LV ${have}/${a.target}` : `${have}/${a.target} ${a.unit}`;
    return { ...a, have, unlocked, progress };
  });
}

/** All coins ever earned from the log: quests cleared, levels gained and achievements unlocked. */
export function coinsEarned(state: State, stats: Stats, badges: Badge[]): number {
  let quests = 0;
  for (const day of Object.keys(state.entries)) {
    // A revived day keeps the quest coins it had already earned before the revive.
    quests += Math.max(questsFor(state, day).filter((q) => q.done).length, state.revived?.[day]?.quests ?? 0);
  }
  const levels = (stats.level - 1) * LEVEL_COINS;
  const ach = badges.reduce((n, b) => n + (b.unlocked ? b.coins : 0), 0);
  return quests * QUEST_COINS + levels + ach;
}

/** Everything the game layer derives from the log, computed once per change. */
export function progressFor(state: State) {
  const xp = totalXp(state);
  const stats = statsFor(state, xp);
  const badges = badgesFor(stats);
  return { xp, level: levelFor(xp), stats, badges, earned: coinsEarned(state, stats, badges) };
}
