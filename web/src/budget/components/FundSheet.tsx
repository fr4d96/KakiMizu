import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PanelSheet } from '../../components/PanelSheet';
import { amountText, fundError } from '../lib/plan';
import type { FundInput } from '../lib/store';
import type { Fund } from '../lib/types';
import { MAX_AMOUNT } from '../lib/util';

type Props = {
  open: boolean;
  onClose: () => void;
  /** The fund being edited, or null to record new funds. */
  fund: Fund | null;
  sample: boolean;
  /** Returns an error text when the save was refused (storage full or blocked). */
  onSave: (input: FundInput, wasEdit: boolean) => string | void;
};

/** Record or edit funds received (KakiBudget's `fundDialog`). */
export function FundSheet({ open, onClose, fund, sample, onSave }: Props) {
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [error, setError] = useState('');
  const saved = useRef(false);

  useEffect(() => {
    if (!open) return;
    setAmount(fund ? amountText(fund.amount) : '');
    setDesc(fund?.description ?? '');
    setError('');
    saved.current = false;
  }, [open, fund]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (saved.current) return;
    const bad = fundError(amount, desc);
    if (bad) { setError(bad); return; }
    const refused = onSave({ id: fund?.id, amount: Number(amount), description: desc }, !!fund);
    if (refused) setError(refused);
    else saved.current = true;
  };

  return (
    <PanelSheet open={open} onClose={onClose} label={fund ? 'Edit funds' : 'Add funds received'}>
      <form className="card panel b-entry" onSubmit={submit} autoComplete="off" noValidate>
        <div className="panel-head">
          <div>
            <p className="b-eyebrow">A LITTLE COMING IN</p>
            <h3>{fund ? 'Edit funds received' : 'Add funds received'}</h3>
          </div>
        </div>

        <label className="b-field" htmlFor="b-fund-amount">AMOUNT RECEIVED</label>
        <div className="b-amount">
          <span>RM</span>
          <input id="b-fund-amount" type="number" step="0.01" min="0" max={MAX_AMOUNT} inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Funds received in Malaysian Ringgit" />
        </div>

        <label className="b-field" htmlFor="b-fund-desc">Where did it come from?</label>
        <input id="b-fund-desc" className="b-input" type="text" maxLength={300} placeholder="A contribution, a gift, something you sold..." value={desc} onChange={(e) => setDesc(e.target.value)} />

        <p className="b-hint">This is an all-time record. It does not automatically increase your monthly limit.</p>
        {error && <p className="b-error" role="alert">{error}</p>}

        <div className="b-actions">
          <button type="submit" className="primary">{fund ? 'Save changes' : 'Save funds'}</button>
        </div>
        {sample && <p className="b-hint b-save-note">Sample mode. Your real data is untouched.</p>}
      </form>
    </PanelSheet>
  );
}
