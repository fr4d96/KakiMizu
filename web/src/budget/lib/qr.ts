import type { QrSupport } from './sheet';
import type { QrCode } from './types';

/** Pure helpers for the payment QR codes (app.js: payDialog, qrFormDialog, qrViewDialog). */

/** "Auntie's (Kopitiam) nasi lemak" -> "AN": the monogram on a tile. */
export const qrInitials = (label: string): string =>
  label.replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0].toUpperCase()).join('') || 'QR';

/** Shrink to fit 1100px on the long side, never enlarge (app.js `readQrImage`). */
export function fitSize(width: number, height: number, max = 1100): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Form check (app.js `qrForm` submit): the label first, then the image. Returns the message, or ''. */
export function qrFormError(label: string, image: string | null): string {
  if (!label.trim()) return 'Give this QR code a label.';
  if (!image) return 'Choose the QR code image.';
  return '';
}

export function qrImageError(file: { type: string }): string {
  return file.type.startsWith('image/') ? '' : 'Choose an image file (a photo or screenshot of the QR code).';
}

/** "auntie-s-nasi-lemak-qr.jpg" */
export const qrFileName = (q: Pick<QrCode, 'label'>): string =>
  (q.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'qr-code') + '-qr.jpg';

/** The image bytes and file name for saving or sharing a code (the extension follows the image type). */
export function qrFileParts(q: QrCode): { name: string; type: string; bytes: Uint8Array<ArrayBuffer> } {
  const [meta, data] = q.image.split(',');
  const type = meta.slice(5, meta.indexOf(';'));
  const sub = type.split('/')[1];
  const bin = atob(data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { name: qrFileName(q).replace(/\.jpg$/, '.' + (sub === 'jpeg' ? 'jpg' : sub)), type, bytes };
}

export const qrHint = (canShare: boolean): string =>
  canShare
    ? 'Tap Save Image, then choose Touch ’n Go (or your bank app) to pay straight away, or Save Image to keep it.'
    : 'Save it, then choose it with your bank app’s "scan from gallery" option.';

export const qrSettingLabel = (count: number): string =>
  count ? `${count} saved · one tap away` : 'Your sellers’ DuitNow & TNG codes, one tap away';

/** "2 QR codes added, 1 updated." */
export const qrImportNote = (added: number, updated: number): string =>
  `${added} QR code${added === 1 ? '' : 's'} added${updated ? `, ${updated} updated` : ''}.`;

/** The line under the Pay sheet's codes: where they are kept. */
export function qrWhere(connected: boolean, support: QrSupport): string {
  if (!connected) return 'Saved on this device and in backups. Connect your Google Sheet to have them on your other devices too.';
  if (support === 'old') return 'Saved on this device only: update the Apps Script in your Google Sheet to keep QR codes there too.';
  return 'Saved on this device and in your Google Sheet, so your other devices get them too.';
}

/** Largest QR file KakiBudget will read. */
export const MAX_QR_FILE_BYTES = 20 * 1024 * 1024;
