import { describe, expect, it } from 'vitest';
import { EXISTING_USER_KEYS, HOME_KEY, activeHome, isFirstRun, defaultHome, loadHome, parseHome, saveHome } from './home';

const fake = (initial?: string) => {
  const m = new Map<string, string>();
  if (initial !== undefined) m.set(HOME_KEY, initial);
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe('home setting', () => {
  it('defaults to the water home', () => {
    expect(defaultHome()).toEqual({ last: 'mizu' });
    expect(loadHome(fake())).toEqual({ last: 'mizu' });
    expect(loadHome(null)).toEqual({ last: 'mizu' });
  });
  it('round-trips through its own key', () => {
    const s = fake();
    saveHome({ last: 'budget' }, s);
    expect([...s.m.keys()]).toEqual(['kakicare.home.v1']);
    expect(loadHome(s)).toEqual({ last: 'budget' });
  });
  it('cleans junk', () => {
    expect(loadHome(fake('not json'))).toEqual(defaultHome());
    expect(parseHome({ last: 'x' })).toEqual(defaultHome());
    expect(parseHome(null)).toEqual(defaultHome());
    expect(parseHome({ last: 'budget', extra: 1 })).toEqual({ last: 'budget' });
  });
  it('reads old beta-era saves: the flag is ignored, `last` is kept', () => {
    expect(loadHome(fake('{"beta":false,"last":"budget"}'))).toEqual({ last: 'budget' });
    expect(loadHome(fake('{"beta":true,"last":"mizu"}'))).toEqual({ last: 'mizu' });
    expect(loadHome(fake('{"beta":true}'))).toEqual({ last: 'mizu' });
    expect(loadHome(fake('{}'))).toEqual({ last: 'mizu' });
  });
  it('opens on `last`', () => {
    expect(activeHome({ last: 'budget' })).toBe('budget');
    expect(activeHome({ last: 'mizu' })).toBe('mizu');
  });
});

describe('isFirstRun', () => {
  it('is true with empty storage', () => {
    expect(isFirstRun(fake())).toBe(true);
  });
  it.each(EXISTING_USER_KEYS)('is false once %s exists', (key) => {
    const s = fake();
    s.setItem(key, '1');
    expect(isFirstRun(s)).toBe(false);
  });
  it('covers the water, budget and home keys', () => {
    expect(EXISTING_USER_KEYS).toEqual(expect.arrayContaining([
      'kakicare.home.v1', 'mizu.v1', 'mizu.walkthroughSeen', 'house-spending-tracker.v1',
      'house-spending-tracker.v1.sync', 'house-spending-tracker.v1.queue', 'kakibudget.preferences.v2', 'kakibudget.qr.v1',
    ]));
  });
  it('is false when storage is missing or throws', () => {
    expect(isFirstRun(null)).toBe(false);
    expect(isFirstRun({ getItem: () => { throw new Error('blocked'); } })).toBe(false);
  });
  it('saving a home choice ends first run', () => {
    const s = fake();
    expect(isFirstRun(s)).toBe(true);
    saveHome({ last: 'mizu' }, s);
    expect(isFirstRun(s)).toBe(false);
  });
});

describe('loadHome without a saved home', () => {
  const mem = (o: Record<string, string>) => ({ getItem: (k: string) => o[k] ?? null });
  it('opens KakiBudget for someone with only budget data', () => {
    expect(loadHome(mem({ 'house-spending-tracker.v1': '{}' })).last).toBe('budget');
  });
  it('opens KakiMizu when there is water data too, or nothing at all', () => {
    expect(loadHome(mem({ 'house-spending-tracker.v1': '{}', 'mizu.v1': '{}' })).last).toBe('mizu');
    expect(loadHome(mem({})).last).toBe('mizu');
  });
});
