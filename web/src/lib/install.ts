import { isIOS, isStandalone, isTauri } from './reminders';

/**
 * Shared "Add to Home Screen" plumbing for InstallPrompt and the first-run Walkthrough.
 *
 * - 'native': Chrome / Edge / Samsung fired `beforeinstallprompt`; installNow() opens the browser's
 *   own one-tap install dialog. No browser lets a page install itself without that confirmation.
 * - 'ios': iPhone / iPad have no install API in any browser; the user must use Share → Add to Home Screen.
 * - 'mac-safari': File → Add to Dock.
 * - null: can't install here (e.g. Firefox), or already installed / Tauri.
 */
export type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
export type InstallMode = 'native' | 'ios' | 'mac-safari';

export const SNOOZE_KEY = 'mizu.installSnoozedUntil';
export const SNOOZE_DAYS = 3;

// The browser fires this once, possibly before React mounts, so catch it at import time.
let deferred: BIPEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // keep the event so our own button can open the real dialog
    deferred = e as BIPEvent;
    listeners.forEach((f) => f());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((f) => f());
  });
}

/** Subscribe to install-availability changes; returns an unsubscribe function. */
export function onInstallChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

function isMacSafari(): boolean {
  const ua = navigator.userAgent;
  return ua.includes('Macintosh') && !('ontouchend' in document) && /Version\/\d+.*Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua);
}

/** Dev only: ?a2hs=ios | mac-safari | native forces a mode, ignoring snooze/standalone. */
export function forcedMode(): InstallMode | null {
  if (!import.meta.env.DEV) return null;
  const m = new URLSearchParams(location.search).get('a2hs');
  return m === 'ios' || m === 'mac-safari' || m === 'native' ? m : null;
}

/** How this browser can install the app right now, ignoring the "Not now" snooze. */
export function installMode(): InstallMode | null {
  const forced = forcedMode();
  if (forced) return forced;
  if (isTauri || isStandalone()) return null;
  if (deferred) return 'native';
  if (isIOS()) return 'ios';
  if (isMacSafari()) return 'mac-safari';
  return null;
}

export function snoozed(): boolean {
  return Number(localStorage.getItem(SNOOZE_KEY) || 0) > Date.now();
}

export function snoozeInstall() {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 86_400_000));
  } catch {
    /* storage unavailable */
  }
}

/** Open the browser's install dialog ('native' mode only; must run from a tap). */
export async function installNow(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const ev = deferred;
  if (!ev) return 'unavailable';
  deferred = null; // each event can be used once
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  return outcome;
}
