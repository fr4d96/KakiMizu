import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PanelSheet } from '../../components/PanelSheet';
import type { ConnectCheck, Remote, SheetConfig, SheetSync, SyncSnapshot } from '../lib/sheet';
import { statusLong } from '../lib/sheet';
import type { Confirm } from './ConfirmSheet';

type Choice = Extract<ConnectCheck, { kind: 'choice' }>;

type Props = {
  open: boolean;
  onClose: () => void;
  sync: SheetSync;
  snap: SyncSnapshot;
  /** Saved data could not be read: connecting is off until it is fixed. */
  blocked: boolean;
  ask: (c: Confirm) => void;
  notify: (text: string) => void;
};

/** "Your Google Sheet": connect, choose a copy when both have data, sync now, disconnect (KakiBudget's `syncDialog`). */
export function SyncSheet({ open, onClose, sync, snap, blocked, ask, notify }: Props) {
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState<Choice | null>(null);
  const attempt = useRef(0);
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    attempt.current++; // closing (or opening) cancels any connection check still on its way
    if (!open) return;
    setUrl(sync.connection?.url ?? '');
    setKey(sync.connection?.key ?? '');
    setMsg('');
    setChoice(null);
    setBusy(false);
  }, [open, sync]);

  const edited = () => { attempt.current++; setChoice(null); setBusy(false); };

  const finish = (conf: SheetConfig, keep: 'sheet' | 'browser', remote?: Remote) => {
    const problem = sync.finishConnect(conf, keep, remote);
    if (problem) { setMsg(problem); return; }
    setChoice(null);
    onClose();
    notify('Your Sheet is connected. Budgets remain on this device.');
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (blocked || busy) return;
    const mine = ++attempt.current;
    setMsg('Checking your connection...');
    setBusy(true);
    setChoice(null);
    const check = await sync.inspect({ url, key });
    if (mine !== attempt.current || !openRef.current) return;
    setBusy(false);
    if (check.kind === 'error') setMsg(check.message);
    else if (check.kind === 'choice') { setMsg(''); setChoice(check); }
    else finish(check.conf, check.keep, check.remote);
  };

  const useSheet = () => {
    if (!choice) return;
    const c = choice;
    ask({
      title: 'Use the Sheet copy?',
      message: "This replaces this browser's expenses and funds with the Google Sheet copy. Local budgets are kept.",
      accept: 'Use Sheet data',
      onAccept: () => finish(c.conf, 'sheet', c.remote),
    });
  };
  const useDevice = () => {
    if (!choice) return;
    const c = choice;
    ask({
      title: 'Use this browser copy?',
      message: 'This replaces all expenses and funds in your Google Sheet with the copy on this device.',
      accept: 'Replace Sheet data',
      onAccept: () => finish(c.conf, 'browser'),
    });
  };
  const disconnect = () => {
    ask({
      title: 'Keep things on this device?',
      message: 'Disconnecting stops sync. Both copies stay where they are. Any unsent changes remain in this browser but will no longer be queued.',
      accept: 'Disconnect',
      calm: true,
      onAccept: () => {
        const problem = sync.disconnect();
        if (problem) { setMsg(problem); return; }
        onClose();
        notify('Disconnected. Your local records are still here.');
      },
    });
  };
  const syncNow = () => { onClose(); void sync.flush(); };

  const shown = blocked ? 'Saved data needs attention. Import a valid backup before connecting a Sheet.' : msg;

  return (
    <PanelSheet open={open} onClose={onClose} label="Your Google Sheet">
      <form className="card panel b-entry" onSubmit={submit} autoComplete="off" noValidate>
        <div className="panel-head">
          <div>
            <p className="b-eyebrow">KEEP THINGS TOGETHER</p>
            <h3>Your Google Sheet</h3>
          </div>
        </div>
        <p className="b-hint b-sync-status" role="status" aria-live="polite">{statusLong(snap)}</p>

        <label className="b-field" htmlFor="b-sync-url">Apps Script web app link</label>
        <input
          id="b-sync-url" className="b-input" type="url" inputMode="url" placeholder="https://script.google.com/macros/s/.../exec"
          autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
          value={url} onChange={(e) => { setUrl(e.target.value); edited(); }}
        />

        <label className="b-field" htmlFor="b-sync-key">Secret key</label>
        <input
          id="b-sync-key" className="b-input" type="password" placeholder="Your sheet's KakiBudget secret key"
          autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
          value={key} onChange={(e) => { setKey(e.target.value); edited(); }}
        />

        <p className="b-hint">The link and key stay on this device. Use your existing KakiBudget Apps Script deployment: same Sheet, same link, same key.</p>

        {choice && (
          <div className="b-sync-choice">
            <p>{choice.text}</p>
            <button type="button" className="b-btn" onClick={useSheet}>Use the Sheet&apos;s data</button>
            <button type="button" className="b-btn" onClick={useDevice}>Use this browser&apos;s data</button>
          </div>
        )}

        <p className="b-error b-sync-msg" role="status" aria-live="polite">{shown}</p>

        <div className="b-actions">
          <button type="submit" className="primary" disabled={blocked || busy}>{snap.connected ? 'Update connection' : 'Connect my Sheet'}</button>
        </div>
        {snap.connected && (
          <div className="b-sync-secondary">
            <button type="button" className="b-btn" onClick={syncNow}>Sync now</button>
            <button type="button" className="b-btn danger" onClick={disconnect}>Disconnect</button>
          </div>
        )}
      </form>
    </PanelSheet>
  );
}
