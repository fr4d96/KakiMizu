import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { cleanData, cleanPrefs, cleanQrCodes, mergeQr } from './backup';
import { PREFS_KEY, QR_KEY, STORAGE_KEY, emptyPrefs, type BudgetRecords, type Entry, type Fund, type Prefs, type QrCode } from './types';
import { round, uid } from './util';

/** Everything KakiBudget keeps on the device. Sample mode is not here: it lives in memory only. */
export type BudgetState = {
  data: BudgetRecords;
  prefs: Prefs;
  qr: QrCode[];
  /** Saved spending data could not be read: it is left untouched on disk until it is replaced (import or reset). */
  dataBlocked: boolean;
  /** A message about unreadable saved settings, or ''. */
  issue: string;
};

/** Fields a form supplies; the id is made by the helper, so the reducer stays pure. */
export type EntryInput = Omit<Entry, 'id'> & { id?: string };
export type FundInput = Omit<Fund, 'id'> & { id?: string };
export type QrInput = Omit<QrCode, 'id'> & { id?: string };

export type BudgetAction =
  | { type: 'entry/put'; entry: Entry }           // add, or edit when the id exists
  | { type: 'entry/del'; id: string }
  | { type: 'fund/put'; fund: Fund }
  | { type: 'fund/del'; id: string }
  | { type: 'prefs/set'; patch: Partial<Prefs> }
  | { type: 'replace'; data: BudgetRecords; prefs?: Prefs; qrCodes?: QrCode[] } // import: data replaced, QR codes merged
  | { type: 'reset' }                              // "Start a fresh page"
  | { type: 'qr/put'; code: QrCode }
  | { type: 'qr/del'; id: string }
  | { type: 'external'; state: Partial<Pick<BudgetState, 'data' | 'prefs' | 'qr'>> }; // another tab saved something

export const initialState = (): BudgetState => ({ data: { entries: [], funds: [] }, prefs: emptyPrefs(), qr: [], dataBlocked: false, issue: '' });

const upsert = <T extends { id: string }>(list: T[], item: T): T[] =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

/** Pure reducer. A later Sheet-sync module can watch the dispatched actions (see `useBudgetStore().act`). */
export function budgetReducer(s: BudgetState, a: BudgetAction): BudgetState {
  switch (a.type) {
    case 'entry/put': return { ...s, data: { ...s.data, entries: upsert(s.data.entries, a.entry) } };
    case 'entry/del': return { ...s, data: { ...s.data, entries: s.data.entries.filter((e) => e.id !== a.id) } };
    case 'fund/put': return { ...s, data: { ...s.data, funds: upsert(s.data.funds, a.fund) } };
    case 'fund/del': return { ...s, data: { ...s.data, funds: s.data.funds.filter((f) => f.id !== a.id) } };
    case 'prefs/set': return { ...s, prefs: cleanPrefs({ ...s.prefs, ...a.patch }) };
    case 'replace':
      return { ...s, data: a.data, prefs: a.prefs ?? s.prefs, qr: a.qrCodes?.length ? mergeQr(s.qr, a.qrCodes).next : s.qr, dataBlocked: false };
    case 'reset': return { ...s, data: { entries: [], funds: [] }, prefs: { ...s.prefs, started: true, defaultBudget: null, budgets: {} }, dataBlocked: false };
    case 'qr/put': return { ...s, qr: upsert(s.qr, a.code) };
    case 'qr/del': return { ...s, qr: s.qr.filter((q) => q.id !== a.id) };
    case 'external': return { ...s, ...a.state };
  }
}

