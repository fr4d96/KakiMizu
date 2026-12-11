import { describe, expect, it } from 'vitest';
import { defaultFilters, filterActivity, hasFilters, usedCategories, type ActivityFilters } from './activity';
import type { Entry } from './types';

const e = (id: string, date: string, amount: number, category = 'Grocery', description = '', note = ''): Entry => ({ id, date, amount, category, description, note });
const data: Entry[] = [
  e('a', '2026-11-05', 20, 'Grocery', 'Village Grocer'),
  e('b', '2026-11-20', 50, 'Food ordering', 'Nasi lemak', 'with Sam'),
  e('c', '2026-11', 100, 'Electricity', 'TNB'),
  e('d', '2026-10-30', 8, 'Transport'),
  e('f', '2025', 300, 'Medical', 'Annual check'),
  e('g', '2026-11-20', 70, 'Transport', 'Grab'),
];
const f = (o: Partial<ActivityFilters> = {}): ActivityFilters => ({ ...defaultFilters(), ...o });
const ids = (l: Entry[]) => l.map((x) => x.id).join('');

describe('filterActivity', () => {
  it('month scope keeps that month incl. month-only, drops year-only', () => {
    expect(ids(filterActivity(data, f(), '2026-11'))).toBe('gbac');
  });
  it('all time keeps everything, year-only last when newest', () => {
    expect(ids(filterActivity(data, f({ scope: 'all' }), '2026-11'))).toBe('gbacdf');
  });
  it('oldest: year-only first, month-only before its days', () => {
    expect(ids(filterActivity(data, f({ scope: 'all', sort: 'oldest' }), '2026-11'))).toBe('fdcabg');
  });
  it('largest ignores date, ties go newest', () => {
    expect(ids(filterActivity(data, f({ scope: 'all', sort: 'largest' }), '2026-11'))).toBe('fcgbad');
  });
  it('searches description, note, category label and date', () => {
    expect(ids(filterActivity(data, f({ scope: 'all', query: ' NASI ' }), 'x'))).toBe('b');
    expect(ids(filterActivity(data, f({ scope: 'all', query: 'sam' }), 'x'))).toBe('b');
    expect(ids(filterActivity(data, f({ scope: 'all', query: 'groceries' }), 'x'))).toBe('a');
    expect(ids(filterActivity(data, f({ scope: 'all', query: '2026-10' }), 'x'))).toBe('d');
  });
  it('category filter combines with search and scope', () => {
    expect(ids(filterActivity(data, f({ category: 'Transport' }), '2026-11'))).toBe('g');
    expect(ids(filterActivity(data, f({ scope: 'all', category: 'Transport', query: 'grab' }), '2026-11'))).toBe('g');
  });
  it('does not mutate the input', () => {
    const copy = [...data];
    filterActivity(data, f({ scope: 'all', sort: 'largest' }), '2026-11');
    expect(data).toEqual(copy);
  });
});

describe('helpers', () => {
  it('usedCategories sorted and unique', () => {
    expect(usedCategories(data)).toEqual(['Electricity', 'Food ordering', 'Grocery', 'Medical', 'Transport']);
  });
  it('hasFilters ignores scope and sort', () => {
    expect(hasFilters(f({ scope: 'all', sort: 'oldest' }))).toBe(false);
    expect(hasFilters(f({ query: '  ' }))).toBe(false);
    expect(hasFilters(f({ category: 'x' }))).toBe(true);
  });
});
