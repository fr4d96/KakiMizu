import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Shell from './Shell';
// Fredoka for the whole app, bundled so it works offline. It tops out at 700, which also serves the 800/900 the CSS asks for.
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import './styles.css';
import { isIOS, isStandalone, registerServiceWorker } from './lib/reminders';

// The real screen height, as --app-h. In an installed iPhone app 100vh/100dvh can come out
// shorter than the screen (status bar and home-indicator insets left out), which shrank the
// orb and left a gap at the bottom. There, screen.width/height is the whole display (iOS
// reports it in portrait), so use that; everywhere else innerHeight is right.
function setAppHeight() {
  let h = window.innerHeight;
  if (isIOS() && isStandalone()) {
    const portrait = window.matchMedia('(orientation: portrait)').matches;
    const full = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    h = Math.max(h, full);
  }
  document.documentElement.style.setProperty('--app-h', `${h}px`);
}
setAppHeight();
window.addEventListener('resize', setAppHeight);
window.addEventListener('orientationchange', () => setTimeout(setAppHeight, 300));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Shell />
  </StrictMode>,
);

registerServiceWorker();

// Splash (inline in index.html): once React has painted, hold it to ~700ms from page start, then fade it and remove it.
// index.html also has a 2.5s fallback timer in case this never runs.
function dismissSplash() {
  const el = document.getElementById('splash');
  if (!el) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = Math.max(0, 700 - performance.now());
  setTimeout(() => {
    if (reduced) return el.remove();
    el.classList.add('out');
    el.addEventListener('transitionend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 400);
  }, wait);
}
requestAnimationFrame(() => requestAnimationFrame(dismissSplash));
