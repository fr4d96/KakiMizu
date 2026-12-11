import { useSyncExternalStore } from 'react';

/** Which home the app opens on. Its own small key: not part of `mizu.v1` and not part of the budget keys. */
export const HOME_KEY = 'kakicare.home.v1';

export type HomeName = 'mizu' | 'budget';
export type HomeSetting = { last: HomeName };

export const defaultHome = (): HomeSetting => ({ last: 'mizu' });

/** Clean whatever was saved; anything odd falls back to the defaults. Old saves had a `beta` flag: it is ignored. */
export function parseHome(raw: unknown): HomeSetting {
  const base = defaultHome();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  return { last: r.last === 'budget' ? 'budget' : base.last };
}

type Reader = Pick<Storage, 'getItem'>;
type Writer = Pick<Storage, 'setItem'>;

const safeStorage = (): Storage | null => {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
};

const BUDGET_KEYS = ['house-spending-tracker.v1', 'house-spending-tracker.v1.sync', 'house-spending-tracker.v1.queue', 'kakibudget.preferences.v2', 'kakibudget.qr.v1'];

export function loadHome(storage: Reader | null = safeStorage()): HomeSetting {
  try {
    const raw = storage?.getItem(HOME_KEY);
    if (raw) return parseHome(JSON.parse(raw));
    // No home saved yet: someone who only has KakiBudget data (no water data) opens on KakiBudget.
    const hasBudget = BUDGET_KEYS.some((k) => storage?.getItem(k) != null);
    return hasBudget && storage?.getItem('mizu.v1') == null ? { last: 'budget' } : defaultHome();
  } catch {
    return defaultHome();
  }
}

export function saveHome(home: HomeSetting, storage: Writer | null = safeStorage()): void {
  try { storage?.setItem(HOME_KEY, JSON.stringify(home)); } catch { /* storage full or blocked: keep it in memory */ }
}

/** Every key an existing user could already have. Any one of them means this is not a first run. */
export const EXISTING_USER_KEYS = [
  HOME_KEY,
  'mizu.v1',
  'mizu.walkthroughSeen',
  'house-spending-tracker.v1',
  'house-spending-tracker.v1.sync',
  'house-spending-tracker.v1.queue',
  'kakibudget.preferences.v2',
  'kakibudget.qr.v1',
];

/** True only for someone who has never used either home. Choosing a home writes HOME_KEY, which ends it. Unreadable storage counts as not first run. */
export function isFirstRun(storage: Reader | null = safeStorage()): boolean {
  if (!storage) return false;
  try {
    return EXISTING_USER_KEYS.every((k) => storage.getItem(k) === null);
  } catch {
    return false;
  }
}

/** The home to show: the one you were on last. */
export const activeHome = (h: HomeSetting): HomeName => h.last;

let current: HomeSetting | null = null;
const listeners = new Set<() => void>();

const get = (): HomeSetting => (current ??= loadHome());

function set(patch: Partial<HomeSetting>) {
  const next = { ...get(), ...patch };
  const changed = next.last !== get().last;
  current = next;
  saveHome(next); // always written, so picking the default home in the first-run chooser still marks it done
  if (!changed) return;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== HOME_KEY) return;
    current = loadHome();
    l();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', onStorage);
  };
}

export const setLast = (last: HomeName) => set({ last });

/** The saved home setting, shared by the shell. */
export function useHome(): HomeSetting {
  return useSyncExternalStore(subscribe, get, get);
}
