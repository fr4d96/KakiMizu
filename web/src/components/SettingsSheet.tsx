import { useRef, useState } from 'react';
import { useSheetDrag } from '../lib/useSheetDrag';
import { GULP_SIZES, inUnit, unitLabel, type Settings, type Unit } from '../lib/store';
import { applyBackup, exportBackup, readBackup } from '../lib/backup';
import { isIOS, isStandalone, isTauri, sendTest } from '../lib/reminders';
import { PET_NAME_MAX, petInfo, petName } from '../lib/pets';
import { PetPicker } from './PetPicker';

type Props = {
  open: boolean;
  settings: Settings;
  onClose: () => void;
  onChange: (patch: Partial<Settings>) => void;
  onToggleRemind: (on: boolean) => Promise<string | null>;
  onReset: () => void;
  onReplayWalkthrough?: () => void;
};

/** Number input that lets you clear and retype; clamps and commits on blur/Enter. */
function NumberDraft({ value, min, max, step, onCommit }: { value: number; min: number; max: number; step: number; onCommit: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const n = Math.round(Number(draft));
    const v = draft.trim() === '' || !Number.isFinite(n) ? value : Math.max(min, Math.min(max, n));
    setDraft(null);
    if (v !== value) onCommit(v);
  };
  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      aria-label={`Quick size, ${min} to ${max}`}
      data-step={step}
      value={draft ?? String(value)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, '').slice(0, 5))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}

