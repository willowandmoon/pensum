"use client";

import { useEffect, useId, useRef } from "react";

type Props = {
  title: string;
  message: string;
  action: string;
  onDismiss: () => void;
  onConfirm: () => void;
};

export default function ConfirmDialog({title, message, action, onDismiss, onConfirm}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} aria-describedby={id+"-body"} onCancel={onDismiss}
      className="m-auto w-[min(92vw,390px)] rounded-3xl border-[2.5px] border-ink bg-cream p-6 text-ink shadow-hard backdrop:bg-ink/40">
      <h2 id={id} className="font-display text-xl font-bold">{title}</h2>
      <p id={id+"-body"} className="my-4 break-words text-sm font-semibold">{message}</p>
      <div className="flex flex-wrap justify-end gap-3 text-sm font-bold">
        <button type="button" onClick={onDismiss} className="rounded-xl border-2 border-ink px-4 py-2">Volver</button>
        <button type="button" onClick={onConfirm}
          className="rounded-xl border-2 border-ink bg-red-700 px-4 py-2 text-white shadow-hard-sm">{action}</button>
      </div>
    </dialog>
  );
}
