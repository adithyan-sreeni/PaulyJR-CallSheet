import { useEffect, useRef, useState } from "react";

export function ConfirmRemoval({
  title,
  detail,
  confirm,
  close,
}: {
  title: string;
  detail?: string;
  confirm: () => Promise<void>;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  async function submit() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await confirm();
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Removal failed. Try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="day-dialog noprint"
      aria-labelledby="removal-title"
      aria-describedby={detail ? "removal-detail" : undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (!submitting.current) close();
      }}
    >
      <header>
        <h2 id="removal-title">{title}?</h2>
      </header>
      <div className="confirm-removal">
        {detail && <p id="removal-detail">{detail}</p>}
        {error && (
          <p className="notice" role="alert">{error}</p>
        )}
        <div className="buttons">
          <button type="button" autoFocus disabled={busy} onClick={close}>
            Cancel
          </button>
          <button type="button" className="dark" disabled={busy} onClick={submit}>
            {busy ? "Removing…" : title}
          </button>
        </div>
      </div>
    </dialog>
  );
}
