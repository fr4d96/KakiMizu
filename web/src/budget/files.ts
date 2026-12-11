import { fitSize, qrFileParts } from './lib/qr';
import type { QrCode } from './lib/types';

/** Browser-only file helpers for the More page (app.js `download`, `readQrImage`, `saveQrToPhone`). */

function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Save a text file. Where the browser can share files (the iPhone Home Screen app) the share sheet opens, as
 * `lib/backup.ts` does for water; otherwise it downloads. CSV is always downloaded: a spreadsheet file belongs in Files.
 */
export async function saveTextFile(name: string, text: string, type: string, share = true): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = new Blob([text], { type });
  if (share) {
    try {
      const file = new File([blob], name, { type: type.split(';')[0] });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: name });
        return 'shared';
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
      // otherwise fall through to a plain download
    }
  }
  downloadBlob(name, blob);
  return 'downloaded';
}

export function canShareFiles(): boolean {
  try { return !!navigator.canShare && navigator.canShare({ files: [new File([''], 'qr.jpg', { type: 'image/jpeg' })] }); } catch { return false; }
}

/** Save the code's image: the share sheet when it can (so the bank app can be picked), else a download. */
export async function saveQrImage(q: QrCode): Promise<'shared' | 'downloaded' | 'cancelled' | 'failed'> {
  const { name, type, bytes } = qrFileParts(q);
  const file = new File([bytes], name, { type });
  if (canShareFiles()) {
    try { await navigator.share({ files: [file] }); return 'shared'; }
    catch (e) { return (e as Error).name === 'AbortError' ? 'cancelled' : 'failed'; }
  }
  downloadBlob(name, file);
  return 'downloaded';
}

/** Re-encode a photo to a modest JPEG so a handful of codes fit comfortably in browser storage (app.js). */
export function readQrImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const { width, height } = fitSize(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) { URL.revokeObjectURL(url); reject(new Error('This image could not be opened. Try a screenshot of the QR code instead.')); return; }
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image could not be opened. Try a screenshot of the QR code instead.')); };
    img.src = url;
  });
}
