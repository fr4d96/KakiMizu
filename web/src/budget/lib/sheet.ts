import { normalise } from './backup';
import type { BudgetAction } from './store';
import type { BudgetRecords, Entry, Fund } from './types';

/**
 * Google Sheet sync, ported from KakiBudget's app.js (`api`, `queueOperation`, `flush`, `applyRemote`, connect and
 * disconnect). Framework-free: storage, fetch, the online check and the way records reach the app are all injected.
 *
 * The Google Sheet stays the source of truth. The Apps Script (`Code.gs`) is unchanged and understands:
 * list / put / del / putFund / delFund / replace. Every request carries the secret `key`; every answer is
 * `{ok, entries, funds}` or `{ok: false, error}`. Budgets, hide-amounts and QR codes are device-only and never sent.
 */

/** Same keys as KakiBudget, so values written by either app are understood by the other. */
export const SYNC_KEY = 'house-spending-tracker.sync';
export const QUEUE_KEY = 'house-spending-tracker.queue';
export const TIMEOUT_MS = 20000;

export type SheetConfig = { url: string; key: string };

/** One request body, minus the `key` (added when sending). */
export type SheetOp =
  | { action: 'list' }
  | { action: 'put'; entry: Entry }
  | { action: 'del'; id: string }
  | { action: 'putFund'; fund: Fund }
  | { action: 'delFund'; id: string }
  | { action: 'replace'; entries: Entry[]; funds: Fund[] };

export type SheetResponse = { ok: true; entries: unknown[]; funds?: unknown[] };

export type SyncKind = 'local' | 'idle' | 'ok' | 'busy' | 'warn';
export type SyncStatus = { text: string; kind: SyncKind; detail: string };

