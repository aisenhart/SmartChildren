import { Fragment, useState } from "react";
import { formatBillingDate } from "../helpers/payments";
import styles from "./PaymentReceipts.module.css";

function receiptDate(value) {
  const date = formatBillingDate(value);
  const time = value.split(/[ T]/)[1];
  return time && !/^00:00:00(?:\.0+)?$/.test(time) ? `${date} · ${time}` : date;
}

export default function PaymentReceipts({ bills, saveBill }) {
  const [selected, setSelected] = useState(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const receipts = bills.flatMap((bill) => bill.paymentEvents.map((receipt) => ({ bill, receipt })))
    .sort((a, b) => b.receipt.paidOn.localeCompare(a.receipt.paidOn));
  const columnCount = saveBill ? 5 : 4;

  function startCorrection(bill, receipt) {
    setSelected({ bill, receipt });
    setAmount(String(receipt.amountPaid));
    setReason("");
    setNotice("");
    setError("");
  }

  async function correct(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    const { bill, receipt } = selected;
    try {
      const path = "/" + encodeURIComponent(bill.paymentId) + "/payments/" + encodeURIComponent(receipt.paidOn) + "/corrections";
      await saveBill(path, "POST", { expectedAmountPaid: receipt.amountPaid, correctedAmount: amount, reason });
      setSelected(null);
      setNotice("Receipt correction recorded.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!receipts.length) return <p>No payments recorded.</p>;

  return <div className={styles.history}>
    {notice && <p role="status">{notice}</p>}
    <table className={styles.table} aria-label="Payment receipts">
      <thead>
        <tr>
          <th scope="col">Paid on</th>
          <th scope="col">Paid by</th>
          <th scope="col">Bill due</th>
          <th scope="col" className={styles.amount}>Amount paid</th>
          {saveBill && <th scope="col" className={styles.action}>Action</th>}
        </tr>
      </thead>
      <tbody>
        {receipts.map(({ bill, receipt }) => {
          const editing = selected?.bill.paymentId === bill.paymentId && selected.receipt.paidOn === receipt.paidOn;
          const corrections = receipt.adjustments;
          return <Fragment key={JSON.stringify([bill.paymentId, receipt.paidOn])}>
            <tr className={styles.receipt}>
              <td><span className={styles.mobileLabel} aria-hidden="true">Paid on</span>
                <time dateTime={receipt.paidOn.replace(" ", "T")}>{receiptDate(receipt.paidOn)}</time>
              </td>
              <td><span className={styles.mobileLabel} aria-hidden="true">Paid by</span>{receipt.paidBy}</td>
              <td><span className={styles.mobileLabel} aria-hidden="true">Bill due</span>
                <time dateTime={bill.dueOn}>{formatBillingDate(bill.dueOn)}</time>
              </td>
              <td className={styles.amount}>
                <span className={styles.mobileLabel} aria-hidden="true">Amount paid</span>
                <strong>${receipt.amountPaid.toFixed(2)}</strong>
                {corrections.length > 0 && <small>Originally ${receipt.recordedAmount.toFixed(2)}</small>}
              </td>
              {saveBill && <td className={styles.action}>
                <button type="button" disabled={saving} aria-expanded={editing}
                  onClick={() => editing ? setSelected(null) : startCorrection(bill, receipt)}>Correct receipt</button>
              </td>}
            </tr>
            {corrections.length > 0 && <tr className={styles.detailRow}>
              <td colSpan={columnCount}>
                <details>
                  <summary>{corrections.length} {corrections.length === 1 ? "correction" : "corrections"}</summary>
                  <ul className={styles.corrections}>
                    {corrections.map((entry) => <li key={entry.adjustedOn}>
                      <strong>{entry.amountDelta < 0 ? "−" : "+"}${Math.abs(entry.amountDelta).toFixed(2)}</strong>
                      {" · "}{receiptDate(entry.adjustedOn)}
                      {entry.staffUsername && <span> · {entry.staffUsername}</span>}
                      {entry.reason && <p>{entry.reason}</p>}
                    </li>)}
                  </ul>
                </details>
              </td>
            </tr>}
            {editing && <tr className={styles.detailRow}>
              <td colSpan={columnCount}>
                <form className={styles.correctionForm} onSubmit={correct}>
                  <h3>Correct payment from {receiptDate(receipt.paidOn)}</h3>
                  <div className={styles.fields}>
                    <label>Corrected receipt total ($)
                      <input autoFocus required type="number" min="0" max="9999999999.99" step="0.01"
                        value={amount} onChange={(event) => setAmount(event.target.value)} />
                    </label>
                    <label>Reason for correction
                      <input required maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} />
                    </label>
                  </div>
                  {error && <p role="alert">{error}</p>}
                  <div className={styles.controls}>
                    <button type="submit" disabled={saving}>Record correction</button>
                    <button type="button" disabled={saving} onClick={() => setSelected(null)}>Cancel</button>
                  </div>
                </form>
              </td>
            </tr>}
          </Fragment>;
        })}
      </tbody>
    </table>
  </div>;
}
