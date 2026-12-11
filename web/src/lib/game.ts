import { STUFFED_AT, dayKey, hitGoal, lastNDays, totalFor, type State } from './store';

/**
 * The game layer. Everything here is *derived* from the drink log — nothing is
 * stored — so removing a mistaken drink takes its XP back, backups carry the
 * progress for free, and there is no second source of truth to drift.
 */

export type Quest = { id: string; icon: string; title: string; done: boolean; progress: string };

export const QUEST_XP = 20;
export const GOAL_XP = 50;
/** Volume stops earning XP once Mizu is stuffed (125% of goal): the game never rewards over-drinking. */
const VOLUME_CAP = STUFFED_AT;

export function questsFor(state: State, day: string): Quest[] {
  const list = state.entries[day] ?? [];
  const goal = state.settings.goal;
  const total = totalFor(state, day);
  const early = list.some((e) => new Date(e.t).getHours() < 10);
  const n = list.length;
  return [
    { id: 'early', icon: '🌅', title: 'Early sip before 10 am', done: early, progress: early ? 'Done' : '0/1' },
    { id: 'steady', icon: '🔁', title: 'Drink 4 separate times', done: n >= 4, progress: `${Math.min(n, 4)}/4` },
    { id: 'goal', icon: '🏆', title: 'Fill the tank: hit your goal', done: hitGoal(state, day, total), progress: `${Math.min(100, Math.round((total / goal) * 100))}%` },
  ];
}

export function xpForDay(state: State, day: string): number {
  const goal = state.settings.goal;
  const total = totalFor(state, day);
  const volume = Math.round(Math.min(total, goal * VOLUME_CAP) / 10);
  const quests = questsFor(state, day).filter((q) => q.done).length * QUEST_XP;
  const xp = volume + quests + (hitGoal(state, day, total) ? GOAL_XP : 0);
  return Math.max(xp, state.revived?.[day]?.xp ?? 0); // a revive keeps the XP the day had already earned
}

export function totalXp(state: State): number {
  let xp = 0;
  for (const day of Object.keys(state.entries)) xp += xpForDay(state, day);
  return xp;
}

/** XP needed to go from `level` to `level + 1`. Gentle curve: 150, 200, 250, … */
export function xpToNext(level: number): number {
  return 100 + 50 * level;
}

export type LevelInfo = { level: number; into: number; need: number; rank: string };

export const RANKS: [number, string][] = [
  [1, 'Puddle'],
  [3, 'Splash'],
  [5, 'Stream'],
  [8, 'River'],
  [12, 'Lake'],
  [17, 'Sea'],
  [23, 'Ocean'],
  [30, 'Tide Legend'],
];

/** Total XP from the start needed to reach `level`. */
export function xpForLevel(level: number): number {
  let xp = 0;
  for (let l = 1; l < level; l++) xp += xpToNext(l);
  return xp;
}

export function levelFor(xp: number): LevelInfo {
  let level = 1;
  let rest = xp;
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level++;
  }
  const rank = RANKS.filter(([l]) => level >= l).pop()![1];
  return { level, into: rest, need: xpToNext(level), rank };
}

/** 0–3 stars: ★ half the goal, ★★ the goal, ★★★ the goal plus every quest. */
export function starsFor(state: State, day: string): number {
  const goal = state.settings.goal;
  const total = totalFor(state, day);
  if (hitGoal(state, day, total)) return questsFor(state, day).every((q) => q.done) ? 3 : 2;
  return total >= goal / 2 ? 1 : 0;
}

export function weekMap(state: State) {
  const today = dayKey();
  return lastNDays(7).map((d) => {
    const k = dayKey(d);
    return { key: k, date: d, today: k === today, stars: starsFor(state, k), total: totalFor(state, k) };
  });
}

/** True when reaching `level` unlocks a new rank title. */
export function isRankUp(level: number): boolean {
  return RANKS.some(([l]) => l === level);
}
