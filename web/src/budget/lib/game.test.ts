import { describe, expect, it } from 'vitest';
import { CLOSE_COINS, QUEST_COINS, STAR_COINS, closedMonths, coinsEarned, monthCoins, monthRun, moodLine, pendingReport, quests, report, stars, streak, zones } from './game';
import type { Entry } from './types';

let n = 0;
const e = (date: string, amount: number, category = 'Grocery', note = ''): Entry => ({ id: `e${n++}`, date, amount, category, description: '', note });
const NOW = new Date(2026, 11, 12); // 12 Dec 2026
const LIMIT = { defaultBudget: 4000, budgets: {} };
const NONE = { defaultBudget: null, budgets: {} };

describe('streak', () => {
  it('counts months in a row with an entry, month-only dates included, year-only ignored', () => {
    const list = [e('2026-12', 1), e('2026-11-03', 1), e('2026-10', 1), e('2026-08', 1), e('2026', 5)];
    expect(streak(list, NOW)).toEqual({ months: 3, current: true });
  });
  it('an empty current month does not break the run', () => {
    expect(streak([e('2026-11', 1), e('2026-10', 1)], NOW)).toEqual({ months: 2, current: false });
  });
  it('a missed month ends it', () => {
    expect(streak([e('2026-10', 1)], NOW)).toEqual({ months: 0, current: false });
  });
  it('crosses years', () => {
    expect(streak([e('2027-01', 1), e('2026-12', 1)], new Date(2027, 0, 5)).months).toBe(2);
  });
});

describe('monthRun', () => {
  it('pace is limit × days gone ÷ days in month', () => {
    const run = monthRun([e('2026-12', 1284)], LIMIT, '2026-12', NOW)!;
    expect(run.pace).toBe(1548.39);
    expect(run.mood).toBe('calm');
    expect(run.daysLeft).toBe(19);
    expect(run.left).toBe(2716);
    expect(run.perDay).toBe(142.95);
  });
  it('close when past pace, over when past the limit', () => {
    expect(monthRun([e('2026-12', 1650)], LIMIT, '2026-12', NOW)!.mood).toBe('close');
    expect(monthRun([e('2026-12', 4180)], LIMIT, '2026-12', NOW)!.mood).toBe('over');
  });
  it('a finished month is judged against the whole limit', () => {
    const run = monthRun([e('2026-11', 3900)], LIMIT, '2026-11', NOW)!;
    expect(run).toMatchObject({ finished: true, pace: 4000, mood: 'calm', perDay: null });
  });
  it('null with no limit or for a future month', () => {
    expect(monthRun([], NONE, '2026-12', NOW)).toBeNull();
    expect(monthRun([], LIMIT, '2027-01', NOW)).toBeNull();
  });
  it('refunds count against spending', () => {
    expect(monthRun([e('2026-12', 2000), e('2026-12', -500)], LIMIT, '2026-12', NOW)!.spent).toBe(1500);
  });
});

describe('zones', () => {
  it('compares with the average of the months the category showed up in', () => {
    const list = [e('2026-09', 100, 'Water'), e('2026-11', 60, 'Water'), e('2026-12', 70, 'Water')];
    expect(zones(list, '2026-12')).toEqual([{ category: 'Water', spent: 70, average: 80, defended: true }]);
  });
  it('a new category has no zone; over its average is under attack', () => {
    const list = [e('2026-11', 50, 'Food ordering'), e('2026-12', 90, 'Food ordering'), e('2026-12', 30, 'Medical')];
    expect(zones(list, '2026-12')).toEqual([{ category: 'Food ordering', spent: 90, average: 50, defended: false }]);
  });
  it('looks back 3 months only', () => {
    expect(zones([e('2026-08', 50), e('2026-12', 10)], '2026-12')).toEqual([]);
  });
});

