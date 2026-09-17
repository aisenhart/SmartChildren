import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { sortPaymentHistory } from "../../helpers/payments";
import styles from "../users/Users.module.css";

const DATE_PATTERN = /^\d{2}-\d{2}-\d{4}$/;
const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

function parseDateInput(value) {
  if (!DATE_PATTERN.test(value)) return null;

  const [month, day, year] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

function formatDateDisplay(dateStr) {
  if (!dateStr || dateStr === "—") return "—";
  const trimmed = String(dateStr).trim();

  if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(trimmed)) {
    const [month, day, year] = trimmed.split(/[-/]/);
    return Number(month) > 12 ? `${day}-${month}-${year}` : `${month}-${day}-${year}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split("-");
    return `${month}-${day}-${year}`;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const day = String(parsed.getDate()).padStart(2, "0");
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    return `${month}-${day}-${parsed.getFullYear()}`;
  }

  return trimmed;
}

export default function EditChildPaymentPage({ children = [], updateChildPaymentInfo }) {
  const { firstName, lastName } = useParams();
  const navigate = useNavigate();

  const child = children.find(
    (item) => item.firstName === firstName && item.lastName === lastName
  );

  const [paymentInfo, setPaymentInfo] = useState(() => ({
    dueOn: formatDateDisplay(child?.paymentInfo?.dueOn || ""),
    amountDue: child?.paymentInfo?.amountDue ?? 0,
  }));

  const [errors, setErrors] = useState({});

  const paymentHistory = useMemo(() => {
    return Array.isArray(child?.paymentInfo?.paymentHistory)
      ? sortPaymentHistory(child.paymentInfo.paymentHistory)
      : [];
  }, [child?.paymentInfo?.paymentHistory]);

  const totals = useMemo(() => {
    const totalPaid = paymentHistory.reduce((sum, entry) => sum + Number(entry.amountPaid || 0), 0);
    return {
      totalPaid,
      remainingBalance: Math.max(Number(paymentInfo.amountDue || 0) - totalPaid, 0),
    };
  }, [paymentHistory, paymentInfo.amountDue]);

  if (!child || child.isArchived) {
    return (
      <div className={`${styles.page} ${styles.profilePage}`}>
        <h1>Child not found</h1>
        <Link to="/staff/directory">Back to children</Link>
      </div>
    );
  }

  function validateField(name, value) {
    const trimmed = String(value).trim();
    if (name === "dueOn" && trimmed && (!DATE_PATTERN.test(trimmed) || parseDateInput(trimmed) === null)) {
      return "Use a valid date in the format MM-DD-YYYY.";
    }
    if (name === "amountDue" && (!MONEY_PATTERN.test(trimmed) || Number(trimmed) < 0)) {
      return "Enter a valid dollar amount (e.g. 150.00).";
    }
    return "";
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setPaymentInfo((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
  }

  function handleBlur(event) {
    const { name, value } = event.target;
    setErrors((current) => ({ ...current, [name]: validateField(name, value) }));
  }

  function handleSubmit(event) {
    event.preventDefault();

    const formErrors = {
      dueOn: validateField("dueOn", paymentInfo.dueOn),
      amountDue: validateField("amountDue", paymentInfo.amountDue),
    };

    setErrors(formErrors);
    if (Object.values(formErrors).some(Boolean)) return;

    const updatedPayload = {
      ...child.paymentInfo,
      dueOn: paymentInfo.dueOn,
      amountDue: Number(paymentInfo.amountDue || 0),
      balanceToBePaid: totals.remainingBalance,
    };

    updateChildPaymentInfo(child.firstName, child.lastName, updatedPayload);
    navigate(`/staff/directory/${encodeURIComponent(child.firstName)}/${encodeURIComponent(child.lastName)}`, {
      replace: true,
      state: { saved: true },
    });
  }

  const profilePath = `/staff/directory/${encodeURIComponent(child.firstName)}/${encodeURIComponent(child.lastName)}`;

  return (
    <div className={`${styles.page} ${styles.profilePage}`}>
      <Link to={profilePath}>Back to profile</Link>
      <h1>Edit payment information</h1>
      <p>Update the financial information for {child.firstName} {child.lastName}.</p>

      <form className={`${styles.panel} ${styles.form}`} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label htmlFor="dueOn">Due on*</label>
          <input
            id="dueOn"
            name="dueOn"
            type="text"
            value={paymentInfo.dueOn}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder="MM-DD-YYYY"
            aria-invalid={errors.dueOn ? "true" : "false"}
          />
          <p className={styles.fieldHint}>Use the format MM-DD-YYYY.</p>
          {errors.dueOn && <p className={styles.fieldError}>{errors.dueOn}</p>}
        </div>

        <div className={styles.field}>
          <label htmlFor="amountDue">Amount due ($)*</label>
          <input
            id="amountDue"
            name="amountDue"
            type="number"
            min="0"
            step="0.01"
            value={paymentInfo.amountDue}
            onChange={handleChange}
            onBlur={handleBlur}
            aria-invalid={errors.amountDue ? "true" : "false"}
          />
          {errors.amountDue && <p className={styles.fieldError}>{errors.amountDue}</p>}
        </div>

        <div className={styles.field}>
          <label htmlFor="amountPaid">Total amount paid</label>
          <input id="amountPaid" name="amountPaid" type="number" disabled value={totals.totalPaid} readOnly />
        </div>

        <div className={styles.field}>
          <label htmlFor="balanceToBePaid">Remaining balance owed</label>
          <input id="balanceToBePaid" name="balanceToBePaid" type="text" disabled value={`$${totals.remainingBalance.toFixed(2)}`} readOnly />
        </div>

        <div className={styles.field}>
          <label htmlFor="paidOn">Last payment date</label>
          <input id="paidOn" name="paidOn" type="text" disabled value={formatDateDisplay(child.paymentInfo?.paidOn)} readOnly />
        </div>

        <div className={styles.actions}>
          <button className={styles.saveButton} type="submit">Save payment information</button>
          <Link to={profilePath}>Cancel</Link>
        </div>
      </form>

      <section className={`${styles.panel} ${styles.form}`}>
        <h2>Payment history</h2>
        {paymentHistory.length === 0 ? (
          <p>No payment records have been added yet.</p>
        ) : (
          <table className={styles.table} aria-label="Payment history table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Paid by</th>
                <th scope="col">Amount paid</th>
                <th scope="col">Remaining balance</th>
              </tr>
            </thead>
            <tbody>
              {paymentHistory.map((entry, index) => (
                <tr key={`${entry.paymentId || entry.paidOn}-${entry.paidBy}-${index}`}>
                  <td>{formatDateDisplay(entry.paidOn || entry.date)}</td>
                  <td>{entry.paidBy || "—"}</td>
                  <td>{entry.amountPaid != null ? `$${Number(entry.amountPaid).toFixed(2)}` : "—"}</td>
                  <td>
                    {entry.balanceToBePaid != null
                      ? `$${Number(entry.balanceToBePaid).toFixed(2)}`
                      : entry.remainingBalance != null
                        ? `$${Number(entry.remainingBalance).toFixed(2)}`
                        : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