/** Action builders: they make ids and clean values, and return the action to dispatch. */
export const actions = {
  putEntry(input: EntryInput): BudgetAction {
    return { type: 'entry/put', entry: { id: input.id || uid(), date: input.date, amount: round(input.amount), category: input.category.trim() || 'Other', description: input.description.trim(), note: input.note.trim() } };
  },
  delEntry: (id: string): BudgetAction => ({ type: 'entry/del', id }),
  putFund(input: FundInput): BudgetAction {
    return { type: 'fund/put', fund: { id: input.id || uid(), description: input.description.trim() || 'Funds', amount: round(input.amount) } };
  },
  delFund: (id: string): BudgetAction => ({ type: 'fund/del', id }),
  setPrefs: (patch: Partial<Prefs>): BudgetAction => ({ type: 'prefs/set', patch }),
  replaceAll: (data: BudgetRecords, prefs?: Prefs, qrCodes?: QrCode[]): BudgetAction => ({ type: 'replace', data, prefs, qrCodes }),
  reset: (): BudgetAction => ({ type: 'reset' }),
  putQr(input: QrInput): BudgetAction {
    return { type: 'qr/put', code: { id: input.id || uid(), label: input.label.trim().slice(0, 60), note: input.note.trim().slice(0, 120), image: input.image } };
  },
  delQr: (id: string): BudgetAction => ({ type: 'qr/del', id }),
};

type Reader = Pick<Storage, 'getItem'>;

/** Read and clean saved state. Unreadable or blocked storage never throws (as in app.js). */
export function loadBudgetState(storage: Reader | null = safeStorage()): BudgetState {
  const s = initialState();
  const read = (key: string): unknown => {
    try {
      const raw = storage?.getItem(key);
      return raw == null ? undefined : JSON.parse(raw);
    } catch {
      s.issue = 'Some saved settings could not be read. Your existing files have not been changed.';
      return undefined;
    }
  };
  const stored = read(STORAGE_KEY);
  if (stored) {
    try { s.data = cleanData(stored); } catch (err) {
      s.dataBlocked = true;
      s.issue = `Saved data needs attention: ${(err as Error).message} Import a valid backup before making changes.`;
    }
  }
  s.prefs = cleanPrefs(read(PREFS_KEY) ?? {});
  s.qr = cleanQrCodes(read(QR_KEY) ?? []);
  return s;
}

/** Shown when a save is refused because the browser cannot store it (app.js `commit`). */
export const SAVE_FAILED = 'Could not save. Browser storage may be full or blocked. Download a backup.';

/**
 * Write the records before the change is accepted. False (storage full or blocked) means the change must not be applied,
 * so the form stays open with what was typed and nothing is celebrated or queued for the Sheet.
 */
export function tryWriteRecords(data: BudgetRecords, storage: Pick<Storage, 'setItem'> | null = safeStorage()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch { return false; }
}

function safeStorage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

/** Write one key; false if storage is full or blocked. */
function save(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

/**
 * KakiBudget's store: reducer + localStorage, with KakiBudget's own keys. It never touches `mizu.v1`.
 * Only slices that changed are written, so opening the tab alone creates nothing. If storage fails the app keeps
 * running in memory and `saveError` is true. `act` dispatches and returns the action, so a sync layer can queue it.
 */
export function useBudgetStore() {
  const [state, dispatch] = useReducer(budgetReducer, undefined, () => loadBudgetState());
  const [saveError, setSaveError] = useState(false);
  const saved = useRef({ data: state.data, prefs: state.prefs, qr: state.qr });

  useEffect(() => {
    const prev = saved.current;
    let ok = true;
    if (state.data !== prev.data && !state.dataBlocked) ok = save(STORAGE_KEY, state.data) && ok;
    if (state.prefs !== prev.prefs) ok = save(PREFS_KEY, state.prefs) && ok;
    if (state.qr !== prev.qr) ok = save(QR_KEY, state.qr) && ok;
    saved.current = { data: state.data, prefs: state.prefs, qr: state.qr };
    if (!ok) setSaveError(true);
    else if (state.data !== prev.data || state.prefs !== prev.prefs || state.qr !== prev.qr) setSaveError(false);
  }, [state]);

  // Another tab saved: pick it up (same keys as app.js listens to).
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY && e.key !== PREFS_KEY && e.key !== QR_KEY) return;
      const fresh = loadBudgetState();
      const next = e.key === STORAGE_KEY ? { data: fresh.data } : e.key === PREFS_KEY ? { prefs: fresh.prefs } : { qr: fresh.qr };
      saved.current = { ...saved.current, ...next };
      dispatch({ type: 'external', state: next });
    };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);

  const act = useCallback((a: BudgetAction): BudgetAction => { dispatch(a); return a; }, []);
  return { state, dispatch, act, saveError, ...actions };
}
