import { useEffect, useRef, useState } from "react";
import { authorizedCaretakers, formatDOB } from "../helpers/attendance";
import styles from "./AttendanceDialog.module.css";

export default function AttendanceDialog({ child, action, date, onRecord, onClose, onSuccess }) {
  const dialogRef = useRef(null);
  const selectRef = useRef(null);
  const [caretakerName, setCaretakerName] = useState("");
  const [error, setError] = useState("");
  const caretakers = authorizedCaretakers(child);
  const name = `${child.firstName} ${child.lastName}`;
  const verb = action === "in" ? "Check in" : "Check out";

  useEffect(() => {
    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previousFocus?.isConnected) previousFocus.focus();
      else document.getElementById("attendance-search")?.focus();
    };
  }, []);

  function keepFocusInside(event) {
    if (event.key !== "Tab") return;
    const controls = [...dialogRef.current.querySelectorAll("select, button:not(:disabled)")];
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function submit(event) {
    event.preventDefault();
    if (!caretakerName) {
      setError("Select an authorized caretaker.");
      selectRef.current?.focus();
      return;
    }
    const caretaker = caretakers.find((person) => `${person.firstName} ${person.lastName}` === caretakerName);
    try {
      onRecord({
        firstName: child.firstName,
        lastName: child.lastName,
        dob: child.dob,
        caretaker,
        action,
        date,
      });
      onSuccess(`${name} was checked ${action === "in" ? "in" : "out"} successfully.`);
      onClose();
    } catch (saveError) {
      setError(saveError.message);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="attendance-dialog-title"
      aria-describedby="attendance-dialog-description"
      onKeyDown={keepFocusInside}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <form onSubmit={submit} noValidate>
        <h2 id="attendance-dialog-title">{verb} {name}</h2>
        <p className={styles.dob}>DOB: {formatDOB(child.dob)}</p>
        <p id="attendance-dialog-description">
          Select the authorized caretaker {action === "in" ? "dropping off" : "picking up"} this child.
          The current date and time will be recorded when you confirm.
        </p>
        <label htmlFor="attendance-caretaker">{action === "in" ? "Dropped off by" : "Picked up by"}</label>
        <select
          ref={selectRef}
          id="attendance-caretaker"
          autoFocus
          required
          value={caretakerName}
          onChange={(event) => { setCaretakerName(event.target.value); setError(""); }}
          aria-invalid={Boolean(error && !caretakerName)}
          aria-describedby={error ? "attendance-dialog-error" : undefined}
        >
          <option value="">Select a caretaker</option>
          {caretakers.map((person) => (
            <option key={`${person.firstName} ${person.lastName}`} value={`${person.firstName} ${person.lastName}`}>
              {person.firstName} {person.lastName}{person.relationship ? ` — ${person.relationship}` : ""}
            </option>
          ))}
        </select>
        {error && <p id="attendance-dialog-error" className={styles.error} role="alert">{error}</p>}
        <div className={styles.actions}>
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="submit" className={styles.confirm}>{verb}</button>
        </div>
      </form>
    </dialog>
  );
}
