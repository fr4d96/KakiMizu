/**
 * App icon badge: how much is left to drink today, in the unit you count in.
 *
 * Uses the Badging API (navigator.setAppBadge). On iPhone it only works for the
 * Home Screen app (iOS 16.4+) and only after notification permission has been
 * granted; elsewhere the calls are no-ops or quietly rejected, so failures are ignored.
 * The badge only changes while the app is running, so it can be stale after midnight
 * until the app is opened again.
 */
type BadgeNav = Navigator & {
  setAppBadge?: (n?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

export function badgeSupported(): boolean {
  return typeof navigator !== 'undefined' && 'setAppBadge' in navigator;
}

/** Show `left` on the icon, or clear it when nothing is left (goal reached). */
export function setLeftBadge(left: number) {
  const nav = navigator as BadgeNav;
  if (!nav.setAppBadge) return;
  const n = Math.max(0, Math.ceil(left));
  const p = n > 0 ? nav.setAppBadge(n) : nav.clearAppBadge?.();
  p?.catch(() => {
    /* no permission or not installed: nothing to show */
  });
}
