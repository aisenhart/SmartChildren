import { useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { sortPaymentHistory } from "../../helpers/payments";
import styles from "../users/Users.module.css";

const DATE_PATTERN = /^\d{2}-\d{2}-\d{4}$/;
const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

function formatDateForInput(date = new Date()) {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${month}-${day}-${year}`;
}

function parseDateInput(value) {
  if (!DATE_PATTERN.test(value)) {
    return null;
  }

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
    const year = parsed.getFullYear();
    return `${month}-${day}-${year}`;
  }

  return trimmed;
}

export default function ChildrenProfilePage({ children = [], addChildPaymentRecord }) {
    const { firstName, lastName } = useParams();
    const location = useLocation();
    const child = children.find(
        (item) => item.firstName === firstName && item.lastName === lastName
    );
    const [newPayment, setNewPayment] = useState({
        date: formatDateForInput(),
        paidBy: "",
        amountPaid: "",
    });
    const [paymentErrors, setPaymentErrors] = useState({});
    const [paymentSuccess, setPaymentSuccess] = useState("");

    const paymentHistory = Array.isArray(child?.paymentInfo?.paymentHistory)
        ? sortPaymentHistory(child.paymentInfo.paymentHistory)
        : [];

    const totalPaid = useMemo(
        () => paymentHistory.reduce((sum, entry) => sum + Number(entry.amountPaid || 0), 0),
        [paymentHistory]
    );

    const remainingBalance = useMemo(
        () => Math.max(Number(child?.paymentInfo?.amountDue || 0) - totalPaid, 0),
        [child, totalPaid]
    );

    if (!child || child.isArchived) {
        return (
            <div className={`${styles.page} ${styles.profilePage}`}>
                <h1>Child not found</h1>
                <Link to="/staff/directory">Back to children</Link>
            </div>
        );
    }

    const fullName = `${child.firstName} ${child.lastName}`.trim();
    const caretaker = child.primaryCaretaker || {};
    const caretakerName = caretaker.fullName || [caretaker.firstName, caretaker.lastName]
        .filter(Boolean)
        .join(" ");
    const additionalCaretakers = Array.isArray(child.additionalCaretakers)
        ? child.additionalCaretakers
        : [];
    const caretakerNames = [caretaker, ...additionalCaretakers]
        .map((person) => (person.fullName || [person.firstName, person.lastName].filter(Boolean).join(" ")).trim())
        .filter(Boolean);

    function validatePaymentField(field, value) {
        const trimmedValue = value.trim();

        if (field === "date" && (!DATE_PATTERN.test(trimmedValue) || parseDateInput(trimmedValue) === null)) {
            return "Use a valid date in the format MM-DD-YYYY.";
        }
        if (field === "paidBy" && !caretakerNames.includes(trimmedValue)) {
            return "Select one of this child's caretakers.";
        }
        if (field === "amountPaid") {
            const amountPaid = Number(trimmedValue);
            if (!MONEY_PATTERN.test(trimmedValue) || !Number.isFinite(amountPaid) || amountPaid <= 0) {
                return "Enter a valid dollar amount";
            }
            if (amountPaid > remainingBalance) {
                return "The amount paid cannot exceed the remaining balance owed.";
            }
        }

        return "";
    }

    function handleNewPaymentChange(event) {
        const { name, value } = event.target;
        setPaymentSuccess("");
        setNewPayment((current) => ({
            ...current,
            [name]: value,
        }));
        setPaymentErrors((current) => ({ ...current, [name]: "", submit: "" }));
    }

    function handlePaymentBlur(event) {
        const { name, value } = event.target;
        setPaymentErrors((current) => ({
            ...current,
            [name]: validatePaymentField(name, value),
        }));
    }

    function handleAddPayment(event) {
        event.preventDefault();
        setPaymentSuccess("");
        const nextErrors = {
            date: validatePaymentField("date", newPayment.date),
            paidBy: validatePaymentField("paidBy", newPayment.paidBy),
            amountPaid: validatePaymentField("amountPaid", newPayment.amountPaid),
        };
        setPaymentErrors(nextErrors);

        if (Object.values(nextErrors).some(Boolean)) {
            return;
        }

        const trimmedDate = newPayment.date.trim();
        const trimmedPaidBy = newPayment.paidBy.trim();
        const amountPaid = Number(newPayment.amountPaid.trim());

        try {
            addChildPaymentRecord(child.firstName, child.lastName, {
                paidOn: trimmedDate,
                paidBy: trimmedPaidBy,
                amountPaid,
            });
        } catch {
            setPaymentErrors({ submit: "Payment could not be saved. Please try again." });
            return;
        }

        setNewPayment({
            date: formatDateForInput(),
            paidBy: "",
            amountPaid: "",
        });
        setPaymentErrors({});
        setPaymentSuccess("Payment record added successfully.");
    }

    const projectedRemaining = Number(newPayment.amountPaid || 0)
        ? Math.max(Number(child.paymentInfo?.amountDue || 0) - (totalPaid + Number(newPayment.amountPaid || 0)), 0)
        : remainingBalance;

    return (
        <div className={`${styles.page} ${styles.profilePage}`}>
            <Link to="/staff/directory">Back to children</Link>
            <h1>{fullName}</h1>

            {location.state?.saved && (
                <p className={styles.success} role="status">Payment information saved.</p>
            )}

            <section className={`${styles.panel} ${styles.profilePanel}`}>
                <h2>Profile Details</h2>
                <div className={styles.detailsLayout}>
                    <dl className={styles.details}>
                        <dt>First name</dt>
                        <dd>{child.firstName || "—"}</dd>
                        <dt>Last name</dt>
                        <dd>{child.lastName || "—"}</dd>
                        <dt>Date of birth</dt>
                        <dd>{formatDateDisplay(child.dob || child.dateOfBirth)}</dd>
                        <dt>Primary caretaker</dt>
                        <dd>{caretakerName || child.primaryCaretakerName || "—"}</dd>
                        <dt>Email</dt>
                        <dd>{caretaker.email || "—"}</dd>
                        <dt>Phone</dt>
                        <dd>{caretaker.phone || "—"}</dd>
                        <dt>Mailing address</dt>
                        <dd>{caretaker.mailingAddress || "—"}</dd>
                        <dt>Additional caretakers</dt>
                        <dd>
                            {additionalCaretakers.length > 0 ? (
                                <div>
                                    {additionalCaretakers.map((person, index) => {
                                        const personName = person.fullName || [person.firstName, person.lastName]
                                            .filter(Boolean)
                                            .join(" ") || "Unnamed caretaker";
                                        const relationship = person.relationship ? ` (${person.relationship})` : "";

                                        return (
                                            <div key={`${personName}-${index}`} style={{ marginBottom: index < additionalCaretakers.length - 1 ? "12px" : 0 }}>
                                                <strong>{personName}{relationship}</strong>
                                                <div>{person.email || "Email not provided"}</div>
                                                <div>{person.phone || "Phone not provided"}</div>
                                                <div>{person.mailingAddress || "Mailing address not provided"}</div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : "—"}
                        </dd>
                    </dl>

                    <div className={styles.paymentColumn}>
                        <div className={styles.paymentSummary}>
                            <h3>Payment Information</h3>
                            <div><strong>Due on:</strong> {formatDateDisplay(child.paymentInfo?.dueOn)}</div>
                            <div><strong>Amount due:</strong> {child.paymentInfo?.amountDue != null ? `$${Number(child.paymentInfo.amountDue).toFixed(2)}` : "—"}</div>
                            <div><strong>Paid on:</strong> {formatDateDisplay(child.paymentInfo?.paidOn)}</div>
                            <div><strong>Amount paid:</strong> {child.paymentInfo?.amountPaid != null ? `$${Number(child.paymentInfo.amountPaid).toFixed(2)}` : "—"}</div>
                            <div><strong>Balance to be paid:</strong> {child.paymentInfo?.balanceToBePaid != null ? `$${Number(child.paymentInfo.balanceToBePaid).toFixed(2)}` : "—"}</div>
                        </div>

                        <div className={styles.paymentSummary}>
                            <h3>Add New Payment Record</h3>
                            <form onSubmit={handleAddPayment} className={styles.paymentForm} noValidate>
                                <div className={styles.field}>
                                    <label htmlFor="paymentDate">Payment date*</label>
                                    <input
                                        id="paymentDate"
                                        name="date"
                                        type="text"
                                        value={newPayment.date}
                                        onChange={handleNewPaymentChange}
                                        onBlur={handlePaymentBlur}
                                        placeholder="MM-DD-YYYY"
                                        aria-invalid={paymentErrors.date ? "true" : "false"}
                                        required
                                    />
                                    <p className={styles.fieldHint}>Use the format MM-DD-YYYY.</p>
                                    {paymentErrors.date && <p className={styles.fieldError}>{paymentErrors.date}</p>}
                                </div>

                                <div className={styles.field}>
                                    <label htmlFor="paymentPaidBy">Paid by*</label>
                                    <select
                                        id="paymentPaidBy"
                                        name="paidBy"
                                        value={newPayment.paidBy}
                                        onChange={handleNewPaymentChange}
                                        onBlur={handlePaymentBlur}
                                        aria-invalid={paymentErrors.paidBy ? "true" : "false"}
                                        required
                                    >
                                        <option value="">Select a caretaker</option>
                                        {caretakerNames.map((name, index) => (
                                            <option key={`${name}-${index}`} value={name}>{name}</option>
                                        ))}
                                    </select>
                                    {paymentErrors.paidBy && <p className={styles.fieldError}>{paymentErrors.paidBy}</p>}
                                </div>

                                <div className={styles.field}>
                                    <label htmlFor="paymentAmount">Amount paid*</label>
                                    <input
                                        id="paymentAmount"
                                        name="amountPaid"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={newPayment.amountPaid}
                                        onChange={handleNewPaymentChange}
                                        onBlur={handlePaymentBlur}
                                        placeholder="0.00"
                                        inputMode="decimal"
                                        aria-invalid={paymentErrors.amountPaid ? "true" : "false"}
                                        required
                                    />
                                    {paymentErrors.amountPaid && <p className={styles.fieldError}>{paymentErrors.amountPaid}</p>}
                                </div>

                                <div className={styles.field}>
                                    <label>Expected remaining balance</label>
                                    <input type="text" disabled value={`$${Number(projectedRemaining).toFixed(2)}`} readOnly />
                                </div>

                                <div className={styles.actions}>
                                    <button className={styles.saveButton} type="submit">Add payment record</button>
                                </div>
                                {paymentErrors.submit && <p className={styles.error} role="alert">{paymentErrors.submit}</p>}
                                {paymentSuccess && <p className={styles.success} role="status">{paymentSuccess}</p>}
                            </form>
                        </div>

                        <div className={styles.paymentSummary}>
                            <h3>Payment History</h3>
                            {paymentHistory.length === 0 ? (
                                <p>No payment records have been added yet.</p>
                            ) : (
                                <table className={styles.table} aria-label="Child payment history">
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Paid by</th>
                                            <th>Amount</th>
                                            <th>Remaining</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paymentHistory.map((entry, index) => (
                                            <tr key={`${entry.paymentId || entry.paidOn}-${entry.paidBy}-${index}`}>
                                                <td>{formatDateDisplay(entry.paidOn || entry.date)}</td>
                                                <td>{entry.paidBy || "—"}</td>
                                                <td>${Number(entry.amountPaid || 0).toFixed(2)}</td>
                                                <td>${Number(entry.balanceToBePaid ?? entry.remainingBalance ?? 0).toFixed(2)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                </div>
                <div className={styles.profileActions}>
                    <Link className={styles.editLink} to={`/staff/directory/${encodeURIComponent(child.firstName)}/${encodeURIComponent(child.lastName)}/payment`}>
                        Edit payment information
                    </Link>
                </div>
            </section>
        </div>
    );
}
