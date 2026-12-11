import { dayKey, parseState, readSaved, replaceState, totalFor, type Settings, type State } from './store';
import { syncProgress } from './reminders';

const APP = 'kakimizu';
const VERSION = 1;

export type Backup = { app: typeof APP; version: number; exportedAt: string; data: unknown };

/** Save a backup file. Uses the share sheet where it can (iPhone home-screen app), else a download. */
export async function exportBackup(): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const backup: Backup = { app: APP, version: VERSION, exportedAt: new Date().toISOString(), data: readSaved() };
  const name = `kakimizu-backup-${dayKey()}.json`;
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'KakiHome backup' });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
      // otherwise fall through to a plain download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

export type ParsedBackup = { state: State; exportedAt: Date | null };

/** Read and validate a backup file. Throws an Error with a friendly message if it's not usable. */
export async function readBackup(file: File): Promise<ParsedBackup> {
  const bad = new Error('That file isn’t a KakiHome backup. Nothing was changed.');
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    throw bad;
  }
  const b = json as Partial<Backup> | null;
  if (!b || typeof b !== 'object' || b.app !== APP) throw bad;
  if (b.version !== VERSION) throw new Error('This backup is from a newer KakiHome. Nothing was changed.');
  const state = parseState(b.data);
  if (!state) throw new Error('This backup looks damaged. Nothing was changed.');
  const d = typeof b.exportedAt === 'string' ? new Date(b.exportedAt) : null;
  return { state, exportedAt: d && !isNaN(d.getTime()) ? d : null };
}

/**
 * Apply a validated backup. Reminders stay as they are on this device
 * (they're tied to this device's push subscription), the rest comes from the backup.
 */
export function applyBackup(b: ParsedBackup, r: Settings) {
  const next: State = {
    entries: b.state.entries,
    settings: { ...b.state.settings, remind: r.remind, start: r.start, end: r.end, interval: r.interval },
    ...(b.state.revived ? { revived: b.state.revived } : {}),
  };
  replaceState(next);
  if (next.settings.remind) {
    const today = dayKey();
    syncProgress({ date: today, total: totalFor(next, today), goal: next.settings.goal });
  }
}
