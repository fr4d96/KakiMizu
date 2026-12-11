import { describe, expect, it } from 'vitest';
import { amountText, categoryDetail, detailGroup, fundError, limitError, limitPatch, removeLimitPatch } from './plan';
import { budgetFor } from './totals';
import type { Entry } from './types';

const e = (id: string, date: string, amount: number, category = 'Grocery'): Entry => ({ id, date, amount, category, description: '', note: '' });

describe('amountText', () => {
  it('always has two decimals and no sign', () => {
    expect(amountText(46.8)).toBe('46.80');
    expect(amountText(-12)).toBe('12.00');
    expect(amountText(0.5)).toBe('0.50');
  });
});

describe('limitError / fundError', () => {
  it('limits must be above zero and not too large', () => {
    expect(limitError('')).not.toBeNull();
    expect(limitError('0')).not.toBeNull();
    expect(limitError('-5')).not.toBeNull();
    expect(limitError('1000000000')).not.toBeNull();
    expect(limitError('abc')).not.toBeNull();
    expect(limitError('0.01')).toBeNull();
    expect(limitError('5000')).toBeNull();
  });
  it('funds need a description and a non-negative amount', () => {
    expect(fundError('', 'Gift')).not.toBeNull();
    expect(fundError('10', '  ')).not.toBeNull();
    expect(fundError('-1', 'Gift')).not.toBeNull();
    expect(fundError('0', 'Gift')).toBeNull();
    expect(fundError('250.5', 'Gift')).toBeNull();
  });
});

describe('limit patches', () => {
  const base = { budgets: { '2026-10': 3000 } as Record<string, number | null>, defaultBudget: 4000 as number | null };
  it('sets this month only by default', () => {
    const p = limitPatch(base, '2026-11', 5000.004, false);
    expect(p.budgets).toEqual({ '2026-10': 3000, '2026-11': 5000 });
    expect(p.defaultBudget).toBe(4000);
    expect(base.budgets['2026-11']).toBeUndefined();
  });
  it('can also set the default', () => {
    expect(limitPatch(base, '2026-11', 6000, true).defaultBudget).toBe(6000);
  });
  it('remove writes null for the month, so a default no longer applies there', () => {
    const p = removeLimitPatch(base, '2026-11');
    expect(p.budgets['2026-11']).toBeNull();
    expect(budgetFor(p, '2026-11')).toBeNull();
    expect(budgetFor(p, '2026-12')).toBe(4000);
    expect(budgetFor(p, '2026-10')).toBe(3000);
  });
});

describe('categoryDetail', () => {
  const entries = [
    e('1', '2026-11-05', 100), e('2', '2026-11-09', 50), e('3', '2026-11-10', -20), e('4', '2026-10-02', 200),
    e('5', '2025', 90), e('6', '2026-11-06', 150, 'Transport'),
  ];
  it('month scope: that month, newest first, with share of positive spending', () => {
    const d = categoryDetail(entries, 'Grocery', 'month', '2026-11');
    expect(d.list.map((x) => x.id)).toEqual(['3', '2', '1']);
    expect(d.total).toBe(130);
    expect(d.spent).toBe(2);
    expect(d.refunds).toBe(1);
    expect(d.share).toBe(Math.round((130 / 300) * 100));
    expect(d.average).toBe(75);
  });
  it('all scope includes every month and year-only records', () => {
    const d = categoryDetail(entries, 'Grocery', 'all', '2026-11');
    expect(d.list).toHaveLength(5);
    expect(d.total).toBe(420);
  });
  it('a net refund has no share', () => {
    const d = categoryDetail([e('a', '2026-11-01', -10), e('b', '2026-11-02', 30, 'Other')], 'Grocery', 'month', '2026-11');
    expect(d.share).toBeNull();
  });
  it('groups by month, else by year', () => {
    expect(detailGroup(e('x', '2026-11-05', 1))).toBe('2026-11');
    expect(detailGroup(e('x', '2025', 1))).toBe('2025');
  });
});
