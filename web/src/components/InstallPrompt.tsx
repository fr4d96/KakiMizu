import { useEffect, useRef, useState } from 'react';
import { isIOS, isStandalone, isTauri } from '../lib/reminders';

/**
 * "Add KakiMizu to your Home Screen?" sheet, shown to visitors who opened the site in a browser.
 *
 * - Chrome / Edge / Samsung Internet (Android, desktop): "Yes" opens the browser's own install
 *   dialog (`beforeinstallprompt`), which adds the web app in one more tap.
 * - iPhone / iPad: browsers there let no page install itself, so "Yes" shows the two taps to do
 *   (Share → Add to Home Screen).
 * - Safari on a Mac: "Yes" shows File → Add to Dock.
 * Never shown inside the installed app, in the desktop (Tauri) app, or for a while after "Not now".
 */

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
type Mode = 'native' | 'ios' | 'mac-safari';

const SNOOZE_KEY = 'mizu.installSnoozedUntil';
const SNOOZE_DAYS = 3;
const SHOW_AFTER_MS = 1200;

// The browser fires this once, possibly before React mounts, so catch it at import time.
let deferred: BIPEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // keep the event so our "Yes" can open the real dialog
    deferred = e as BIPEvent;
    listeners.forEach((f) => f());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((f) => f());
  });
}

function isMacSafari(): boolean {
  const ua = navigator.userAgent;
  return ua.includes('Macintosh') && !('ontouchend' in document) && /Version\/\d+.*Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua);
}

function snoozed(): boolean {
  return Number(localStorage.getItem(SNOOZE_KEY) || 0) > Date.now();
}

/** Dev only: ?a2hs=ios | mac-safari | native forces a mode, ignoring snooze/standalone. */
function forcedMode(): Mode | null {
  if (!import.meta.env.DEV) return null;
  const m = new URLSearchParams(location.search).get('a2hs');
  return m === 'ios' || m === 'mac-safari' || m === 'native' ? m : null;
}

function detectMode(): Mode | null {
  const forced = forcedMode();
  if (forced) return forced;
  if (isTauri || isStandalone() || snoozed()) return null;
  if (deferred) return 'native';
  if (isIOS()) return 'ios';
  if (isMacSafari()) return 'mac-safari';
  return null; // e.g. Firefox: no way to install, so don't ask
}

export function InstallPrompt() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [open, setOpen] = useState(false);
  const [steps, setSteps] = useState(false); // after "Yes" where the browser can't install by itself
  const answered = useRef(false);

  useEffect(() => {
    const t = setTimeout(() => {
      const m = detectMode();
      setMode(m);
      if (m) setOpen(true);
    }, SHOW_AFTER_MS);
    // Chrome may fire beforeinstallprompt seconds after load: open then too (unless already answered).
    const onChange = () => {
      if (isStandalone()) return setOpen(false);
      const m = detectMode();
      setMode(m);
      if (!m) setOpen(false);
      else if (m === 'native' && !answered.current) setOpen(true);
    };
    listeners.add(onChange);
    return () => {
      clearTimeout(t);
      listeners.delete(onChange);
    };
  }, []);

  const notNow = () => {
    answered.current = true;
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 86_400_000));
    setOpen(false);
  };

  const yes = async () => {
    answered.current = true;
    if (mode === 'native' && deferred) {
      const ev = deferred;
      deferred = null; // each event can be used once
      await ev.prompt();
      const { outcome } = await ev.userChoice;
      if (outcome === 'accepted') setOpen(false);
      else notNow();
      return;
    }
    setSteps(true);
  };

  if (!mode) return null;

  return (
    <div className={`sheet-wrap install ${open ? 'open' : ''}`} aria-hidden={!open}>
      <div className="sheet-backdrop" onClick={notNow} />
      <div className="sheet" role="dialog" aria-label="Add KakiMizu to your Home Screen">
        <div className="sheet-handle" />
        <div className="install-head">
          <img src="/icons/icon-192.png?v=2" alt="" width={64} height={64} />
          <div>
            <h2>{mode === 'mac-safari' ? 'Add KakiMizu to your Dock?' : 'Add KakiMizu to your Home Screen?'}</h2>
            <p className="muted">It opens full screen like an app, works offline, and Mizu can remind you to drink.</p>
          </div>
        </div>

        {!steps ? (
          <>
            <button className="primary" onClick={yes}>
              Yes, add it
            </button>
            <button className="ghost" onClick={notNow}>
              Not now
            </button>
          </>
        ) : mode === 'ios' ? (
          <>
            <ol className="install-steps">
              <li>
                Tap <b>Share</b> <ShareIcon /> in Safari’s toolbar. In newer Safari it’s inside the <b>•••</b> menu.
              </li>
              <li>
                Scroll down and tap <b>Add to Home Screen</b> <PlusIcon />.
              </li>
              <li>
                Keep <b>Open as Web App</b> on, then tap <b>Add</b>.
              </li>
            </ol>
            <p className="hint">Then open KakiMizu from its new Home Screen icon.</p>
            <button className="primary" onClick={() => setOpen(false)}>
              Got it
            </button>
          </>
        ) : (
          <>
            <ol className="install-steps">
              <li>
                In the menu bar, choose <b>File</b> → <b>Add to Dock…</b>
              </li>
              <li>
                Click <b>Add</b>.
              </li>
            </ol>
            <button className="primary" onClick={() => setOpen(false)}>
              Got it
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function ShareIcon() {
  return (
    <svg className="inline-ic" viewBox="0 0 24 24" width="18" height="18" aria-label="Share icon">
      <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg className="inline-ic" viewBox="0 0 24 24" width="18" height="18" aria-label="Add icon">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 8v8M8 12h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
