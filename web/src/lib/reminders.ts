// Reminder delivery, abstracted over two platforms:
//  • Web / PWA  → Web Push via the Rust server (works with the app closed, iOS 16.4+ once added to Home Screen)
//  • Tauri app  → native local notifications scheduled on-device (for the future App Store build)

import type { Settings } from './store';
import { uid } from './store';
import { petInfo, petName } from './pets';

const API = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

/** gulp_ml > 0 asks the server to phrase reminders in gulps of that size instead of ml. */
export type Progress = { date: string; total: number; goal: number; gulp_ml?: number };
export type EnableResult = { ok: true } | { ok: false; reason: 'install' | 'unsupported' | 'denied' | 'server' };

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
}

export function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function clientId(): string {
  const k = 'mizu.clientId';
  let id = localStorage.getItem(k);
  if (!id) {
    id = uid();
    localStorage.setItem(k, id);
  }
  return id;
}

function tz(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function reminderSettings(s: Settings) {
  // pet_name is the name to show (the user's own, or the creature's default).
  return { tz: tz(), start: s.start, end: s.end, interval: s.interval, pet: s.pet, pet_name: petName(s) };
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function post(path: string, body: unknown): Promise<boolean> {
  try {
    const r = await fetch(API + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true,
    });
    return r.ok;
  } catch {
    return false;
  }
}

// ---------- Web Push ----------

export function webPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

async function enableWeb(s: Settings, p: Progress): Promise<EnableResult> {
  if (!webPushSupported()) {
    return { ok: false, reason: isIOS() && !isStandalone() ? 'install' : 'unsupported' };
  }
  if (isIOS() && !isStandalone()) return { ok: false, reason: 'install' };

  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return { ok: false, reason: 'denied' };

  try {
    const reg = await navigator.serviceWorker.ready;
    const keyRes = await fetch(API + '/api/vapid-public-key');
    if (!keyRes.ok) return { ok: false, reason: 'server' };
    const key = (await keyRes.text()).trim();

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
    }
    const ok = await post('/api/subscribe', {
      id: clientId(),
      subscription: sub.toJSON(),
      settings: reminderSettings(s),
      progress: p,
    });
    return ok ? { ok: true } : { ok: false, reason: 'server' };
  } catch (e) {
    console.warn('[mizu] push subscribe failed', e);
    return { ok: false, reason: 'server' };
  }
}

async function disableWeb() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    await sub?.unsubscribe();
  } catch {
    /* ignore */
  }
  await post('/api/unsubscribe', { id: clientId() });
}

// ---------- Tauri native (App Store build) ----------

function hm(s: string): [number, number] {
  const [h, m] = s.split(':').map(Number);
  return [h || 0, m || 0];
}

async function scheduleNative(s: Settings): Promise<EnableResult> {
  const n = await import('@tauri-apps/plugin-notification');
  let granted = await n.isPermissionGranted();
  if (!granted) granted = (await n.requestPermission()) === 'granted';
  if (!granted) return { ok: false, reason: 'denied' };

  try {
    const pending = await n.pending();
    if (pending.length) await n.cancel(pending.map((p) => p.id));
  } catch {
    /* not available on all platforms */
  }

  // One repeating daily notification per slot inside the active window.
  const [sh, sm] = hm(s.start);
  const [eh, em] = hm(s.end);
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  let id = 1000;
  for (let t = startMin + s.interval; t < endMin && id < 1060; t += s.interval) {
    n.sendNotification({
      id: id++,
      title: `${petName(s)} is thirsty 💧`,
      body: `Time for a sip! Your ${petInfo(s.pet).kind} is waiting.`,
      schedule: n.Schedule.interval({ hour: Math.floor(t / 60), minute: t % 60 }, true),
    });
  }
  return { ok: true };
}

async function cancelNative() {
  try {
    const n = await import('@tauri-apps/plugin-notification');
    const pending = await n.pending();
    if (pending.length) await n.cancel(pending.map((p) => p.id));
  } catch {
    /* ignore */
  }
}

// ---------- Public API ----------

export function enableReminders(s: Settings, p: Progress): Promise<EnableResult> {
  return isTauri ? scheduleNative(s) : enableWeb(s, p);
}

export function disableReminders(): Promise<void> {
  return isTauri ? cancelNative() : disableWeb();
}

/** Keep the server's view of settings in sync (web only). */
export function syncSettings(s: Settings, p: Progress) {
  if (isTauri) return scheduleNative(s);
  return post('/api/settings', { id: clientId(), settings: reminderSettings(s), progress: p });
}

/** Tell the server how much you've drunk today so it stops nagging once the goal is hit. */
export function syncProgress(p: Progress) {
  if (isTauri) return;
  return post('/api/progress', { id: clientId(), progress: p });
}

/** When the server will send the next reminder (ms since epoch), or null if none is coming or we can't tell. */
export async function nextReminder(): Promise<number | null> {
  if (isTauri) return null;
  try {
    const r = await fetch(API + '/api/next', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: clientId() }),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { next?: unknown };
    return typeof j.next === 'number' ? j.next * 1000 : null;
  } catch {
    return null;
  }
}

/** Compact label for the reminder chip: "10:42pm" today, "Tmr 8am" tomorrow (24-hour locales get "22:42"). */
export function fmtReminder(at: number, now = new Date()): string {
  const d = new Date(at);
  const h12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 ?? true;
  const mm = String(d.getMinutes()).padStart(2, '0');
  const time = h12
    ? `${d.getHours() % 12 || 12}${d.getMinutes() ? `:${mm}` : ''}${d.getHours() < 12 ? 'am' : 'pm'}`
    : `${d.getHours()}:${mm}`;
  return d.toDateString() === now.toDateString() ? time : `Tmr ${time}`;
}

export async function sendTest(s: Settings): Promise<boolean> {
  if (isTauri) {
    const n = await import('@tauri-apps/plugin-notification');
    n.sendNotification({ title: `${petName(s)} says hi 👋`, body: 'Notifications are working!' });
    return true;
  }
  return post('/api/test', { id: clientId() });
}

export async function registerServiceWorker() {
  if (isTauri || !('serviceWorker' in navigator)) return;
  // In dev the worker's cache-first rule would pin /src/* modules and hide HMR edits.
  if (import.meta.env.DEV) {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    return;
  }
  try {
    await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch (e) {
    console.warn('[mizu] service worker registration failed', e);
  }
}
