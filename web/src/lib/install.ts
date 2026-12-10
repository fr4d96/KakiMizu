import { isIOS, isStandalone, isTauri } from './reminders';

/**
 * Shared "Add to Home Screen" plumbing for InstallPrompt and the first-run Walkthrough.
 *
 * - 'native': Chrome / Edge / Samsung fired `beforeinstallprompt`; installNow() opens the browser's
 *   own one-tap install dialog. No browser lets a page install itself without that confirmation.
 * - 'ios': iPhone / iPad have no install API in any browser; the user must use Share → Add to Home Screen.
 * - 'android': Android browser that gave us no install event (Firefox, or Chrome before it decides to);
 *   the user adds it from the browser's ⋮ menu.
 * - 'mac-safari': File → Add to Dock.
 * - null: can't install here (e.g. desktop Firefox), or already installed / Tauri.
 *
 * Until the app is installed we ask on every visit: "Not now" only lasts until the page is reloaded
 * or the user comes back to it after RE_ASK_AFTER_MS away.
 */
export type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
export type InstallMode = 'native' | 'ios' | 'android' | 'mac-safari';

const INSTALLED_KEY = 'mizu.installed';
/** Leaving the app for this long and coming back counts as a new visit. */
export const RE_ASK_AFTER_MS = 5 * 60_000;

try {
  localStorage.removeItem('mizu.installSnoozedUntil'); // old 3-day snooze, no longer used
} catch {
  /* storage unavailable */
}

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
    markInstalled();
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

function isAndroid(): boolean {
  return /Android/i.test(navigator.userAgent);
}

function markInstalled() {
  try {
    localStorage.setItem(INSTALLED_KEY, '1');
  } catch {
    /* storage unavailable */
  }
}

/** Installed from this browser (Chrome tells us via `appinstalled`); iOS gives no such signal. */
function installedHere(): boolean {
  try {
    return localStorage.getItem(INSTALLED_KEY) === '1';
  } catch {
    return false;
  }
}

/** Dev only: ?a2hs=ios | android | mac-safari | native forces a mode, ignoring dismiss/standalone. */
export function forcedMode(): InstallMode | null {
  if (!import.meta.env.DEV) return null;
  const m = new URLSearchParams(location.search).get('a2hs');
  return m === 'ios' || m === 'android' || m === 'mac-safari' || m === 'native' ? m : null;
}

/** How this browser can install the app right now, ignoring "Not now". */
export function installMode(): InstallMode | null {
  const forced = forcedMode();
  if (forced) return forced;
  if (isTauri) return null;
  if (isStandalone()) {
    markInstalled(); // opened from the Home Screen: remember it for this browser too
    return null;
  }
  if (deferred) return 'native';
  if (installedHere()) return null;
  if (isIOS()) return 'ios';
  if (isAndroid()) return 'android';
  if (isMacSafari()) return 'mac-safari';
  return null;
}

// "Not now" lives in memory only, so it never outlasts this visit.
let dismissedAt = 0;

export function dismissInstall() {
  dismissedAt = Date.now();
}

export function dismissedThisVisit(): boolean {
  return dismissedAt > 0;
}

/** Call when the app comes back to the foreground after being away; true if that's a new visit. */
export function newVisitAfter(awayMs: number): boolean {
  if (awayMs < RE_ASK_AFTER_MS) return false;
  dismissedAt = 0;
  return true;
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
