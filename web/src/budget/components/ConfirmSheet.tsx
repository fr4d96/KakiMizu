import { PanelSheet } from '../../components/PanelSheet';

export type Confirm = { title: string; message: string; accept: string; /** Not destructive: no red button (Disconnect). */ calm?: boolean; onAccept: () => void };

type Props = { open: boolean; confirm: Confirm | null; onClose: () => void };

/** "Are you sure?" as a bottom sheet (KakiBudget's `confirmDialog`, destructive style). */
export function ConfirmSheet({ open, confirm, onClose }: Props) {
  return (
    <PanelSheet open={open} onClose={onClose} label={confirm?.title ?? 'Confirm'}>
      <section className="card panel b-entry">
        <div className="panel-head"><h3>{confirm?.title}</h3></div>
        <p className="b-confirm-text">{confirm?.message}</p>
        <div className="b-confirm-actions">
          <button className="b-btn" onClick={onClose}>Keep it</button>
          <button className={`b-btn${confirm?.calm ? '' : ' danger'}`} onClick={() => confirm?.onAccept()}>{confirm?.accept}</button>
        </div>
      </section>
    </PanelSheet>
  );
}