describe('quests', () => {
  it('log, notes and limit, by month', () => {
    const list = [e('2026-12', 10, 'Grocery', 'Tesco'), e('2026-12', 5)];
    const q = quests(list, LIMIT, '2026-12', NOW);
    expect(q.map((x) => [x.id, x.done, x.progress])).toEqual([['log', true, 'Done'], ['notes', false, '1/3'], ['limit', false, 'On track']]);
    expect(q[0].title).toBe("Log December's spending");
  });
  it('the limit quest only completes when the month is over', () => {
    expect(quests([e('2026-11', 10)], LIMIT, '2026-11', NOW)[2]).toMatchObject({ done: true, progress: 'Done' });
    expect(quests([e('2026-11', 5000)], LIMIT, '2026-11', NOW)[2]).toMatchObject({ done: false, progress: 'Missed' });
    expect(quests([e('2026-12', 5000)], LIMIT, '2026-12', NOW)[2]).toMatchObject({ done: false, progress: 'Over' });
  });
  it('asks for a limit when there is none', () => {
    expect(quests([], NONE, '2026-12', NOW)[2]).toMatchObject({ title: 'Set a monthly limit', done: false });
  });
  it('blank notes do not count', () => {
    const list = ['a', ' ', 'b', 'c'].map((note) => e('2026-12', 1, 'Grocery', note));
    expect(quests(list, LIMIT, '2026-12', NOW)[1]).toMatchObject({ done: true, progress: 'Done' });
  });
});

describe('stars', () => {
  const history = [e('2026-10', 100), e('2026-09', 100)];
  it('★ logged, ★★ under the limit, ★★★ every zone defended', () => {
    expect(stars(history, LIMIT, '2026-11')).toBe(0);
    expect(stars([...history, e('2026-11', 90)], NONE, '2026-11')).toBe(1);
    expect(stars([...history, e('2026-11', 5000)], LIMIT, '2026-11')).toBe(1);
    expect(stars([...history, e('2026-11', 150)], LIMIT, '2026-11')).toBe(2);
    expect(stars([...history, e('2026-11', 90)], LIMIT, '2026-11')).toBe(3);
  });
});

describe('coins', () => {
  it('nothing before the game started', () => {
    expect(monthCoins([e('2026-11', 10)], LIMIT, ['2026-11'], '2026-11', NOW)).toBe(0);
  });
  it('quests, closing the month, and stars once it is over', () => {
    const jan = new Date(2027, 0, 3);
    const list = [e('2026-11', 100), e('2026-12', 90, 'Grocery', 'a'), e('2026-12', 0, 'Grocery', 'b'), e('2026-12', 0, 'Grocery', 'c')];
    // While December runs: log + notes.
    expect(monthCoins(list, LIMIT, [], '2026-12', NOW)).toBe(2 * QUEST_COINS);
    // After: + under limit, + closed, + ★★★.
    expect(monthCoins(list, LIMIT, ['2026-12'], '2026-12', jan)).toBe(3 * QUEST_COINS + CLOSE_COINS + 3 * STAR_COINS);
    expect(coinsEarned(list, { ...LIMIT, gameClosed: ['2026-12'] }, jan)).toBe(3 * QUEST_COINS + CLOSE_COINS + 3 * STAR_COINS);
  });
  it('closing an empty month earns nothing; deleting entries takes coins back', () => {
    expect(coinsEarned([], { ...LIMIT, gameClosed: ['2026-12'] }, NOW)).toBe(0);
  });
});

describe('closedMonths / pendingReport / report', () => {
  it('cleans gameClosed', () => {
    expect(closedMonths({ gameClosed: ['2026-12', 'x', '2026-13', '2026-11', '2026-12', 4] })).toEqual(['2026-11', '2026-12']);
    expect(closedMonths({})).toEqual([]);
  });
  it('offers last month once, if it has entries', () => {
    const jan = new Date(2027, 0, 3);
    expect(pendingReport([e('2026-12', 1)], {}, jan)).toBe('2026-12');
    expect(pendingReport([e('2026-12', 1)], { gameSeen: '2026-12' }, jan)).toBeNull();
    expect(pendingReport([], {}, jan)).toBeNull();
    expect(pendingReport([e('2026-11', 1)], {}, NOW)).toBeNull(); // before the game started
  });
  it('report sums up a month', () => {
    const r = report([e('2026-11', 3612)], { ...LIMIT, gameClosed: ['2026-11'] }, '2026-11', NOW);
    expect(r).toMatchObject({ stars: 3, entries: 1, spent: 3612, limit: 4000, closed: true });
  });
});

describe('moodLine', () => {
  const rm = (x: number) => `RM ${x.toFixed(0)}`;
  it('never scolds', () => {
    expect(moodLine(monthRun([e('2026-12', 1284)], LIMIT, '2026-12', NOW)!, rm)).toBe('Nice! RM 264 under pace.');
    expect(moodLine(monthRun([e('2026-12', 4180)], LIMIT, '2026-12', NOW)!, rm)).toContain('still earns your first ★');
  });
});
