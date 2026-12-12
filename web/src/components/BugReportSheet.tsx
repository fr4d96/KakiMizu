import { useEffect, useState } from 'react';
import { PanelSheet } from './PanelSheet';
import { version } from '../../package.json';

/** Where bug reports are emailed. Empty falls back to the share sheet / clipboard. */
export const BUG_REPORT_EMAIL = 'kakinotes811@gmail.com';
const SUBJECT = 'KakiHome bug report';

function buildReport(description: string): string {
  return [
    description.trim(),
    '',
    '---',
    `App version: ${version}`,
    `User agent: ${navigator.userAgent}`,
    `Screen: ${window.screen.width}x${window.screen.height} @${window.devicePixelRatio}x (viewport ${window.innerWidth}x${window.innerHeight})`,
    `Time: ${new Date().toISOString()}`,
  ].join('\n');
}

export function BugReportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (open) setMsg(null);
  }, [open]);

  const send = async () => {
    if (!text.trim()) return;
    const report = buildReport(text);
    if (BUG_REPORT_EMAIL) {
      window.location.href = `mailto:${BUG_REPORT_EMAIL}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(report)}`;
      setText('');
      onClose();
      return;
    }
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: SUBJECT, text: report });
        setText('');
        onClose();
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // user dismissed the share sheet
    }
    try {
      await navigator.clipboard.writeText(report);
      setMsg('Copied — paste it to the developer');
    } catch {
      setMsg('Could not share or copy the report.');
    }
  };

  return (
    <PanelSheet open={open} onClose={onClose} label="Report a bug">
      <section className="card panel bug-sheet">
        <div className="panel-head">
          <h3>🐞 Report a bug</h3>
        </div>
        <label htmlFor="bug-text" className="bug-label">What went wrong?</label>
        <textarea id="bug-text" value={text} maxLength={2000} placeholder="e.g. The orb didn’t fill after I tapped +5 sips" onChange={(e) => setText(e.target.value)} />
        <p className="bug-note">{msg ?? 'Your app version and device info are added automatically.'}</p>
        <button className="primary" onClick={send} disabled={!text.trim()}>
          Send report
        </button>
      </section>
    </PanelSheet>
  );
}
