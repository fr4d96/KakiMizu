import { describe, expect, it } from 'vitest';
import { fitSize, MAX_QR_FILE_BYTES, qrFileName, qrFileParts, qrFormError, qrImageError, qrImportNote, qrInitials, qrSettingLabel, qrWhere } from './qr';
import { cleanQrCodes, mergeQr } from './backup';
import { actions, budgetReducer, initialState } from './store';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('qr helpers', () => {
  it('makes monograms like app.js', () => {
    expect(qrInitials('Auntie nasi lemak')).toBe('AN');
    expect(qrInitials('Pasar (Kopitiam)')).toBe('P');
    expect(qrInitials('  ')).toBe('QR');
    expect(qrInitials('谢 记')).toBe('谢记');
  });
  it('shrinks big images only', () => {
    expect(fitSize(2200, 1100)).toEqual({ width: 1100, height: 550 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
  it('checks the form in app.js order', () => {
    expect(qrFormError('', null)).toBe('Give this QR code a label.');
    expect(qrFormError('A', null)).toBe('Choose the QR code image.');
    expect(qrFormError(' A ', PNG)).toBe('');
    expect(qrImageError({ type: 'application/pdf' })).toMatch(/Choose an image file/);
    expect(qrImageError({ type: 'image/heic' })).toBe('');
  });
  it('names files from the label and the image type', () => {
    expect(qrFileName({ label: "Auntie's Nasi Lemak!" })).toBe('auntie-s-nasi-lemak-qr.jpg');
    expect(qrFileName({ label: '谢' })).toBe('qr-code-qr.jpg');
    const p = qrFileParts({ id: '1', label: 'Stall', note: '', image: PNG });
    expect(p.name).toBe('stall-qr.png');
    expect(p.type).toBe('image/png');
    expect(p.bytes[0]).toBe(0x89);
    expect(qrFileParts({ id: '1', label: 'Stall', note: '', image: 'data:image/jpeg;base64,/9j/4AAQ' }).name).toBe('stall-qr.jpg');
  });
  it('words counts and imports', () => {
    expect(qrSettingLabel(0)).toMatch(/one tap away/);
    expect(qrSettingLabel(3)).toBe('3 saved · one tap away');
    expect(qrImportNote(1, 0)).toBe('1 QR code added.');
    expect(qrImportNote(2, 1)).toBe('2 QR codes added, 1 updated.');
    expect(MAX_QR_FILE_BYTES).toBe(20971520);
  });
  it('reads a QR file or a backup, merges by id, never removes', () => {
    const file = { app: 'kakibudget', kind: 'qr-codes', version: 1, qrCodes: [{ id: 'a', label: 'A', image: PNG }, { id: 'b', label: '', image: PNG }, { id: 'c', label: 'C', image: 'http://x' }] };
    const incoming = cleanQrCodes(file);
    expect(incoming.map((q) => q.id)).toEqual(['a']);
    const base = [{ id: 'z', label: 'Z', note: '', image: PNG }, { id: 'a', label: 'old', note: '', image: PNG }];
    const m = mergeQr(base, incoming);
    expect(m.added).toBe(0); expect(m.updated).toBe(1);
    expect(m.next.map((q) => q.label)).toEqual(['Z', 'A']);
  });
  it('adds, edits and deletes through the store', () => {
    let s = initialState();
    s = budgetReducer(s, actions.putQr({ label: '  Stall  ', note: ' n ', image: PNG }));
    expect(s.qr).toHaveLength(1);
    expect(s.qr[0].label).toBe('Stall');
    const id = s.qr[0].id;
    s = budgetReducer(s, actions.putQr({ id, label: 'Stall 2', note: '', image: PNG }));
    expect(s.qr).toHaveLength(1);
    expect(s.qr[0].label).toBe('Stall 2');
    s = budgetReducer(s, actions.delQr(id));
    expect(s.qr).toEqual([]);
  });
});

describe('qrWhere', () => {
  it('says where the codes are kept: here only, here and the Sheet, or here until the script is updated', () => {
    expect(qrWhere(false, 'unknown')).toMatch(/^Saved on this device and in backups\. Connect your Google Sheet/);
    expect(qrWhere(true, 'on')).toBe('Saved on this device and in your Google Sheet, so your other devices get them too.');
    expect(qrWhere(true, 'unknown')).toMatch(/in your Google Sheet/);
    expect(qrWhere(true, 'old')).toMatch(/^Saved on this device only: update the Apps Script/);
  });
});
