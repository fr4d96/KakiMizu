import { useEffect, useId, useState } from 'react';
import type { HomeName } from '../lib/home';
import '../title-menu.css';

type Props = {
  /** Which home this title belongs to; it picks the word after "Kaki". */
  current: HomeName;
  /** One-line summaries for the two rows. */
  summaries?: Partial<Record<HomeName, string>>;
  onPick?: (home: HomeName) => void;
  /** Just switched here: the word after "Kaki" plays its arrival. */
  swapped?: boolean;
};

const WORD: Record<HomeName, string> = { mizu: 'Mizu', budget: 'Budget' };

/** "Kaki" + the home's name, as bubbly letters. It is a button that opens the home switcher. */
export function TitleMenu({ current, summaries, onPick, swapped }: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const word = WORD[current];
  const letters = [...`Kaki${word}`].map((c, i) => (
    <span
      key={i}
      aria-hidden="true"
      className={`${i < 4 ? 'kaki' : current === 'budget' ? 'budget' : 'mizu'}${swapped && i >= 4 ? ' swap-in' : ''}`}
      style={{ ['--i' as string]: i }}
    >
      {c}
    </span>
  ));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const rows: HomeName[] = ['mizu', 'budget'];
  return (
    <div className="title-menu">
      <h1 className="app-title">
        <button
          className="title-btn"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={id}
          aria-label={`Kaki${word}. Switch between KakiMizu and KakiBudget`}
          onClick={() => setOpen((o) => !o)}
        >
          {letters}
          <svg className={`title-chev${open ? ' up' : ''}`} viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </h1>
      {open && (
        <>
          <button className="title-scrim" aria-label="Close menu" tabIndex={-1} onClick={() => setOpen(false)} />
          <div className="title-pop" id={id} role="menu">
            {rows.map((h) => (
              <button
                key={h}
                role="menuitemradio"
                aria-checked={h === current}
                className={`title-row${h === current ? ' on' : ''}`}
                onClick={() => {
                  setOpen(false);
                  if (h !== current) onPick?.(h);
                }}
              >
                <span className="title-row-text">
                  <b>Kaki{WORD[h]}</b>
                  <small>{summaries?.[h] ?? ''}</small>
                </span>
                <span className="title-check" aria-hidden="true">{h === current ? '✓' : ''}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