export function SettingsSheet({ open, settings, onClose, onChange, onToggleRemind, onReset, onReplayWalkthrough }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null);
  useSheetDrag(sheetRef, open, onClose);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const needsInstall = !isTauri && isIOS() && !isStandalone();

  const fileRef = useRef<HTMLInputElement>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  const doExport = async () => {
    const r = await exportBackup();
    setBackupMsg(r === 'cancelled' ? null : 'Backup saved 💾 Keep it somewhere safe!');
  };

  const doImport = async (file: File | undefined) => {
    if (!file) return;
    setBackupMsg(null);
    try {
      const b = await readBackup(file);
      const when = b.exportedAt ? b.exportedAt.toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'an unknown date';
      if (!confirm(`Replace your current history with this backup from ${when}? This can't be undone.`)) return;
      applyBackup(b, settings);
      setBackupMsg(`Welcome back! ${petName(settings)} remembers everything 💙`);
    } catch (e) {
      setBackupMsg((e as Error).message);
    }
  };

  const gulps = settings.unit === 'gulps';
  const goalShown = inUnit(settings.goal, settings);
  const clampGoal = (ml: number) => Math.max(500, Math.min(6000, ml));
  // In gulps mode step 5 gulps at a time and snap to whole sips.
  const stepGoal = (dir: 1 | -1) =>
    onChange({
      goal: gulps
        ? clampGoal((Math.round(settings.goal / settings.gulpMl) + dir * 5) * settings.gulpMl)
        : clampGoal(settings.goal + dir * 100),
    });

  const toggle = async () => {
    setBusy(true);
    setMsg(await onToggleRemind(!settings.remind));
    setBusy(false);
  };

  const test = async () => {
    const ok = await sendTest(settings);
    setMsg(ok ? 'Test sent — check your notifications.' : 'Could not reach the server.');
  };

  return (
    <div className={`sheet-wrap ${open ? 'open' : ''}`} aria-hidden={!open}>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" ref={sheetRef} role="dialog" aria-label="Settings">
        <div className="sheet-handle" />
        <h2>Settings</h2>

        <h3 className="sheet-sub">Your pet</h3>
        <PetPicker value={settings.pet} onChange={(pet) => onChange({ pet })} />
        <div className="row">
          <label htmlFor="pet-name">Name</label>
          <input
            id="pet-name"
            className="name-input"
            type="text"
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="done"
            maxLength={PET_NAME_MAX}
            placeholder={petInfo(settings.pet).name}
            value={settings.petName}
            onChange={(e) => onChange({ petName: e.target.value.slice(0, PET_NAME_MAX) })}
            onBlur={(e) => {
              const v = e.target.value.replace(/\s+/g, ' ').trim();
              if (v !== settings.petName) onChange({ petName: v });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
        </div>

        <div className="row">
          <label>Measure in</label>
          <div className="seg" role="radiogroup" aria-label="Measure in">
            {(['ml', 'gulps'] as Unit[]).map((u) => (
              <button key={u} role="radio" aria-checked={settings.unit === u} className={settings.unit === u ? 'on' : ''} onClick={() => onChange({ unit: u })}>
                {u === 'ml' ? 'ml' : 'Sips'}
              </button>
            ))}
          </div>
        </div>

        {gulps && (
          <>
            <div className="row">
              <label>Sip size</label>
              <select value={settings.gulpMl} onChange={(e) => onChange({ gulpMl: Number(e.target.value) })}>
                {GULP_SIZES.map((g) => (
                  <option key={g.ml} value={g.ml}>
                    {g.label} (~{g.ml} ml)
                  </option>
                ))}
              </select>
            </div>
            <p className="hint">
              Not sure how much you drink? Just count your sips. One sip of water from a glass is roughly {settings.gulpMl} ml.
            </p>
          </>
        )}

        <div className="row">
          <label>Daily goal</label>
          <div className="stepper">
            <button onClick={() => stepGoal(-1)} aria-label="Decrease goal">−</button>
            <strong>
              {goalShown.toLocaleString()} {unitLabel(goalShown, settings)}
            </strong>
            <button onClick={() => stepGoal(1)} aria-label="Increase goal">+</button>
          </div>
        </div>
        {gulps && <p className="hint">≈ {settings.goal.toLocaleString()} ml</p>}

        <div className="row">
          <label>Reminders</label>
          <button className={`switch ${settings.remind ? 'on' : ''}`} onClick={toggle} disabled={busy} aria-pressed={settings.remind}>
            <span />
          </button>
        </div>

        {needsInstall && (
          <p className="hint">
            📲 On iPhone, reminders only work after you install KakiMizu: tap <b>Share</b> → <b>Add to Home Screen</b>, then open it from your Home Screen.
          </p>
        )}

        <div className={`remind-opts ${settings.remind ? '' : 'dim'}`}>
          <div className="row">
            <label>From</label>
            <input type="time" value={settings.start} onChange={(e) => onChange({ start: e.target.value })} />
          </div>
          <div className="row">
            <label>Until</label>
            <input type="time" value={settings.end} onChange={(e) => onChange({ end: e.target.value })} />
          </div>
          <div className="row">
            <label>Every</label>
            <select value={settings.interval} onChange={(e) => onChange({ interval: Number(e.target.value) })}>
              {[30, 45, 60, 90, 120, 180].map((m) => (
                <option key={m} value={m}>
                  {m < 60 ? `${m} min` : `${m / 60} hr${m > 60 ? 's' : ''}`}
                </option>
              ))}
            </select>
          </div>
          {settings.remind && (
            <button className="ghost" onClick={test}>
              Send a test notification
            </button>
          )}
        </div>

        {msg && <p className="hint">{msg}</p>}

        <div className="row">
          <label>Quick sizes{gulps ? ' (sips)' : ' (ml)'}</label>
          <div className="cups-edit">
            {gulps
              ? settings.gulpCups.map((c, i) => (
                  <NumberDraft
                    key={i}
                    value={c}
                    min={1}
                    max={50}
                    step={1}
                    onCommit={(n) => {
                      const gulpCups = [...settings.gulpCups];
                      gulpCups[i] = n;
                      onChange({ gulpCups });
                    }}
                  />
                ))
              : settings.cups.map((c, i) => (
                  <NumberDraft
                    key={i}
                    value={c}
                    min={50}
                    max={1500}
                    step={50}
                    onCommit={(n) => {
                      const cups = [...settings.cups];
                      cups[i] = n;
                      onChange({ cups });
                    }}
                  />
                ))}
          </div>
        </div>

        <h3 className="sheet-sub">Backup</h3>
        <p className="backup-note">Your history lives only on this device. Save a backup to move it or keep it safe.</p>
        <div className="backup-btns">
          <button className="ghost" onClick={doExport}>Export backup</button>
          <button className="ghost" onClick={() => fileRef.current?.click()}>Import backup</button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            doImport(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {backupMsg && <p className="hint">{backupMsg}</p>}

        {onReplayWalkthrough && (
          <button className="ghost" onClick={onReplayWalkthrough}>
            Replay walkthrough
          </button>
        )}

        <button
          className="danger"
          onClick={() => {
            if (confirm('Erase all your water history? Your coins and shop items go with it.')) onReset();
          }}
        >
          Reset history
        </button>
        <button className="primary" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
