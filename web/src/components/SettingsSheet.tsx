import { useRef, useState } from 'react';
import type { Settings } from '../lib/store';
import { applyBackup, exportBackup, readBackup } from '../lib/backup';
import { isIOS, isStandalone, isTauri, sendTest } from '../lib/reminders';

type Props = {
  open: boolean;
  settings: Settings;
  onClose: () => void;
  onChange: (patch: Partial<Settings>) => void;
  onToggleRemind: (on: boolean) => Promise<string | null>;
  onReset: () => void;
};

export function SettingsSheet({ open, settings, onClose, onChange, onToggleRemind, onReset }: Props) {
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
      setBackupMsg('Welcome back! Mizu remembers everything 💙');
    } catch (e) {
      setBackupMsg((e as Error).message);
    }
  };

  const toggle = async () => {
    setBusy(true);
    setMsg(await onToggleRemind(!settings.remind));
    setBusy(false);
  };

  const test = async () => {
    const ok = await sendTest();
    setMsg(ok ? 'Test sent — check your notifications.' : 'Could not reach the server.');
  };

  return (
    <div className={`sheet-wrap ${open ? 'open' : ''}`} aria-hidden={!open}>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label="Settings">
        <div className="sheet-handle" />
        <h2>Settings</h2>

        <div className="row">
          <label>Daily goal</label>
          <div className="stepper">
            <button onClick={() => onChange({ goal: Math.max(500, settings.goal - 100) })} aria-label="Decrease goal">−</button>
            <strong>{settings.goal.toLocaleString()} ml</strong>
            <button onClick={() => onChange({ goal: Math.min(6000, settings.goal + 100) })} aria-label="Increase goal">+</button>
          </div>
        </div>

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
          <label>Quick sizes</label>
          <div className="cups-edit">
            {settings.cups.map((c, i) => (
              <input
                key={i}
                type="number"
                min={50}
                max={1500}
                step={50}
                value={c}
                onChange={(e) => {
                  const cups = [...settings.cups];
                  cups[i] = Math.max(50, Math.min(1500, Number(e.target.value) || 50));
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

        <button
          className="danger"
          onClick={() => {
            if (confirm('Erase all your water history?')) onReset();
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
