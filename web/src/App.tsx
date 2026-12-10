import { useCallback, useEffect, useRef, useState } from 'react';
import { Orb } from './components/Orb';
import { WeekChart } from './components/WeekChart';
import { SettingsSheet } from './components/SettingsSheet';
import { Confetti } from './components/Confetti';
import { InstallPrompt } from './components/InstallPrompt';
import { Walkthrough, shouldAutoShowWalkthrough } from './components/Walkthrough';
import { dayKey, fmtAmount, inUnit, lineFor, moodFor, streak, totalFor, unitLabel, useStore, type Settings } from './lib/store';
import { disableReminders, enableReminders, syncProgress, syncSettings } from './lib/reminders';

function useCountUp(target: number, ms = 700) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      const cur = Math.round(a + (target - a) * e);
      setV(cur);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = target;
    };
  }, [target, ms]);
  return v;
}

const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'short' });

type Flying = { id: number; x: number; y: number; dx: number; dy: number };

export default function App() {
  const [state, dispatch] = useStore();
  const [today, setToday] = useState(dayKey());
  const [bump, setBump] = useState(0);
  const [splash, setSplash] = useState(0);
  const [party, setParty] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [walk, setWalk] = useState(shouldAutoShowWalkthrough);
  const [custom, setCustom] = useState(false);
  const [customMl, setCustomMl] = useState(300);
  const [customGulps, setCustomGulps] = useState(5);
  const [flying, setFlying] = useState<Flying[]>([]);
  const orbRef = useRef<HTMLDivElement>(null);

  // Roll over at midnight.
  useEffect(() => {
    const i = setInterval(() => setToday(dayKey()), 30_000);
    const onVis = () => setToday(dayKey());
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(i);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const s = state.settings;
  const { goal } = s;
  const gulps = s.unit === 'gulps';
  const total = totalFor(state, today);
  const pct = total / goal;
  const mood = moodFor(pct);
  const shown = useCountUp(inUnit(total, s));
  const goalShown = inUnit(goal, s);
  // Quick-add buttons: always an amount in ml plus the label to show.
  const quick = gulps
    ? s.gulpCups.map((g) => ({ ml: g * s.gulpMl, label: `+${g} ${unitLabel(g, s)}` }))
    : s.cups.map((ml) => ({ ml, label: `+${ml} ml` }));
  const customAmountMl = gulps ? customGulps * s.gulpMl : customMl;
  const entries = [...(state.entries[today] ?? [])].reverse();
  const days = streak(state);

  // Keep server in sync so reminders stop once the goal is reached.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (state.settings.remind) syncProgress({ date: today, total, goal, gulp_ml: gulpMlFor(s) });
  }, [total, goal, today, state.settings.remind, s.unit, s.gulpMl]);

  const add = useCallback(
    (ml: number, from?: HTMLElement | null) => {
      const prevPct = total / goal;
      const orb = orbRef.current?.getBoundingClientRect();
      const btn = from?.getBoundingClientRect();
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const land = () => {
        dispatch({ type: 'add', ml, day: today });
        setBump((b) => b + 1);
        setSplash((s) => s + 1);
        navigator.vibrate?.(12);
        if (prevPct < 1 && (total + ml) / goal >= 1) setTimeout(() => setParty((p) => p + 1), 350);
      };
      if (orb && btn && !reduce) {
        const id = Date.now();
        const x = btn.left + btn.width / 2;
        const y = btn.top + btn.height / 2;
        setFlying((f) => [...f, { id, x, y, dx: orb.left + orb.width / 2 - x, dy: orb.top + orb.height * 0.3 - y }]);
        setTimeout(() => {
          setFlying((f) => f.filter((d) => d.id !== id));
          land();
        }, 520);
      } else land();
    },
    [dispatch, goal, today, total],
  );

  const changeSettings = (patch: Partial<Settings>) => {
    dispatch({ type: 'settings', patch });
    const next = { ...state.settings, ...patch };
    if (next.remind && ('start' in patch || 'end' in patch || 'interval' in patch || 'goal' in patch || 'unit' in patch || 'gulpMl' in patch)) {
      syncSettings(next, { date: today, total, goal: next.goal, gulp_ml: gulpMlFor(next) });
    }
  };

  const toggleRemind = async (on: boolean): Promise<string | null> => {
    if (!on) {
      await disableReminders();
      dispatch({ type: 'settings', patch: { remind: false } });
      return 'Reminders off.';
    }
    const r = await enableReminders(state.settings, { date: today, total, goal, gulp_ml: gulpMlFor(s) });
    if (r.ok) {
      dispatch({ type: 'settings', patch: { remind: true } });
      return 'Reminders on! Mizu will nudge you when you fall behind.';
    }
    switch (r.reason) {
      case 'install':
        return 'Add KakiMizu to your Home Screen first, then turn reminders on from there.';
      case 'denied':
        return 'Notifications are blocked. Allow them for KakiMizu in Settings → Notifications.';
      case 'unsupported':
        return 'This browser can’t receive push notifications.';
      default:
        return 'Couldn’t reach the reminder server. Try again in a moment.';
    }
  };

  return (
    <div className={`app mood-${mood}`}>
      <div className="sky" aria-hidden="true">
        <span className="glint g1" />
        <span className="glint g2" />
        <span className="glint g3" />
      </div>

      <header className="top">
        <div>
          <p className="date">{dateFmt.format(new Date())}</p>
          <h1>KakiMizu</h1>
        </div>
        <div className="top-actions">
          <span className={`streak ${days > 0 ? 'lit' : ''}`} title="Day streak">
            <span className="flame">🔥</span>
            {days}
          </span>
          <button
            className="icon-btn unit-btn"
            onClick={() => changeSettings({ unit: gulps ? 'ml' : 'gulps' })}
            aria-label={gulps ? 'Count in ml' : 'Count in sips'}
          >
            <svg key={s.unit} className="unit-ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {gulps ? (
                <path d="M12 3.5C9 7.5 6.5 10.6 6.5 14a5.5 5.5 0 0 0 11 0c0-3.4-2.5-6.5-5.5-10.5z" />
              ) : (
                <>
                  <path d="M6 3h12l-1.4 16.2a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8z" />
                  <path d="M7.6 8h3.4M8 12h2.4M8.3 16h2.7" />
                </>
              )}
            </svg>
          </button>
          <button className="icon-btn" onClick={() => setSheet(true)} aria-label="Settings">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
            </svg>
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="bubble-say" key={`${mood}-${bump}`}>
            {lineFor(mood, bump)}
          </div>
          <div className="orb-wrap" ref={orbRef}>
            <Orb pct={pct} mood={mood} bump={bump} splash={splash} />
          </div>
          <div className="readout">
            <span className="big">{shown.toLocaleString()}</span>
            <span className="of">/ {goalShown.toLocaleString()} {unitLabel(goalShown, s)}</span>
          </div>
          <div className="progress" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${Math.min(100, pct * 100)}%` }} />
          </div>
          <p className="sub">
            {pct >= 1 ? 'Goal reached — Mizu is glowing! ✨' : `${fmtAmount(Math.max(0, goal - total), s, true)} to go`}
          </p>
        </section>

        <section className="quick">
          {quick.map((q, i) => (
            <button key={i} className="cup" onClick={(e) => add(q.ml, e.currentTarget)}>
              <CupIcon size={i} />
              <span>{q.label}</span>
            </button>
          ))}
          <button className="cup cup-custom" onClick={() => setCustom((c) => !c)} aria-expanded={custom}>
            <span className="plus">＋</span>
            <span>Custom</span>
          </button>
        </section>

        <div className={`custom ${custom ? 'open' : ''}`}>
          {gulps ? (
            <input
              type="range"
              min={1}
              max={30}
              step={1}
              value={customGulps}
              onChange={(e) => setCustomGulps(Number(e.target.value))}
              aria-label="Custom number of sips"
            />
          ) : (
            <input
              type="range"
              min={50}
              max={1000}
              step={25}
              value={customMl}
              onChange={(e) => setCustomMl(Number(e.target.value))}
              aria-label="Custom amount"
            />
          )}
          <button
            className="primary small"
            onClick={(e) => {
              add(customAmountMl, e.currentTarget);
              setCustom(false);
            }}
          >
            Add {gulps ? `${customGulps} ${unitLabel(customGulps, s)}` : `${customMl} ml`}
          </button>
        </div>

        <WeekChart state={state} />

        <section className="card log">
          <h3>Today</h3>
          {entries.length === 0 ? (
            <p className="empty">No sips yet. Mizu is waiting by the shore…</p>
          ) : (
            <ul>
              {entries.map((e) => (
                <li key={e.id}>
                  <span className="drop">💧</span>
                  <span className="ml">{fmtAmount(e.ml, s)}</span>
                  <span className="time">{timeFmt.format(e.t)}</span>
                  <button className="x" onClick={() => dispatch({ type: 'remove', id: e.id, day: today })} aria-label="Remove">
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {flying.map((f) => (
        <span
          key={f.id}
          className="fly-drop"
          style={{ left: f.x, top: f.y, ['--dx' as string]: `${f.dx}px`, ['--dy' as string]: `${f.dy}px` }}
        />
      ))}

      <Confetti fire={party} />

      <InstallPrompt hold={walk} />
      <Walkthrough open={walk} onClose={() => setWalk(false)} />

      <SettingsSheet
        open={sheet}
        settings={state.settings}
        onClose={() => setSheet(false)}
        onChange={changeSettings}
        onToggleRemind={toggleRemind}
        onReplayWalkthrough={() => {
          setSheet(false);
          setWalk(true);
        }}
        onReset={() => {
          disableReminders();
          dispatch({ type: 'reset' });
        }}
      />
    </div>
  );
}

/** Gulp size the reminder server should count in, or 0 to keep it in ml. */
function gulpMlFor(s: Settings): number {
  return s.unit === 'gulps' ? s.gulpMl : 0;
}

function CupIcon({ size }: { size: number }) {
  const h = [22, 28, 34][Math.min(2, size)];
  const w = [18, 20, 16][Math.min(2, size)];
  const y = 36 - h;
  return (
    <svg viewBox="0 0 30 38" width="30" height="38" aria-hidden="true">
      {size === 2 && <rect x={15 - 4} y={y - 4} width="8" height="5" rx="1.5" fill="#9fd8ff" />}
      <path d={`M${15 - w / 2} ${y} L${15 + w / 2} ${y} L${15 + w / 2 - 2} 36 L${15 - w / 2 + 2} 36 Z`} fill="rgba(255,255,255,.18)" stroke="#bfe8ff" strokeWidth="1.5" />
      <path d={`M${15 - w / 2 + 1} ${y + h * 0.4} L${15 + w / 2 - 1} ${y + h * 0.4} L${15 + w / 2 - 2.2} 35 L${15 - w / 2 + 2.2} 35 Z`} fill="#4cc3ff" />
    </svg>
  );
}
