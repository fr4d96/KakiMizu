import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PanelSheet } from '../../components/PanelSheet';
import { canShareFiles, readQrImage } from '../files';
import { qrFormError, qrHint, qrImageError, qrInitials } from '../lib/qr';
import type { QrCode } from '../lib/types';
import { qrTone } from '../format';

type PayProps = { open: boolean; onClose: () => void; codes: QrCode[]; onOpen: (id: string) => void; onEdit: (id: string) => void; onAdd: () => void };

/** "Pay a seller": every saved code, one tap to show it large (app.js `payDialog`). */
export function PaySheet({ open, onClose, codes, onOpen, onEdit, onAdd }: PayProps) {
  return (
    <PanelSheet open={open} onClose={onClose} label="Payment QR codes">
      <section className="card panel b-entry">
        <div className="panel-head">
          <div>
            <p className="b-eyebrow">SCAN TO PAY</p>
            <h3>Pay a seller</h3>
          </div>
        </div>
        {codes.length ? (
          <div className="b-qr-grid">
            {codes.map((q) => (
              <div className="b-qr-card" key={q.id}>
                <button className="b-qr-main" onClick={() => onOpen(q.id)} aria-label={`Show QR code for ${q.label}`}>
                  <span className="b-qr-thumb"><img src={q.image} alt="" /></span>
                  <b>{q.label}</b>
                  {q.note && <small>{q.note}</small>}
                </button>
                <button className="b-qr-edit" onClick={() => onEdit(q.id)} aria-label={`Edit ${q.label}`}>✎</button>
              </div>
            ))}
          </div>
        ) : (
          <div className="b-empty-box">
            <p><b>No QR codes yet.</b></p>
            <p>Add the DuitNow or Touch ’n Go QR codes you pay most often. They will be one tap away.</p>
          </div>
        )}
        <button type="button" className="b-btn b-qr-add" onClick={onAdd}>＋ Add a QR code</button>
        <p className="b-hint">Saved in this browser and included in backups. Not sent to your Google Sheet.</p>
      </section>
    </PanelSheet>
  );
}

type ViewProps = { open: boolean; onClose: () => void; code: QrCode | null; onSave: (q: QrCode) => void; onLog: (q: QrCode) => void; onEdit: (q: QrCode) => void };

/** One code, large, with Save Image, Log this order and Edit (app.js `qrViewDialog`). */
export function QrViewSheet({ open, onClose, code, onSave, onLog, onEdit }: ViewProps) {
  // Keep showing the last code while the sheet slides away.
  const [shown, setShown] = useState<QrCode | null>(code);
  useEffect(() => { if (code) setShown(code); }, [code]);
  const q = code ?? shown;
  return (
    <PanelSheet open={open} onClose={onClose} label={q ? `QR code for ${q.label}` : 'QR code'}>
      <section className="card panel b-entry">
        <div className="panel-head">
          <div>
            <p className="b-eyebrow">{q?.note ? q.note.toUpperCase() : 'SCAN TO PAY'}</p>
            <h3>{q?.label ?? 'QR code'}</h3>
          </div>
        </div>
        {q && <div className="b-qr-stage"><img src={q.image} alt={`Payment QR code for ${q.label}`} /></div>}
        <p className="b-hint b-qr-hint">{qrHint(canShareFiles())}</p>
        <div className="b-actions"><button type="button" className="primary" onClick={() => q && onSave(q)}>⬇ Save Image</button></div>
        <div className="b-qr-actions">
          <button type="button" className="b-btn" onClick={() => q && onLog(q)}>🧾 Log this order</button>
          <button type="button" className="b-btn" onClick={() => q && onEdit(q)}>✎ Edit</button>
        </div>
      </section>
    </PanelSheet>
  );
}

type FormProps = {
  open: boolean;
  onClose: () => void;
  /** The code being edited, or null to add one. */
  code: QrCode | null;
  /** Fails with a message when browser storage is full. */
  onSave: (input: { id?: string; label: string; note: string; image: string }) => string;
  onDelete: (q: QrCode) => void;
};

/** Add or edit a code: label, note, image from the photos (app.js `qrFormDialog`). */
export function QrFormSheet({ open, onClose, code, onSave, onDelete }: FormProps) {
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setLabel(code?.label ?? '');
    setNote(code?.note ?? '');
    setImage(code?.image ?? null);
    setError('');
  }, [open, code]);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    const bad = qrImageError(f);
    if (bad) { setError(bad); return; }
    try { setImage(await readQrImage(f)); setError(''); } catch (e) { setError((e as Error).message); }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const bad = qrFormError(label, image);
    if (bad) { setError(bad); return; }
    const failed = onSave({ id: code?.id, label: label.trim(), note: note.trim(), image: image! });
    if (failed) setError(failed);
  };

  return (
    <PanelSheet open={open} onClose={onClose} label={code ? 'Edit QR code' : 'Add a QR code'}>
      <form className="card panel b-entry" onSubmit={submit} autoComplete="off" noValidate>
        <div className="panel-head">
          <div>
            <p className="b-eyebrow">KEEP IT HANDY</p>
            <h3>{code ? 'Edit QR code' : 'Add a QR code'}</h3>
          </div>
        </div>
        <label className="b-field" htmlFor="b-qr-label">Label</label>
        <input id="b-qr-label" className="b-input" maxLength={60} placeholder="Auntie's nasi lemak, Lunch boxes..." value={label} onChange={(e) => setLabel(e.target.value)} />
        <label className="b-field" htmlFor="b-qr-note">A little note <span>(optional)</span></label>
        <input id="b-qr-note" className="b-input" maxLength={120} placeholder="Breakfast, order by WhatsApp before 9am..." value={note} onChange={(e) => setNote(e.target.value)} />
        <p className="b-field" id="b-qr-image-label">QR code image</p>
        <div className="b-qr-picker">
          {image && <img src={image} alt="Preview of the chosen QR code" />}
          <button type="button" className="b-btn" onClick={() => file.current?.click()} aria-describedby="b-qr-image-label">⬆ {image ? 'Choose a different image' : 'Choose from photos'}</button>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void pick(f); }} />
        </div>
        {error && <p className="b-error" role="alert">{error}</p>}
        <div className="b-actions">
          {code && <button type="button" className="b-trash" aria-label="Delete this QR code" onClick={() => onDelete(code)}>🗑</button>}
          <button type="submit" className="primary">✓ Save QR code</button>
        </div>
      </form>
    </PanelSheet>
  );
}
