import { useEffect, useId, useRef } from 'react';

interface Props {
  title: string;
  text: string;
  confirm: string;
  cancel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** A question before something is lost. The safe answer has the focus; Escape means the safe answer too. */
export function ConfirmDialog({ title, text, confirm, cancel, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <h2 id={id}>{title}</h2>
      <p>{text}</p>
      <div className="actions">
        <button type="button" className="quiet" autoFocus onClick={onCancel}>{cancel}</button>
        <button type="button" className="danger" onClick={onConfirm}>{confirm}</button>
      </div>
    </dialog>
  );
}
