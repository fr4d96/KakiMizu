import { useEffect, useRef, useState, type ReactNode } from 'react';
import { isStandalone, isTauri } from '../lib/reminders';
import { installMode, installNow, onInstallChange, dismissInstall, type InstallMode } from '../lib/install';
import { AndroidSteps, IosSteps, MacSteps } from './InstallPrompt';
import { PetPicker } from './PetPicker';
import { petName } from '../lib/pets';
import type { Settings } from '../lib/store';

const SEEN_KEY = 'mizu.walkthroughSeen';

/** First-run only: browser visitors who haven't installed the app (never standalone / Tauri). */
export function shouldAutoShowWalkthrough(): boolean {
  if (isTauri || isStandalone()) return false;
  try {
    return !localStorage.getItem(SEEN_KEY);
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* storage unavailable: worst case it shows again next visit */
  }
}

/** Steps with the pet's current name filled in. */
const baseSteps = (name: string): Step[] => [
  {
    icon: '🥚',
    title: 'Pick your buddy',
    body: 'Choose the water creature you’ll raise. You can switch or rename them anytime in Settings.',
    picker: true,
  },
  {
    icon: '💧',
    title: `Keep ${name} hydrated`,
    body: `Tap a 💧 button after you drink to log it. Fall behind your day’s pace and ${name} gets thirsty, then dries out, and with no water at all they faint! Don’t overdo it either: past 150% of your goal they get waterlogged. Need another amount? Tap Custom. Added by mistake? Remove it from the Sip log.`,
  },
  {
    icon: '🫧',
    title: `Fill up ${name}`,
    body: `The orb fills as you head toward your daily goal, and ${name} cheers you on. Hit the goal to see a little celebration, and keep your 🔥 streak going.`,
  },
  {
    icon: '🎮',
    title: 'Level up & earn stars',
    body: `Every sip earns XP to level up ${name}. Clear the 3 daily quests for bonus XP, and collect up to ★★★ per day on the week map.`,
  },
  {
    icon: '⚙️',
    title: 'Make it yours',
    body: 'Open Settings (the gear, top right) to set your goal, count in ml or sips, edit cup sizes, turn on reminders, or back up your history.',
  },
];

type Step = { icon: string; title: string; body: string; install?: InstallMode; picker?: boolean };

/** Last step, tailored to what this browser can do. None where installing isn't possible (e.g. Firefox). */
function installStep(mode: InstallMode | null, name: string): Step[] {
  if (mode === 'native')
    return [{ icon: '📲', title: 'Add to Home Screen', body: `One tap and KakiMizu opens full screen like an app, works offline, and ${name} can remind you to drink.`, install: mode }];
  if (mode === 'android')
    return [{ icon: '📲', title: 'Add to Home Screen', body: 'Open full screen like an app, work offline, and get drink reminders. Three quick taps:', install: mode }];
  if (mode === 'ios')
    return [{ icon: '📲', title: 'Add to Home Screen', body: 'Open full screen like an app, work offline, and get drink reminders. iPhone needs three quick taps:', install: mode }];
  if (mode === 'mac-safari')
    return [{ icon: '📲', title: 'Add to your Dock', body: 'Open KakiMizu like an app, right from your Dock:', install: mode }];
  return [];
}

type Props = { open: boolean; onClose: () => void; settings: Settings; onChange: (patch: Partial<Settings>) => void };

export function Walkthrough({ open, onClose, settings, onChange }: Props) {
  const [i, setI] = useState(0);
  const [mode, setMode] = useState<InstallMode | null>(installMode);
  const [busy, setBusy] = useState(false);
  const name = petName(settings);
  const STEPS = [...baseSteps(name), ...installStep(mode, name)];
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const last = i === STEPS.length - 1;

  // Chrome can fire beforeinstallprompt a few seconds after load: upgrade the last step when it does.
  useEffect(() => onInstallChange(() => setMode(installMode())), []);

  const finish = () => {
    markSeen();
    // They've just seen the install step: don't repeat it with the popup this visit (next visit asks again).
    if (STEPS[i]?.install) dismissInstall();
    onClose();
  };

  const install = async () => {
    setBusy(true);
    const outcome = await installNow();
    setBusy(false);
    if (outcome === 'unavailable') setMode(installMode());
    else finish();
  };

  let body: ReactNode = null;

  useEffect(() => {
    if (open) setI(0);
  }, [open]);

  // Move focus to the step title on open and on each step change.
  useEffect(() => {
    if (open) titleRef.current?.focus();
  }, [open, i]);

  // Restore focus to whatever had it before the dialog opened.
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    return () => prev?.focus?.();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish();
      } else if (e.key === 'Tab') {
        const els = dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])');
        if (!els || els.length === 0) return;
        const first = els[0];
        const lastEl = els[els.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && (active === first || active === titleRef.current)) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && active === lastEl) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose, i, STEPS.length]);

  if (!open) return null;
  const step = STEPS[Math.min(i, STEPS.length - 1)];
  if (step.install === 'ios') body = <IosSteps />;
  else if (step.install === 'android') body = <AndroidSteps />;
  else if (step.install === 'mac-safari') body = <MacSteps />;
  else if (step.picker) body = <PetPicker value={settings.pet} onChange={(pet) => onChange({ pet })} />;

  return (
    <div className="walk-wrap">
      <div className="walk-backdrop" onClick={finish} />
      <div className="walk-card" role="dialog" aria-modal="true" aria-labelledby="walk-title" ref={dialogRef}>
        <button className="walk-skip" onClick={finish}>
          Skip
        </button>
        <div className="walk-step" key={i}>
          <div className="walk-icon" aria-hidden="true">
            {step.icon}
          </div>
          <h2 id="walk-title" tabIndex={-1} ref={titleRef}>
            {step.title}
          </h2>
          <p className="muted">{step.body}</p>
          {body}
        </div>
        <div className="walk-dots" role="group" aria-label={`Step ${i + 1} of ${STEPS.length}`}>
          {STEPS.map((_, n) => (
            <span key={n} className={`walk-dot ${n === i ? 'on' : ''}`} aria-current={n === i ? 'step' : undefined} />
          ))}
        </div>
        <div className="walk-nav">
          {i > 0 && (
            <button className="ghost" onClick={() => setI(i - 1)}>
              Back
            </button>
          )}
          {step.install === 'native' ? (
            <button className="primary" onClick={install} disabled={busy}>
              Install KakiMizu
            </button>
          ) : (
            <button className="primary" onClick={() => (last ? finish() : setI(i + 1))}>
              {last ? 'Done' : 'Next'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
