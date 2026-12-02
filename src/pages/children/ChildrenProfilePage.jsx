import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import PastAttendanceTable from "../../components/PastAttendanceTable";
import { sortPaymentHistory } from "../../helpers/payments";
import styles from "../users/Users.module.css";

const CARD_PATTERN = /^\d{16}$/;
const NAME_PATTERN = /^(?=.*\p{L}.*\p{L})[\p{L}\p{M}]+(?:[ '-][\p{L}\p{M}]+)*$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^(?:[1-9]\d{2}|\([1-9]\d{2}\))[ .-]?\d{3}[ .-]?\d{4}$/;
const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;
const emptyCaretaker = () => ({ firstName: "", lastName: "", email: "", phone: "", mailingAddress: "" });

function formatDateDisplay(value) {
  if (!value) return "—";

  if (value instanceof Date && !isNaN(value)) {
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    const year = value.getFullYear();
    return `${month}-${day}-${year}`;
  }

  const text = String(value).trim();

  // Match YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const [year, month, day] = text.split("-");
    return `${month}-${day}-${year}`;
  }

  // Handle ISO strings or date-time strings starting with YYYY-MM-DD
  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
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

function StaffPaymentLedger({ child, paymentHistory, addChildPaymentDue, updateChildPaymentRecord }) {
  const [due, setDue] = useState({ dueOn: "", amountDue: "" });
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState({ dueOn: "", amountDue: "" });
  const [error, setError] = useState("");

  function validate(values) {
    if (!values.dueOn || Number.isNaN(new Date(`${values.dueOn}T00:00:00`).getTime())) return "Enter a valid payment due date.";
    if (!MONEY_PATTERN.test(String(values.amountDue)) || Number(values.amountDue) <= 0) return "Enter an amount greater than zero.";
    return "";
  }

  function addDue(event) {
    event.preventDefault();
    const nextError = validate(due);
    setError(nextError);
    if (nextError) return;
    addChildPaymentDue(child.childId, due.dueOn, due.amountDue);
    setDue({ dueOn: "", amountDue: "" });
  }

  function saveEdit(event) {
    event.preventDefault();
    const nextError = validate(editValues);
    setError(nextError);
    if (nextError) return;
    updateChildPaymentRecord(child.childId, editingId, editValues);
    setEditingId(null);
    setError("");
  }

  return <>
    <form className={styles.profileForm} onSubmit={addDue} noValidate>
      <div className={styles.formGrid}>
          <label>Payment Due On*<input type="date" value={due.dueOn} onChange={(event) => setDue({ ...due, dueOn: event.target.value })} /></label>
        <label>Amount Due ($)*<input type="number" min="0.01" step="0.01" value={due.amountDue} onChange={(event) => setDue({ ...due, amountDue: event.target.value })} /></label>
      </div>
      {error && <p className={styles.fieldError} role="alert">{error}</p>}
      <button className={styles.saveButton} type="submit">Add Payment Due</button>
      <span></span>
    </form>
    <div className={styles.tableScroll}>
      <table className={styles.table} aria-label="Payment ledger">
        <thead><tr><th>Due on</th><th>Amount due</th><th>Paid on</th><th>Amount paid</th><th>Balance</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>{paymentHistory.map((record) => {
          const isPaid = Number(record.balanceToBePaid) <= 0;
          return <tr key={record.paymentId}>
            {editingId === record.paymentId ? <><td><input type="date" value={editValues.dueOn} onChange={(event) => setEditValues({ ...editValues, dueOn: event.target.value })} /></td><td><input type="number" min="0.01" step="0.01" value={editValues.amountDue} onChange={(event) => setEditValues({ ...editValues, amountDue: event.target.value })} /></td></> : <><td>{formatDateDisplay(record.dueOn)}</td><td>${Number(record.amountDue).toFixed(2)}</td></>}
            <td>{formatDateDisplay(record.paidOn)}</td><td>${Number(record.amountPaid).toFixed(2)}</td><td>${Number(record.balanceToBePaid).toFixed(2)}</td><td>{isPaid ? "Paid" : "Unpaid"}</td>
            <td>{isPaid ? "Locked" : editingId === record.paymentId ? <><button type="button" onClick={saveEdit}>Save</button> <button type="button" onClick={() => setEditingId(null)}>Cancel</button></> : <button type="button" onClick={() => { setEditingId(record.paymentId); setEditValues({ dueOn: record.dueOn, amountDue: String(record.amountDue) }); }}>Edit</button>}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  </>;
}

export default function ChildrenProfilePage({ children = [], users = [], requests = [], requestChildRemoval, payChildPaymentRecord, addChildPaymentDue, updateChildPaymentRecord, addChildCaretaker, removeChildCaretaker, basePath = "/staff/directory" }) {
  const { childId, firstName, lastName } = useParams();
  const child = childId ? children.find((item) => item.childId === childId) : children.find((item) => item.firstName === firstName && item.lastName === lastName);
  const isCaretakerView = basePath === "/caretaker/children";
  const [notice, setNotice] = useState("");
  const [removalOpen, setRemovalOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");
  const [selectedCaretaker, setSelectedCaretaker] = useState(null);
  const [caretakerForm, setCaretakerForm] = useState(emptyCaretaker);
  const [caretakerErrors, setCaretakerErrors] = useState({});
  const [caretakerActionError, setCaretakerActionError] = useState("");
  const [isSavingCaretaker, setIsSavingCaretaker] = useState(false);
  const [payment, setPayment] = useState({ paymentId: "", amountPaid: "", nameOnCard: "", cardNumber: "", expiry: "", cvv: "" });
  const [paymentErrors, setPaymentErrors] = useState({});
  const [paymentSuccess, setPaymentSuccess] = useState("");
  const [caretakerPage, setCaretakerPage] = useState(1);
  const [caretakerConfirmation, setCaretakerConfirmation] = useState(null);

  const paymentHistory = useMemo(() => (Array.isArray(child?.paymentInfo?.paymentHistory) ? sortPaymentHistory(child.paymentInfo.paymentHistory) : []), [child]);
  const caretakerPaymentHistory = paymentHistory.flatMap((entry) => (
    entry.paymentEvents?.length
      ? entry.paymentEvents.map((event) => ({ ...event, paymentId: entry.paymentId, balanceToBePaid: entry.balanceToBePaid }))
      : entry.paidOn
        ? [{ ...entry, paymentId: entry.paymentId }]
        : []
  ));
  const totalPaid = paymentHistory.reduce((sum, entry) => sum + Number(entry.amountPaid || 0), 0);
  const amountDue = paymentHistory.reduce((sum, entry) => sum + Number(entry.amountDue || 0), 0);
  const remainingBalance = paymentHistory.reduce((sum, entry) => sum + Number(entry.balanceToBePaid || 0), 0);

  if (!child || child.isArchived) {
    return (
      <div className={`${styles.page} ${styles.profilePage}`}>
      <h2>Child not found</h2>
      <Link to={isCaretakerView ? "/caretaker/children" : "/staff/directory"}>
        <span className="material-symbols-outlined">arrow_back</span>
        {isCaretakerView ? "Back to My Children" : "Back to Child Directory"}
      </Link>
    </div>)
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
    const { name, value } = event.target;
    setCaretakerForm((current) => ({ ...current, [name]: value }));
    setCaretakerErrors((current) => ({ ...current, [name]: "" }));
    setCaretakerActionError("");
  }

  function handleAddCaretaker(event) {
    event.preventDefault();
    const fields = ["firstName", "lastName", "email", "phone", "mailingAddress"];
    const errors = {};
    for (const field of fields) {
      const value = caretakerForm[field].trim();
      if (!value) {
        errors[field] = "This field is required.";
      } else if (["firstName", "lastName"].includes(field) && !NAME_PATTERN.test(value)) {
        errors[field] = "Enter at least two alphabetic characters.";
      } else if (field === "email" && (value.length > 254 || !EMAIL_PATTERN.test(value))) {
        errors[field] = "Enter a valid email address.";
      } else if (field === "phone" && !PHONE_PATTERN.test(value)) {
        errors[field] = "Enter a 10-digit phone number, such as 469-555-0102.";
      } else if (field === "mailingAddress" && value.length > 255) {
        errors[field] = "Mailing address must be 255 characters or fewer.";
      } else if (field === "mailingAddress" &&
        (!/[\p{L}\p{M}]/u.test(value) || !/\d/.test(value) || !/^[\p{L}\p{M}\d .,#'/-]+$/u.test(value))) {
        errors[field] = "Enter a valid mailing address with a street number and street name.";
      }
    }
    if ([primaryCaretaker, ...additionalCaretakers].some((person) =>
      person.firstName?.toLowerCase() === caretakerForm.firstName.trim().toLowerCase() &&
      person.lastName?.toLowerCase() === caretakerForm.lastName.trim().toLowerCase())) {
      errors.firstName = "This caretaker is already listed for this child.";
    }
    setCaretakerErrors(errors);
    if (Object.values(errors).some(Boolean)) return;
    setCaretakerConfirmation({
      type: "add",
      caretaker: Object.fromEntries(Object.entries(caretakerForm).map(([key, value]) => [key, value.trim()])),
    });
  }

  async function confirmCaretakerAction() {
    if (!caretakerConfirmation) return;
    setIsSavingCaretaker(true);
    setCaretakerActionError("");
    try {
      if (caretakerConfirmation.type === "add") {
        await addChildCaretaker(child.childId, caretakerConfirmation.caretaker);
        setCaretakerForm(emptyCaretaker());
        setCaretakerErrors({});
        setActiveSection("caretakers");
      } else {
        await removeChildCaretaker(child.childId, caretakerConfirmation.caretaker);
      }
      setNotice(caretakerConfirmation.type === "add" ? "Secondary caretaker added successfully." : "Caretaker removed successfully.");
      setCaretakerConfirmation(null);
    } catch (error) {
      setCaretakerActionError(error.message || "Unable to update authorized caretakers.");
    } finally {
      setIsSavingCaretaker(false);
    }
  }

  function requestRemoveCaretaker(caretaker) {
    setCaretakerConfirmation({
      type: "remove",
      caretaker,
    });
  }

  function handlePaymentChange(event) {
    setPayment((current) => ({ ...current, [event.target.name]: event.target.value }));
    setPaymentErrors((current) => ({ ...current, [event.target.name]: "", submit: "" }));
    setPaymentSuccess("");
  }

  function validatePaymentField(field, value) {
    const trimmedValue = value.trim();
    if (!trimmedValue) return "This field is required.";

    if (field === "paymentId" && !paymentHistory.some((record) => record.paymentId === trimmedValue && Number(record.balanceToBePaid) > 0)) return "Select an Open Payment Due.";
    if (field === "amountPaid") {
      const selectedRecord = paymentHistory.find((record) => record.paymentId === payment.paymentId);
      const amount = Number(trimmedValue);
      if (!MONEY_PATTERN.test(trimmedValue) || !Number.isFinite(amount) || amount <= 0 || amount > Number(selectedRecord?.balanceToBePaid || 0)) return "Enter an amount greater than zero that does not exceed the balance.";
    }
    if (field === "nameOnCard" && !NAME_PATTERN.test(trimmedValue)) return "Enter a valid name on the card.";
    if (field === "cardNumber" && !CARD_PATTERN.test(trimmedValue.replace(/\s/g, ""))) {
      return "Enter a valid credit card number.";
    }
    if (field === "expiry") {
      const match = /^(\d{2})\/(\d{2})$/.exec(trimmedValue);
      const now = new Date();
      const expiration = match && new Date(2000 + Number(match[2]), Number(match[1]), 1);
      if (!match || Number(match[1]) < 1 || Number(match[1]) > 12 || expiration <= now) return "Enter a future expiration date in MM/YY format.";
    }
    if (field === "cvv" && !/^\d{3,4}$/.test(trimmedValue)) {
      return "Enter a 3 or 4 digit security code.";
    }
    return "";
  }

  function handlePaymentBlur(event) {
    const { name, value } = event.target;
    setPaymentErrors((current) => ({ ...current, [name]: validatePaymentField(name, value) }));
  }

  function handlePayment(event) {
    event.preventDefault();
    const fields = ["paymentId", "amountPaid", "nameOnCard", "cardNumber", "expiry", "cvv"];
    const nextErrors = Object.fromEntries(fields.map((field) => [field, validatePaymentField(field, payment[field])]));
    setPaymentErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    const cardNumber = payment.cardNumber.replace(/\s/g, "");
    payChildPaymentRecord(child.childId, payment.paymentId, { amountPaid: Number(payment.amountPaid), paidBy: caretakerName(primaryCaretaker), cardLast4: cardNumber.slice(-4) });
    setPayment({ paymentId: "", amountPaid: "", nameOnCard: "", cardNumber: "", expiry: "", cvv: "" });
    setPaymentErrors({});
    setPaymentSuccess("Credit card payment recorded successfully.");
  }

  return (
    <div className={`${styles.page} ${styles.profilePage}`}>
      <Link to={isCaretakerView ? "/caretaker/children" : "/staff/directory"}>
        Back to {isCaretakerView ? "My Children" : "Child Directory"}
      </Link>
      <div className={styles.profileHeader}>
        <div><p className={styles.profileSub}>Child Profile</p><h1>{fullName}</h1></div>
        {isCaretakerView && <div className={styles.profileBalance}><span>Balance due</span><strong>${remainingBalance.toFixed(2)}</strong></div>}
      </div>

      <nav className={styles.profileTabs} aria-label="Child profile sections">
        { ["overview", "attendance", "caretakers", ...(isCaretakerView ? ["payment"] : []), ...(!isCaretakerView ? ["records"] : []), "history"].map((section) =>
        <button key={section} type="button" className={activeSection === section ? styles.profileTabActive : styles.profileTab} 
        onClick={() => setActiveSection(section)}>{section === "overview" ? "Overview" : section === "attendance" ? "Attendance" : section === "caretakers" ? "Caretakers" : section === "payment" ? "Make a Payment" : section === "records" ? "Payment Records and Management" : "Payment History"}</button>)}
      </nav>

      {notice && <p className={styles.success} role="status">{notice}</p>}
      {removalOpen && <div className={styles.modalOverlay}>
        <section className={styles.profileModal} role="dialog" aria-modal="true" aria-labelledby="remove-child-title">
          <h2 id="remove-child-title">Remove {fullName}?</h2>
          <p>Are you sure you want to remove {fullName}? Staff will review your request.</p>
          <button type="button" onClick={() => setRemovalOpen(false)}>Cancel</button>
          <button type="button" onClick={() => {
            try {
              Promise.resolve(requestChildRemoval({
                childId: child.childId,
                firstName: child.firstName,
                lastName: child.lastName,
              })).then(() => {
                setNotice("Removal request submitted for staff review.");
                setRemovalOpen(false);
              }).catch((error) => setNotice(error.message || "Unable to submit removal request."));
            } catch (error) { setNotice(error.message); }
          }}>Submit removal request</button>
        </section>
      </div>}
      {activeSection === "attendance" && <section className={`${styles.panel} ${styles.profileCard} ${styles.caretakerTableCard}`}>
        <h2>Attendance records</h2>
        {child.attendanceRecords.length ? <PastAttendanceTable tableClassName={styles.caretakerTable} rows={[...child.attendanceRecords].sort((a, b) => Date.parse(b.droppedOffAt) - Date.parse(a.droppedOffAt)).map((visit) => ({ child, visit }))} /> : <p>No attendance records yet.</p>}
      </section>}

      {activeSection === "overview" && <section className={styles.profileGrid}>
        <div className={`${styles.panel} ${styles.profileCard}`}><h2>Child Information</h2><dl className={styles.details}><dt>First name</dt><dd>{child.firstName || "—"}</dd><dt>Last name</dt><dd>{child.lastName || "—"}</dd><dt>Date of birth</dt><dd>{formatDateDisplay(child.dateOfBirth)}</dd></dl>{isCaretakerView && <div className={styles.profileActions}><button type="button" className={styles.confirmRejectButton} disabled={requests.some((request) => request.childId === child.childId && request.type === "Remove" && request.status === "Pending")} onClick={() => setRemovalOpen(true)}>Request Child Removal</button></div>}</div>
        <div className={`${styles.panel} ${styles.profileCard}`}><h2>Primary Caretaker</h2>
          <span className={styles.caretakerCard}>
            <strong>{caretakerName(primaryCaretaker)}</strong>
            <span>{primaryCaretaker.email || "Email not provided"}</span>
            <span>{primaryCaretaker.phone || "Phone not provided"}</span>
          </span>
        </div>
      </section>}

      {activeSection === "caretakers" && <section className={`${styles.profileGrid} ${styles.caretakerSection}`}>
        <div className={`${styles.panel} ${styles.profileCard} ${styles.caretakerTableCard}`}>
            <div className={styles.sectionHeading}><div><h2>Authorized Caretakers</h2><p><span className={styles.count}>{additionalCaretakers.length}</span> caretakers found</p></div></div>
          {additionalCaretakers.length === 0 ? <p>No additional caretakers have been added.</p> : <div className={styles.tableScroll}>
            <table className={`${styles.table} ${styles.caretakerTable} ${isCaretakerView ? styles.caretakerTableWithActions : ""}`} aria-label="Authorized additional caretakers"><colgroup><col className={styles.caretakerNameColumn} /><col className={styles.caretakerEmailColumn} /><col className={styles.caretakerPhoneColumn} /><col className={styles.caretakerProfileColumn} />{isCaretakerView && <col className={styles.caretakerActionsColumn} />}</colgroup><thead>
              <tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Phone</th><th scope="col">Profile</th>{isCaretakerView && <th scope="col">Actions</th>}</tr></thead><tbody>{paginatedCaretakers.map((caretaker, index) => { const caretakerIndex = caretakerStartIndex + index; return <tr key={caretaker.username || `${caretakerName(caretaker)}-${caretakerIndex}`}><td>{caretakerName(caretaker)}</td><td>{caretaker.email || "—"}</td><td>{caretaker.phone || "—"}</td><td><button type="button" className={styles.tableAction} onClick={() => setSelectedCaretaker(caretaker)}>View</button></td>{isCaretakerView && <td><button type="button" className={styles.removeCaretakerButton} onClick={() => requestRemoveCaretaker(caretaker)}>Remove</button></td>}</tr>; })}
                </tbody></table>
                </div>}
          {additionalCaretakers.length > 0 && <div className={styles.paginationContainer}><div className={styles.pagination}><span className={styles.itemsSummary}>Showing <strong>{caretakerStartIndex + 1}</strong>–<strong>{Math.min(caretakerStartIndex + caretakerPageSize, additionalCaretakers.length)}</strong> of <strong>{additionalCaretakers.length}</strong></span><button type="button" className={styles.iconButton} onClick={() => setCaretakerPage((page) => page - 1)} disabled={safeCaretakerPage === 1} aria-label="Previous page"><span className="material-symbols-outlined">chevron_left</span></button>{Array.from({ length: caretakerTotalPages }, (_, index) => index + 1).map((page) => <span className={styles.pageNumber} key={page}>Page {page}</span>)}<button type="button" className={styles.iconButton} onClick={() => setCaretakerPage((page) => page + 1)} disabled={safeCaretakerPage === caretakerTotalPages} aria-label="Next page"><span className="material-symbols-outlined">chevron_right</span></button></div></div>}
        </div>
        {isCaretakerView &&
        <form className={`${styles.panel} ${styles.profileCard} ${styles.profileForm} ${styles.caretakerForm}`} onSubmit={handleAddCaretaker} noValidate>
          <h2>Add a Secondary Caretaker</h2>
          <p>This person does not need an account. Enter their contact details to authorize them for this child.</p>
          <div className={styles.caretakerFields}>
            {[["firstName", "First name"], ["lastName", "Last name"], ["email", "Email"], ["phone", "Phone"], ["mailingAddress", "Mailing address"]].map(([name, label]) => (
              <label key={name}>{label}*
                <input
                  name={name}
                  type={name === "email" ? "email" : name === "phone" ? "tel" : "text"}
                  maxLength={name === "mailingAddress" ? 255 : undefined}
                  value={caretakerForm[name]}
                  onChange={updateCaretakerForm}
                  aria-invalid={Boolean(caretakerErrors[name])}
                  required
                />
                {caretakerErrors[name] && <span className={styles.fieldError}>{caretakerErrors[name]}</span>}
              </label>
            ))}
          </div>
          {caretakerActionError && <p className={styles.fieldError} role="alert">{caretakerActionError}</p>}
          <button className={styles.saveButton} type="submit">Add Secondary Caretaker</button>
        </form>}
      </section>}

      {activeSection === "payment" && isCaretakerView && 
      <form className={`${styles.panel} ${styles.profileCard} ${styles.profileForm}`} onSubmit={handlePayment}>
        <div className={styles.sectionHeading}><div><h2>Make a Payment</h2>
        <p>Credit card payments only.</p></div><strong>${remainingBalance.toFixed(2)} remaining</strong></div>
        <div className={styles.formGrid}><label>Payment Due*<select name="paymentId" value={payment.paymentId} onChange={handlePaymentChange} onBlur={handlePaymentBlur} aria-invalid={paymentErrors.paymentId ? "true" : "false"}><option value="">Select an Open Due</option>{paymentHistory.filter((record) => Number(record.balanceToBePaid) > 0).map((record) => <option key={record.paymentId} value={record.paymentId}>{formatDateDisplay(record.dueOn)} — ${Number(record.balanceToBePaid).toFixed(2)} remaining</option>)}</select>{paymentErrors.paymentId && <span className={styles.fieldError}>{paymentErrors.paymentId}</span>}</label>
        <label>Amount to Pay*<input name="amountPaid" type="number" min="0.01" step="0.01" max={paymentHistory.find((record) => record.paymentId === payment.paymentId)?.balanceToBePaid || undefined} value={payment.amountPaid} onChange={handlePaymentChange} onBlur={handlePaymentBlur} placeholder="Enter any amount or pay in full" aria-invalid={paymentErrors.amountPaid ? "true" : "false"} />{paymentErrors.amountPaid && <span className={styles.fieldError}>{paymentErrors.amountPaid}</span>}<button type="button" onClick={() => { const selectedRecord = paymentHistory.find((record) => record.paymentId === payment.paymentId); if (selectedRecord) setPayment((current) => ({ ...current, amountPaid: Number(selectedRecord.balanceToBePaid).toFixed(2) })); }}>Pay full balance</button></label>
        <label>Name on Card*<input name="nameOnCard" value={payment.nameOnCard} onChange={handlePaymentChange} onBlur={handlePaymentBlur} autoComplete="cc-name" aria-invalid={paymentErrors.nameOnCard ? "true" : "false"} />{paymentErrors.nameOnCard && <span className={styles.fieldError}>{paymentErrors.nameOnCard}</span>}</label>
        <label>Credit Card Number*<input name="cardNumber" inputMode="numeric" autoComplete="cc-number" value={formatCardNumber(payment.cardNumber)} onChange={handlePaymentChange} onBlur={handlePaymentBlur} aria-invalid={paymentErrors.cardNumber ? "true" : "false"} />{paymentErrors.cardNumber && <span className={styles.fieldError}>{paymentErrors.cardNumber}</span>}</label>
        <label>Expiration*<input name="expiry" placeholder="MM/YY" autoComplete="cc-exp" value={payment.expiry} onChange={handlePaymentChange} onBlur={handlePaymentBlur} aria-invalid={paymentErrors.expiry ? "true" : "false"} />{paymentErrors.expiry && <span className={styles.fieldError}>{paymentErrors.expiry}</span>}</label>
        <label>Security Code*<input name="cvv" inputMode="numeric" autoComplete="cc-csc" value={payment.cvv} onChange={handlePaymentChange} onBlur={handlePaymentBlur} aria-invalid={paymentErrors.cvv ? "true" : "false"} />{paymentErrors.cvv && <span className={styles.fieldError}>{paymentErrors.cvv}</span>}</label>
        </div>{paymentSuccess && <p className={styles.success} role="status">{paymentSuccess}</p>}<button className={styles.saveButton} type="submit">Pay by Credit Card</button></form>}

      {activeSection === "records" && !isCaretakerView &&
      <section className={`${styles.panel} ${styles.profileCard}`}>
        <div className={styles.sectionHeading}><div><h2>Payment Records and Management</h2><p>Create and manage payment requests and their current balances.</p></div></div>
        <div className={styles.profileGrid}>
          <div><span>Total Outstanding Balance: </span><strong>${remainingBalance.toFixed(2)}</strong></div>
          <div><span>Total Paid to Date: </span><strong>${totalPaid.toFixed(2)}</strong></div>
        </div>
        <StaffPaymentLedger child={child} paymentHistory={paymentHistory} addChildPaymentDue={addChildPaymentDue} updateChildPaymentRecord={updateChildPaymentRecord} />
      </section>}

      {activeSection === "history" &&
      <section className={`${styles.panel} ${styles.profileCard}`}>
        <div className={styles.sectionHeading}><div><h2>Payment History</h2><p>Completed payments made by the primary caretaker.</p></div><strong>${totalPaid.toFixed(2)} paid</strong></div>
        {caretakerPaymentHistory.length === 0 ? <p>No caretaker payments yet.</p> : <div className={styles.tableScroll}><table className={styles.table} aria-label="Child payment history"><thead><tr><th>Paid on</th><th>Paid by</th><th>Method</th><th>Amount paid</th><th>Balance</th></tr></thead><tbody>{caretakerPaymentHistory.map((entry, index) => <tr key={`${entry.paymentId || entry.paidOn}-${index}`}><td>{formatDateDisplay(entry.paidOn)}</td><td>{entry.paidBy || "—"}</td><td>{entry.paymentMethod || "Credit card"}{entry.cardLast4 ? ` ending ${entry.cardLast4}` : ""}</td><td>${Number(entry.amountPaid || 0).toFixed(2)}</td><td>${Number(entry.balanceToBePaid || 0).toFixed(2)}</td></tr>)}</tbody></table></div>}
      </section>}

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
        <div className={styles.modalOverlay} role="presentation" onClick={() => { if (!isSavingCaretaker) setCaretakerConfirmation(null); }}>
          <section className={styles.profileModal} role="dialog" aria-modal="true" aria-labelledby="caretaker-confirmation-title" onClick={(event) => event.stopPropagation()}>
            <p className={styles.profileSub}>Confirm Action</p>
            <h2 id="caretaker-confirmation-title">{caretakerConfirmation.type === "add" ? "Add This Secondary Caretaker?" : "Remove This Caretaker?"}</h2>
            {caretakerConfirmation.type === "add" ? (
              <dl className={styles.details}>
                <dt>Name</dt><dd>{caretakerName(caretakerConfirmation.caretaker)}</dd>
                <dt>Email</dt><dd>{caretakerConfirmation.caretaker.email}</dd>
                <dt>Phone</dt><dd>{caretakerConfirmation.caretaker.phone}</dd>
                <dt>Mailing address</dt><dd>{caretakerConfirmation.caretaker.mailingAddress}</dd>
              </dl>
            ) : (
              <p>Are you sure you want to remove <strong>{caretakerName(caretakerConfirmation.caretaker)}</strong> from this child&apos;s authorized caretaker list?</p>
            )}
            {caretakerActionError && <p className={styles.fieldError} role="alert">{caretakerActionError}</p>}
            <div className={styles.confirmationActions}>
              <button type="button" disabled={isSavingCaretaker} onClick={() => setCaretakerConfirmation(null)}>Cancel</button>
              <button type="button" className={caretakerConfirmation.type === "add" ? styles.confirmApproveButton : styles.confirmRejectButton} disabled={isSavingCaretaker} onClick={confirmCaretakerAction}>{isSavingCaretaker ? "Saving..." : caretakerConfirmation.type === "add" ? "Yes, Add Caretaker" : "Yes, Remove Caretaker"}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}