export type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type FetchFn = (url: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>;

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** app.js `validSyncURL`: https, script.google.com or script.googleusercontent.com, no credentials, no port. */
export function validSyncUrl(value: unknown): boolean {
  try {
    const u = new URL(String(value));
    return u.protocol === 'https:' && ['script.google.com', 'script.googleusercontent.com'].includes(u.hostname) && !u.username && !u.password && !u.port;
  } catch {
    return false;
  }
}

/** Texts shown when the connection form is submitted with a bad link or no key (app.js), or null when fine. */
export function configProblem(conf: SheetConfig): string | null {
  if (!validSyncUrl(conf.url)) return 'The link must be an HTTPS script.google.com or script.googleusercontent.com web app URL.';
  if (!conf.key) return 'Enter your Sheet secret key.';
  return null;
}

/**
 * app.js `api`: POST text/plain (so the browser sends no preflight), no cookies, 20 s timeout. Throws an Error whose
 * message is meant to be shown. Resolves with the validated response.
 */
export async function callSheet(fetchFn: FetchFn, body: SheetOp, conf: SheetConfig | null, timeoutMs = TIMEOUT_MS): Promise<SheetResponse> {
  if (!conf || !validSyncUrl(conf.url)) throw new Error('Use a valid HTTPS Google Apps Script web app link.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(conf.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...body, key: conf.key }),
      signal: controller.signal,
      credentials: 'omit',
    });
    if (!res.ok) throw new Error(`The Sheet returned HTTP ${res.status}. Check your deployment.`);
    let out: { ok?: unknown; error?: unknown; entries?: unknown } | null;
    try { out = await res.json(); } catch { throw new Error('That link did not return tracker data. Check your Apps Script deployment and access settings.'); }
    if (!out || out.ok !== true) throw new Error((out?.error as string) || 'The Sheet could not complete this request.');
    if (!Array.isArray(out.entries)) throw new Error('The Sheet response is missing its expenses list.');
    return out as SheetResponse;
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw new Error('The connection timed out. Your local changes are still here.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** Which Sheet request (if any) a store action produces. Device-only actions (limits, hide amounts, QR) give null. */
export function opFromAction(a: BudgetAction): SheetOp | null {
  switch (a.type) {
    case 'entry/put': return { action: 'put', entry: a.entry };
    case 'entry/del': return { action: 'del', id: a.id };
    case 'fund/put': return { action: 'putFund', fund: a.fund };
    case 'fund/del': return { action: 'delFund', id: a.id };
    case 'replace': return { action: 'replace', entries: a.data.entries, funds: a.data.funds }; // import a backup
    case 'reset': return { action: 'replace', entries: [], funds: [] };                          // start a fresh page
    default: return null;
  }
}

/** Saved connection, or null (app.js: both fields must be strings). */
export function readConfig(storage: Pick<Storage, 'getItem'> | null): SheetConfig | null {
  try {
    const raw = storage?.getItem(SYNC_KEY);
    const v = raw == null ? null : JSON.parse(raw);
    return v && typeof v.url === 'string' && typeof v.key === 'string' ? { url: v.url, key: v.key } : null;
  } catch { return null; }
}

/** Saved queue of changes waiting to be sent (oldest first). */
export function readQueue(storage: Pick<Storage, 'getItem'> | null): SheetOp[] {
  try {
    const raw = storage?.getItem(QUEUE_KEY);
    const v = raw == null ? [] : JSON.parse(raw);
    return Array.isArray(v) ? v.filter((op) => op && typeof op === 'object' && typeof op.action === 'string') : [];
  } catch { return []; }
}

const SAVED_HERE: SyncStatus = { text: 'Saved on this device', kind: 'local', detail: '' };
const READY: SyncStatus = { text: 'Connection ready', kind: 'idle', detail: '' };

export type Counts = { entries: number; funds: number };

/** What happens on "Connect my Sheet" once the Sheet has been read. */
export type ConnectCheck =
  | { kind: 'error'; message: string }
  /** The Sheet is empty (upload this device) or this device is empty (pull the Sheet). Nothing to ask. */
  | { kind: 'ready'; keep: 'sheet' | 'browser'; conf: SheetConfig; remote: Remote }
  /** Both have data: the user chooses which complete copy to keep. */
  | { kind: 'choice'; conf: SheetConfig; remote: Remote; sheet: Counts; device: Counts; text: string };

/** The Sheet's answer, cleaned the way app.js does (`normalise(remote, true)`). */
export type Remote = BudgetRecords & { skipped: string[] };

export type SheetSyncOptions = {
  storage: KV | null;
  fetch: FetchFn;
  /** `navigator.onLine`. */
  isOnline: () => boolean;
  /** Sample data or unreadable saved data: never queue, send or pull (app.js `isDemo`). */
  disabled: () => boolean;
  /** The records on this device right now (for counts, and for uploading on connect). */
  getRecords: () => BudgetRecords;
  /** Replace this device's expenses and funds with the Sheet's. Only called with records from the Sheet. */
  applyRecords: (records: BudgetRecords) => void;
  timeoutMs?: number;
};

export type SyncSnapshot = { connected: boolean; status: SyncStatus; waiting: number; syncing: boolean };

/** The sync engine. Subscribe with `subscribe` / `getSnapshot` (works with `useSyncExternalStore`). */
export class SheetSync {
  private conf: SheetConfig | null;
  private queue: SheetOp[];
  private syncing = false;
  private status: SyncStatus;
  private snap: SyncSnapshot;
  private listeners = new Set<() => void>();

  constructor(private o: SheetSyncOptions) {
    this.conf = readConfig(o.storage);
    this.queue = readQueue(o.storage);
    this.status = this.conf ? READY : SAVED_HERE;
    this.snap = this.makeSnap();
  }

  // ---- state for the UI ----
  subscribe = (fn: () => void): (() => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getSnapshot = (): SyncSnapshot => this.snap;
  get connection(): SheetConfig | null { return this.conf; }
  get waiting(): number { return this.queue.length; }

  private makeSnap(): SyncSnapshot {
    return { connected: !!this.conf, status: this.status, waiting: this.queue.length, syncing: this.syncing };
  }
  private emit() {
    this.snap = this.makeSnap();
    this.listeners.forEach((fn) => fn());
  }
  private setStatus(text: string, kind: SyncKind, detail = '') {
    this.status = { text, kind, detail };
    this.emit();
  }

  // ---- queue ----
  private saveQueue(): boolean {
    try {
      this.o.storage?.setItem(QUEUE_KEY, JSON.stringify(this.queue));
      return true;
    } catch {
      this.setStatus('Changes saved locally; queue needs attention', 'warn', 'The browser could not persist the sync queue. Download a backup.');
      return false;
    }
  }

  /** Queue one request (a `replace` supersedes everything waiting) and start sending. No-op when not connected. */
  queueOperation(op: SheetOp): void {
    if (!this.conf || this.o.disabled()) return;
    if (op.action === 'replace') this.queue = [];
    this.queue.push(clone(op));
    this.saveQueue();
    this.emit();
    void this.flush();
  }

  /** Queue what a store action means for the Sheet (nothing for device-only actions). */
  queueAction(a: BudgetAction): void {
    const op = opFromAction(a);
    if (op) this.queueOperation(op);
  }

  // ---- sending ----
  private applyRemote(remote: Remote) {
    const { skipped } = remote;
    this.o.applyRecords({ entries: remote.entries, funds: remote.funds });
    this.setStatus(
      skipped.length ? `Synced · ${plural(skipped.length, 'row')} skipped` : 'Synced with Sheets',
      skipped.length ? 'warn' : 'ok',
      skipped.join('; '),
    );
  }

  private waitingText() {
    return this.queue.length ? `${plural(this.queue.length, 'change')} waiting` : '';
  }

  /**
   * Send what is waiting, oldest first, one request at a time; each success leaves the queue. When nothing is left,
   * the Sheet's latest answer (or a `list` if nothing was waiting) replaces this device's expenses and funds.
   * A failure keeps the queue and tries again next time (start, `online`, page visible, or the next change).
   */
  async flush(): Promise<void> {
    const conf = this.conf;
    if (!conf || this.syncing || this.o.disabled()) return;
    if (!this.o.isOnline()) {
      this.setStatus(this.queue.length ? this.waitingText() : 'Offline · saved locally', 'warn');
      return;
    }
    this.syncing = true;
    this.setStatus('Syncing with Sheets', 'busy');
    try {
      for (;;) {
        let out: SheetResponse | null = null;
        while (this.queue.length) {
          const op = this.queue[0];
          out = await callSheet(this.o.fetch, op, conf, this.o.timeoutMs);
          if (this.conf !== conf) return;
          if (this.queue[0] === op) { this.queue.shift(); this.saveQueue(); this.emit(); }
        }
        if (!out) out = await callSheet(this.o.fetch, { action: 'list' }, conf, this.o.timeoutMs);
        if (this.conf !== conf) return;
        if (this.queue.length) continue;
        this.applyRemote(normalise(out, true));
        break;
      }
    } catch (err) {
      if (this.conf === conf) this.setStatus(this.queue.length ? this.waitingText() : 'Sheet not reachable', 'warn', (err as Error).message);
    } finally {
      this.syncing = false;
      this.emit();
      if (this.conf && this.conf !== conf && !this.o.disabled()) queueMicrotask(() => { void this.flush(); });
    }
  }

  /** The browser went offline (app.js `offline` listener). */
  wentOffline(): void {
    if (this.conf) this.setStatus(this.queue.length ? this.waitingText() : 'Offline · saved locally', 'warn');
  }

  /** Another tab changed the saved connection or queue (app.js `storage` listener). */
  reloadFromStorage(only?: 'queue'): void {
    this.queue = readQueue(this.o.storage);
    if (only !== 'queue') {
      this.conf = readConfig(this.o.storage);
      this.status = this.conf ? READY : SAVED_HERE;
    }
    this.emit();
  }

  // ---- connect / disconnect ----
  /** Read the Sheet and decide: upload this device, pull the Sheet, or ask. Changes nothing yet. */
  async inspect(input: SheetConfig): Promise<ConnectCheck> {
    const conf = { url: input.url.trim(), key: input.key.trim() };
    const problem = configProblem(conf);
    if (problem) return { kind: 'error', message: problem };
    try {
      const remote: Remote = normalise(await callSheet(this.o.fetch, { action: 'list' }, conf, this.o.timeoutMs), true);
      const local = this.o.getRecords();
      const sheet = { entries: remote.entries.length, funds: remote.funds.length };
      const device = { entries: local.entries.length, funds: local.funds.length };
      const remoteCount = sheet.entries + sheet.funds;
      const localCount = device.entries + device.funds;
      if (remoteCount && localCount) {
        return {
          kind: 'choice', conf, remote, sheet, device,
          text: `Your Sheet has ${sheet.entries} expenses and ${sheet.funds} funds; this browser has ${device.entries} expenses and ${device.funds} funds. Choose one complete copy for both. The other copy will be replaced. Download a backup first if needed.`,
        };
      }
      return { kind: 'ready', keep: remoteCount ? 'sheet' : 'browser', conf, remote };
    } catch (err) {
      return { kind: 'error', message: 'Could not connect: ' + (err as Error).message };
    }
  }

  /**
   * Save the connection and make both sides the same: keep 'sheet' (this device takes the Sheet's copy) or
   * keep 'browser' (the Sheet gets a full `replace` from this device). Returns an error text, or null on success.
   * The connection is written first, so a blocked storage changes nothing.
   */
  finishConnect(conf: SheetConfig, keep: 'sheet' | 'browser', remote?: Remote): string | null {
    try {
      this.o.storage?.setItem(SYNC_KEY, JSON.stringify({ url: conf.url, key: conf.key }));
    } catch (err) {
      return 'Could not save this connection: ' + (err as Error).message;
    }
    try {
      this.conf = { url: conf.url, key: conf.key };
      this.queue = [];
      this.saveQueue();
      if (keep === 'sheet' && remote) {
        this.applyRemote(remote);
      } else {
        this.setStatus('Connection ready', 'idle');
        const { entries, funds } = this.o.getRecords();
        this.queueOperation({ action: 'replace', entries, funds });
      }
      return null;
    } catch (err) {
      return 'Could not save this connection: ' + (err as Error).message;
    }
  }

  /** Stop syncing. Records stay; unsent changes are dropped from the queue. Returns an error text, or null. */
  disconnect(): string | null {
    try {
      this.o.storage?.removeItem(SYNC_KEY);
      this.o.storage?.removeItem(QUEUE_KEY);
    } catch {
      return 'Could not update browser storage.';
    }
    this.conf = null;
    this.queue = [];
    this.setStatus('Saved on this device', 'local');
    return null;
  }
}

/** The one line shown in the chip and in More (app.js `storage-label` / `settingsSyncLabel`). */
export function statusLabel(snap: SyncSnapshot, sample: boolean): string {
  if (sample) return 'Sample playground';
  return snap.connected ? snap.status.text : 'Saved on this device';
}

/** Status text with its detail, as shown at the top of the connection sheet (app.js `syncStatus`). */
export function statusLong(snap: SyncSnapshot): string {
  return snap.connected
    ? snap.status.text + (snap.status.detail ? ' · ' + snap.status.detail : '')
    : 'Your data is saved on this device. Connect your existing KakiBudget Apps Script to sync expenses and funds.';
}

/** The More-page row sub-text (app.js `settingsSyncLabel`). */
export function moreLabel(snap: SyncSnapshot, sample: boolean): string {
  if (sample) return 'Switch to your tracker before connecting.';
  return snap.connected ? snap.status.text : 'Optional. Keep your devices in step.';
}
