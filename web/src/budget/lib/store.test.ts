import { describe, expect, it } from 'vitest';
import { actions, budgetReducer, initialState, loadBudgetState, tryWriteRecords } from './store';
import { PREFS_KEY, QR_KEY, STORAGE_KEY } from './types';

const img = 'data:image/png;base64,iVBORw0KGgo=';
const s0 = initialState();
const run = (...as: Parameters<typeof budgetReducer>[1][]) => as.reduce(budgetReducer, s0);

describe('reducer', () => {
  it('adds, edits and deletes entries', () => {
    const add = actions.putEntry({ date: '2026-12-01', amount: 10.005, category: ' ', description: ' x ', note: '' });
    expect(add.type === 'entry/put' && add.entry).toMatchObject({ amount: 10.01, category: 'Other', description: 'x' });
    const id = add.type === 'entry/put' ? add.entry.id : '';
    let s = run(add);
    expect(s.data.entries).toHaveLength(1);
    s = budgetReducer(s, actions.putEntry({ id, date: '2026-12-02', amount: 20, category: 'Food', description: '', note: '' }));
    expect(s.data.entries).toHaveLength(1);
    expect(s.data.entries[0]).toMatchObject({ date: '2026-12-02', amount: 20 });
    s = budgetReducer(s, actions.delEntry(id));
    expect(s.data.entries).toEqual([]);
  });
  it('funds', () => {
    const put = actions.putFund({ description: '', amount: 5 });
    let s = run(put);
    expect(s.data.funds[0]).toMatchObject({ description: 'Funds', amount: 5 });
    s = budgetReducer(s, actions.delFund(s.data.funds[0].id));
    expect(s.data.funds).toEqual([]);
  });
  it('prefs patch is cleaned', () => {
    const s = run(actions.setPrefs({ defaultBudget: 1500, budgets: { '2026-12': null }, hideAmounts: true }));
    expect(s.prefs).toMatchObject({ defaultBudget: 1500, hideAmounts: true, budgets: { '2026-12': null } });
    expect(budgetReducer(s, actions.setPrefs({ defaultBudget: -1 })).prefs.defaultBudget).toBeNull();
  });
  it('replace swaps data, merges QR codes, unblocks', () => {
    const base = { ...run(actions.putQr({ label: 'Old', note: '', image: img })), dataBlocked: true };
    const s = budgetReducer(base, actions.replaceAll({ entries: [], funds: [{ id: 'f', description: 'g', amount: 1 }] }, undefined, [{ id: 'n', label: 'N', note: '', image: img }]));
    expect(s.data.funds).toHaveLength(1);
    expect(s.qr).toHaveLength(2);
    expect(s.dataBlocked).toBe(false);
  });
  it('reset clears data and limits but keeps QR codes and device prefs', () => {
    let s = run(actions.putEntry({ date: '2026', amount: 1, category: 'a', description: '', note: '' }), actions.putQr({ label: 'Q', note: '', image: img }), actions.setPrefs({ defaultBudget: 5, hideAmounts: true }));
    s = budgetReducer(s, actions.reset());
    expect(s.data).toEqual({ entries: [], funds: [] });
    expect(s.qr).toHaveLength(1);
    expect(s.prefs).toMatchObject({ started: true, defaultBudget: null, budgets: {}, hideAmounts: true });
  });
  it('QR add, edit, delete', () => {
    const put = actions.putQr({ label: 'Shop', note: '', image: img });
    const id = put.type === 'qr/put' ? put.code.id : '';
    let s = run(put);
    s = budgetReducer(s, actions.putQr({ id, label: 'Shop 2', note: 'n', image: img }));
    expect(s.qr).toEqual([{ id, label: 'Shop 2', note: 'n', image: img }]);
    expect(budgetReducer(s, actions.delQr(id)).qr).toEqual([]);
  });
  it('does not mutate the previous state', () => {
    const before = JSON.stringify(s0);
    run(actions.putEntry({ date: '2026', amount: 1, category: 'a', description: '', note: '' }));
    expect(JSON.stringify(s0)).toBe(before);
  });
});

describe('loadBudgetState', () => {
  const fake = (m: Record<string, string>) => ({ getItem: (k: string) => m[k] ?? null });
  it('is empty with no storage at all', () => {
    expect(loadBudgetState(null)).toEqual(initialState());
    expect(loadBudgetState(fake({}))).toEqual(initialState());
  });
  it('reads KakiBudget keys only', () => {
    const asked: string[] = [];
    const s = loadBudgetState({ getItem: (k) => { asked.push(k); return null; } });
    expect(s.issue).toBe('');
    expect(asked.sort()).toEqual([PREFS_KEY, QR_KEY, STORAGE_KEY].sort());
    expect(asked).not.toContain('mizu.v1');
  });
  it('loads saved records, prefs and QR codes', () => {
    const s = loadBudgetState(fake({
      [STORAGE_KEY]: JSON.stringify({ entries: [{ id: 'a', date: '2026-01-01', amount: 2 }], funds: [] }),
      [PREFS_KEY]: JSON.stringify({ defaultBudget: 300, started: true }),
      [QR_KEY]: JSON.stringify([{ id: 'q', label: 'Q', image: img }]),
    }));
    expect(s.data.entries).toHaveLength(1);
    expect(s.prefs.defaultBudget).toBe(300);
    expect(s.qr).toHaveLength(1);
  });
  it('flags unreadable JSON without throwing', () => {
    const s = loadBudgetState(fake({ [PREFS_KEY]: '{oops' }));
    expect(s.issue).toMatch(/could not be read/);
    expect(s.prefs.defaultBudget).toBeNull();
  });
  it('blocks writes over invalid saved data', () => {
    const s = loadBudgetState(fake({ [STORAGE_KEY]: JSON.stringify({ entries: [{ date: 'bad', amount: 1 }] }) }));
    expect(s.dataBlocked).toBe(true);
    expect(s.issue).toMatch(/needs attention/);
  });
  it('a throwing storage is survived', () => {
    const s = loadBudgetState({ getItem: () => { throw new Error('blocked'); } });
    expect(s.data.entries).toEqual([]);
    expect(s.issue).toBeTruthy();
  });
});

describe('tryWriteRecords (a refused save changes nothing)', () => {
  const data = { entries: [], funds: [] };
  it('writes under the KakiBudget key', () => {
    const calls: [string, string][] = [];
    expect(tryWriteRecords(data, { setItem: (k, v) => { calls.push([k, v]); } })).toBe(true);
    expect(calls).toEqual([[STORAGE_KEY, JSON.stringify(data)]]);
  });
  it('is false when storage is full, blocked or missing', () => {
    expect(tryWriteRecords(data, { setItem: () => { throw new Error('QuotaExceededError'); } })).toBe(false);
    expect(tryWriteRecords(data, null)).toBe(false);
  });
});
