import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { sortPaymentHistory } from "../../helpers/payments";
import styles from "../users/Users.module.css";

const DATE_PATTERN = /^\d{2}-\d{2}-\d{4}$/;
const CARD_PATTERN = /^\d{13,19}$/;
const NAME_PATTERN = /^(?=.*[A-Za-z].*[A-Za-z])[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[1-9]\d{9}$/;

function formatDateDisplay(value) {
  if (!value) return "—";
  const text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const [year, month, day] = text.split("-");
    return `${month}-${day}-${year}`;
  }
  return text;
}

function formatCardNumber(value) {
  return value.replace(/\D/g, "").replace(/(.{4})/g, "$1 ").trim();
}

function caretakerName(caretaker) {
  return caretaker?.fullName || [caretaker?.firstName, caretaker?.lastName].filter(Boolean).join(" ") || "Unnamed caretaker";
}

export default function ChildrenProfilePage({ children = [], addChildPaymentRecord, addChildCaretaker, removeChildCaretaker, basePath = "/staff/directory" }) {
  const { childId, firstName, lastName } = useParams();
  const child = childId ? children.find((item) => item.childId === childId) : children.find((item) => item.firstName === firstName && item.lastName === lastName);
  const isCaretakerView = basePath === "/caretaker/children";
  const [activeSection, setActiveSection] = useState("overview");
  const [selectedCaretaker, setSelectedCaretaker] = useState(null);
  const [caretakerForm, setCaretakerForm] = useState({ firstName: "", lastName: "", role: "Caretaker", email: "", phone: "", mailingAddress: "" });
  const [caretakerErrors, setCaretakerErrors] = useState({});
  const [payment, setPayment] = useState({ date: "", amountPaid: "", cardNumber: "", expiry: "", cvv: "" });
  const [paymentError, setPaymentError] = useState("");
  const [paymentSuccess, setPaymentSuccess] = useState("");
  const [caretakerPage, setCaretakerPage] = useState(1);
  const [caretakerConfirmation, setCaretakerConfirmation] = useState(null);

  const paymentHistory = useMemo(() => (Array.isArray(child?.paymentInfo?.paymentHistory) ? sortPaymentHistory(child.paymentInfo.paymentHistory) : []), [child]);
  const totalPaid = paymentHistory.reduce((sum, entry) => sum + Number(entry.amountPaid || 0), 0);
  const amountDue = Number(child?.paymentInfo?.amountDue || 0);
  const remainingBalance = Math.max(amountDue - totalPaid, 0);

  if (!child || child.isArchived) {
    return <div className={`${styles.page} ${styles.profilePage}`}><h1>Child not found</h1><Link to={isCaretakerView ? "/caretaker/children" : "/staff/directory"}>Back to children</Link></div>;
  }

  const primaryCaretaker = child.primaryCaretaker || {};
  const additionalCaretakers = Array.isArray(child.additionalCaretakers) ? child.additionalCaretakers : [];
  const caretakerPageSize = 5;
  const caretakerTotalPages = Math.ceil(additionalCaretakers.length / caretakerPageSize) || 1;
  const safeCaretakerPage = Math.min(caretakerPage, caretakerTotalPages);
  const caretakerStartIndex = (safeCaretakerPage - 1) * caretakerPageSize;
  const paginatedCaretakers = additionalCaretakers.slice(caretakerStartIndex, caretakerStartIndex + caretakerPageSize);
  const fullName = `${child.firstName} ${child.lastName}`.trim();

  function updateCaretakerForm(event) {
    setCaretakerForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setCaretakerErrors((current) => ({ ...current, [event.target.name]: "" }));
  }

  function validateCaretakerField(field, value) {
    const trimmedValue = value.trim();
    if (!trimmedValue) return "This field is required.";
    if (["firstName", "lastName"].includes(field) && !NAME_PATTERN.test(trimmedValue)) {
      return "Enter at least two alphabetic characters.";
    }
    if (field === "email" && !EMAIL_PATTERN.test(trimmedValue)) {
      return "Enter an email in the format name@example.com.";
    }
    if (field === "phone" && !PHONE_PATTERN.test(trimmedValue)) {
      return "Enter exactly 10 digits.";
    }
    return "";
  }

  function handleCaretakerBlur(event) {
    const { name, value } = event.target;
    setCaretakerErrors((current) => ({
      ...current,
      [name]: validateCaretakerField(name, value),
    }));
  }

  function handleAddCaretaker(event) {
    event.preventDefault();
    const fields = ["firstName", "lastName", "role", "email", "phone", "mailingAddress"];
    const nextErrors = Object.fromEntries(fields.map((field) => [field, validateCaretakerField(field, caretakerForm[field])]));
    setCaretakerErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }
    setCaretakerConfirmation({
      type: "add",
      caretaker: Object.fromEntries(Object.entries(caretakerForm).map(([key, value]) => [key, value.trim()])),
    });
  }

  function confirmCaretakerAction() {
    if (!caretakerConfirmation) return;

    if (caretakerConfirmation.type === "add") {
      addChildCaretaker(child.childId, caretakerConfirmation.caretaker);
      setCaretakerForm({ firstName: "", lastName: "", role: "Caretaker", email: "", phone: "", mailingAddress: "" });
      setCaretakerErrors({});
      setActiveSection("caretakers");
    } else {
      removeChildCaretaker(child.childId, caretakerConfirmation.index);
    }

    setCaretakerConfirmation(null);
  }

  function requestRemoveCaretaker(caretaker, index) {
    setCaretakerConfirmation({
      type: "remove",
      caretaker,
      index,
    });
  }

  function handlePaymentChange(event) {
    setPayment((current) => ({ ...current, [event.target.name]: event.target.value }));
    setPaymentError("");
    setPaymentSuccess("");
  }

  function handlePayment(event) {
    event.preventDefault();
    const cardNumber = payment.cardNumber.replace(/\s/g, "");
    const amountPaid = Number(payment.amountPaid);
    if (!DATE_PATTERN.test(payment.date)) return setPaymentError("Enter the payment date in MM-DD-YYYY format.");
    if (!Number.isFinite(amountPaid) || amountPaid <= 0 || amountPaid > remainingBalance) return setPaymentError("Enter an amount greater than zero that does not exceed the remaining balance.");
    if (!CARD_PATTERN.test(cardNumber)) return setPaymentError("Enter a valid credit card number.");
    if (!/^\d{2}\/\d{2}$/.test(payment.expiry) || !/^\d{3,4}$/.test(payment.cvv)) return setPaymentError("Enter a valid card expiration date and security code.");

    addChildPaymentRecord(child.firstName, child.lastName, { paidOn: payment.date, paidBy: caretakerName(primaryCaretaker), amountPaid, paymentMethod: "Credit card", cardLast4: cardNumber.slice(-4) });
    setPayment({ date: "", amountPaid: "", cardNumber: "", expiry: "", cvv: "" });
    setPaymentError("");
    setPaymentSuccess("Credit card payment recorded successfully.");
    setActiveSection("history");
  }

  return (
    <div className={`${styles.page} ${styles.profilePage}`}>
      <Link to={isCaretakerView ? "/caretaker/children" : "/staff/directory"}>Back to My Children</Link>
      <div className={styles.profileHeader}>
        <div><p className={styles.profileSub}>Child Profile</p><h1>{fullName}</h1></div>
        {isCaretakerView && <div className={styles.profileBalance}><span>Balance due</span><strong>${remainingBalance.toFixed(2)}</strong></div>}
      </div>

      <nav className={styles.profileTabs} aria-label="Child profile sections">
        {["overview", "caretakers", ...(isCaretakerView ? ["payment"] : []), "history"].map((section) => 
        <button key={section} type="button" className={activeSection === section ? styles.profileTabActive : styles.profileTab} 
        onClick={() => setActiveSection(section)}>{section === "overview" ? "Overview" : section === "caretakers" ? "Caretakers" : section === "payment" ? "Make a Payment" : "Payment History"}</button>)}
      </nav>

      {activeSection === "overview" && <section className={styles.profileGrid}>
        <div className={`${styles.panel} ${styles.profileCard}`}><h2>Child Information</h2><dl className={styles.details}><dt>First name</dt><dd>{child.firstName || "—"}</dd><dt>Last name</dt><dd>{child.lastName || "—"}</dd><dt>Date of birth</dt><dd>{formatDateDisplay(child.dateOfBirth)}</dd></dl></div>
        <div className={`${styles.panel} ${styles.profileCard}`}><h2>Primary Caretaker</h2><button type="button" className={styles.caretakerCard} onClick={() => setSelectedCaretaker(primaryCaretaker)}><strong>{caretakerName(primaryCaretaker)}</strong><span>{primaryCaretaker.email || "Email not provided"}</span><span>{primaryCaretaker.phone || "Phone not provided"}</span><small>View Profile</small></button></div>
      </section>}

      {activeSection === "caretakers" && <section className={`${styles.profileGrid} ${styles.caretakerSection}`}>
        <div className={`${styles.panel} ${styles.profileCard} ${styles.caretakerTableCard}`}>
            <div className={styles.sectionHeading}><div><h2>Authorized Caretakers</h2><p><span className={styles.count}>{additionalCaretakers.length}</span> caretakers found</p></div></div>
          {additionalCaretakers.length === 0 ? <p>No additional caretakers have been added.</p> : <div className={styles.tableScroll}>
            <table className={`${styles.table} ${styles.caretakerTable} ${isCaretakerView ? styles.caretakerTableWithActions : ""}`} aria-label="Authorized additional caretakers"><colgroup><col className={styles.caretakerNameColumn} /><col className={styles.caretakerEmailColumn} /><col className={styles.caretakerPhoneColumn} /><col className={styles.caretakerProfileColumn} />{isCaretakerView && <col className={styles.caretakerActionsColumn} />}</colgroup><thead>
              <tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Phone</th><th scope="col">Profile</th>{isCaretakerView && <th scope="col">Actions</th>}</tr></thead><tbody>{paginatedCaretakers.map((caretaker, index) => { const caretakerIndex = caretakerStartIndex + index; return <tr key={`${caretakerName(caretaker)}-${caretakerIndex}`}><td>{caretakerName(caretaker)}</td><td>{caretaker.email || "—"}</td><td>{caretaker.phone || "—"}</td><td><button type="button" className={styles.tableAction} onClick={() => setSelectedCaretaker(caretaker)}>View</button></td>{isCaretakerView && <td><button type="button" className={styles.removeCaretakerButton} onClick={() => requestRemoveCaretaker(caretaker, caretakerIndex)}>Remove</button></td>}</tr>; })}
                </tbody></table>
                </div>}
          {additionalCaretakers.length > 0 && <div className={styles.paginationContainer}><div className={styles.pagination}><span className={styles.itemsSummary}>Showing <strong>{caretakerStartIndex + 1}</strong>–<strong>{Math.min(caretakerStartIndex + caretakerPageSize, additionalCaretakers.length)}</strong> of <strong>{additionalCaretakers.length}</strong></span><button type="button" className={styles.iconButton} onClick={() => setCaretakerPage((page) => page - 1)} disabled={safeCaretakerPage === 1} aria-label="Previous page"><span className="material-symbols-outlined">chevron_left</span></button>{Array.from({ length: caretakerTotalPages }, (_, index) => index + 1).map((page) => <span className={styles.pageNumber} key={page}>Page {page}</span>)}<button type="button" className={styles.iconButton} onClick={() => setCaretakerPage((page) => page + 1)} disabled={safeCaretakerPage === caretakerTotalPages} aria-label="Next page"><span className="material-symbols-outlined">chevron_right</span></button></div></div>}
        </div>
        {isCaretakerView && 
        <form className={`${styles.panel} ${styles.profileCard} ${styles.profileForm} ${styles.caretakerForm}`} 
            onSubmit={handleAddCaretaker} noValidate>
                <h2>Add a New Caretaker</h2>
                {[["firstName", "First name"], ["lastName", "Last name"], ["role", "Role"], ["email", "Email"], ["phone", "Phone"], ["mailingAddress", "Mailing address"]].map(([name, label]) => <label key={name}>{label}*
                    <input 
                        name={name} 
                        value={caretakerForm[name]} 
                        onChange={updateCaretakerForm} 
                        onBlur={handleCaretakerBlur} 
                        readOnly={name === "role"} 
                        disabled={name === "role"} 
                        aria-invalid={caretakerErrors[name] ? "true" : "false"} />
                        {caretakerErrors[name] && <span className={styles.fieldError}>{caretakerErrors[name]}</span>}</label>)}
                        <button className={styles.saveButton} type="submit">Add Caretaker</button></form>}
      </section>}

      {activeSection === "payment" && isCaretakerView && <form className={`${styles.panel} ${styles.profileCard} ${styles.profileForm}`} onSubmit={handlePayment}><div className={styles.sectionHeading}><div><h2>Make a Payment</h2><p>Credit card payments only.</p></div><strong>${remainingBalance.toFixed(2)} remaining</strong></div><div className={styles.formGrid}><label>Payment Date*<input name="date" placeholder="MM-DD-YYYY" value={payment.date} onChange={handlePaymentChange} /></label><label>Amount Paid*<input name="amountPaid" type="number" min="0.01" step="0.01" value={payment.amountPaid} onChange={handlePaymentChange} /></label><label>Credit Card Number*<input name="cardNumber" inputMode="numeric" autoComplete="cc-number" value={formatCardNumber(payment.cardNumber)} onChange={handlePaymentChange} /></label><label>Expiration*<input name="expiry" placeholder="MM/YY" autoComplete="cc-exp" value={payment.expiry} onChange={handlePaymentChange} /></label><label>Security Code*<input name="cvv" inputMode="numeric" autoComplete="cc-csc" value={payment.cvv} onChange={handlePaymentChange} /></label></div>{paymentError && <p className={styles.error} role="alert">{paymentError}</p>}{paymentSuccess && <p className={styles.success} role="status">{paymentSuccess}</p>}<button className={styles.saveButton} type="submit">Pay by Credit Card</button></form>}

      {activeSection === "history" && <section className={`${styles.panel} ${styles.profileCard}`}><div className={styles.sectionHeading}><div><h2>Payment History</h2></div><strong>${totalPaid.toFixed(2)} paid</strong></div>{paymentHistory.length === 0 ? <p>No payment records have been added yet.</p> : <div className={styles.tableScroll}><table className={styles.table} aria-label="Child payment history"><thead><tr><th>Date</th><th>Paid by</th><th>Method</th><th>Amount</th><th>Remaining</th></tr></thead><tbody>{paymentHistory.map((entry, index) => <tr key={`${entry.paymentId || entry.paidOn}-${index}`}><td>{formatDateDisplay(entry.paidOn || entry.date)}</td><td>{entry.paidBy || "—"}</td><td>{entry.paymentMethod || "Credit card"}{entry.cardLast4 ? ` ending ${entry.cardLast4}` : ""}</td><td>${Number(entry.amountPaid || 0).toFixed(2)}</td><td>${Number(entry.balanceToBePaid ?? entry.remainingBalance ?? 0).toFixed(2)}</td></tr>)}</tbody></table></div>}</section>}

      {selectedCaretaker && 
        <div className={styles.modalOverlay} role="presentation" 
            onClick={() => setSelectedCaretaker(null)}>
                <section className={styles.profileModal} 
                role="dialog" aria-modal="true" aria-labelledby="caretaker-profile-title" 
                onClick={(event) => event.stopPropagation()}>
                    <button type="button" className={styles.modalClose} aria-label="Close caretaker profile" 
                    onClick={() => setSelectedCaretaker(null)}>×</button>
                    <p className={styles.profileSub}>Caretaker Profile</p>
                    <h2 id="caretaker-profile-title">{caretakerName(selectedCaretaker)}</h2>
                    <dl className={styles.details}><dt>Relationship</dt>
                    <dd>{selectedCaretaker.isPrimaryCaretaker
                         ? "Primary Caretaker"
                        : selectedCaretaker.role || "Caretaker"}</dd>
                    <dt>Email</dt><dd>{selectedCaretaker.email || "—"}</dd>
                    <dt>Phone</dt><dd>{selectedCaretaker.phone || "—"}</dd>
                    <dt>Mailing address</dt><dd>{selectedCaretaker.mailingAddress || "—"}</dd></dl>
                    </section>
                    </div>}
      {caretakerConfirmation && (
        <div className={styles.modalOverlay} role="presentation" onClick={() => setCaretakerConfirmation(null)}>
          <section className={styles.profileModal} role="dialog" aria-modal="true" aria-labelledby="caretaker-confirmation-title" onClick={(event) => event.stopPropagation()}>
            <p className={styles.profileSub}>Confirm Action</p>
            <h2 id="caretaker-confirmation-title">{caretakerConfirmation.type === "add" ? "Add This Caretaker?" : "Remove This Caretaker?"}</h2>
            {caretakerConfirmation.type === "add" ? (
              <dl className={styles.details}>
                <dt>Name</dt><dd>{caretakerName(caretakerConfirmation.caretaker)}</dd>
                <dt>Role</dt><dd>{caretakerConfirmation.caretaker.role}</dd>
                <dt>Email</dt><dd>{caretakerConfirmation.caretaker.email}</dd>
                <dt>Phone</dt><dd>{caretakerConfirmation.caretaker.phone}</dd>
                <dt>Mailing address</dt><dd>{caretakerConfirmation.caretaker.mailingAddress}</dd>
              </dl>
            ) : (
              <p>Are you sure you want to remove <strong>{caretakerName(caretakerConfirmation.caretaker)}</strong> from this child&apos;s authorized caretaker list?</p>
            )}
            <div className={styles.confirmationActions}>
              <button type="button" onClick={() => setCaretakerConfirmation(null)}>Cancel</button>
              <button type="button" className={caretakerConfirmation.type === "add" ? styles.confirmApproveButton : styles.confirmRejectButton} onClick={confirmCaretakerAction}>{caretakerConfirmation.type === "add" ? "Yes, Add Caretaker" : "Yes, Remove Caretaker"}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}