import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import PastAttendanceTable from "../../components/PastAttendanceTable";
import { sortPaymentHistory } from "../../helpers/payments";
import { usStates } from "../../helpers/userContact";
import styles from "../users/Users.module.css";

const CARD_PATTERN = /^\d{16}$/;
const NAME_PATTERN = /^(?=.*[A-Za-z].*[A-Za-z])[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[1-9]\d{2}-\d{3}-\d{4}$/;
const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;
const ADDRESS_TEXT_PATTERN = /^(?=(?:.*[A-Za-z]){2})[A-Za-z0-9 .'-]+$/;
const ZIP_PATTERN = /^\d{5}(?:-\d{4})?$/;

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

function formatPhoneNumber(value) {
  const digits = value.replace(/\D/g, "").slice(0, 10);
  return digits.length <= 3 ? digits : digits.length <= 6
    ? `${digits.slice(0, 3)}-${digits.slice(3)}`
    : `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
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
  const [caretakerForm, setCaretakerForm] = useState({ firstName: "", lastName: "", role: "Caretaker", email: "", phone: "", street: "", city: "", state: "", zipCode: "" });
  const [caretakerErrors, setCaretakerErrors] = useState({});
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
    const nextValue = name === "phone" ? formatPhoneNumber(value) : value;

    setCaretakerForm((current) => ({ ...current, [name]: nextValue }));
    setCaretakerErrors((current) => ({ ...current, [name]: "" }));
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
      return "Enter a phone number in the format 469-555-0102.";
    }
    if (["street", "city"].includes(field) && !ADDRESS_TEXT_PATTERN.test(trimmedValue)) {
      return "Enter at least two alphabetic characters.";
    }
    if (field === "state" && !usStates.some(([name]) => name === trimmedValue)) {
      return "Select a state.";
    }
    if (field === "zipCode" && !ZIP_PATTERN.test(trimmedValue)) {
      return "Enter a valid 5-digit ZIP code or ZIP+4.";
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
    const fields = ["firstName", "lastName", "role", "email", "phone", "street", "city", "state", "zipCode"];
    const nextErrors = Object.fromEntries(fields.map((field) => [field, validateCaretakerField(field, caretakerForm[field])]));
    const hasCaretakerAccount = users.some((user) =>
      user.role === "Caretaker" &&
      !user.isArchived &&
      user.firstName?.trim().toLowerCase() === caretakerForm.firstName.trim().toLowerCase() &&
      user.lastName?.trim().toLowerCase() === caretakerForm.lastName.trim().toLowerCase() &&
      user.email?.trim().toLowerCase() === caretakerForm.email.trim().toLowerCase()
    );
    if (!hasCaretakerAccount) {
      nextErrors.email = "This caretaker must have an existing Caretaker account. Request an account first and wait for confirmation.";
    }
    if ([primaryCaretaker, ...additionalCaretakers].some((person) =>
      person.email?.toLowerCase() === caretakerForm.email.trim().toLowerCase() ||
      (person.firstName?.toLowerCase() === caretakerForm.firstName.trim().toLowerCase() && person.lastName?.toLowerCase() === caretakerForm.lastName.trim().toLowerCase()))) {
      nextErrors.email = "This person is already authorized, or is the primary caretaker.";
    }
    setCaretakerErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }
    setCaretakerConfirmation({
      type: "add",
      caretaker: {
        ...Object.fromEntries(Object.entries(caretakerForm).map(([key, value]) => [key, value.trim()])),
        mailingAddress: [caretakerForm.street, caretakerForm.city, `${caretakerForm.state} ${caretakerForm.zipCode}`]
          .map((value) => value.trim())
          .join(", "),
      },
    });
  }

  function confirmCaretakerAction() {
    if (!caretakerConfirmation) return;

    if (caretakerConfirmation.type === "add") {
      addChildCaretaker(child.childId, caretakerConfirmation.caretaker);
      setCaretakerForm({ firstName: "", lastName: "", role: "Caretaker", email: "", phone: "", street: "", city: "", state: "", zipCode: "" });
      setCaretakerErrors({});
      setActiveSection("caretakers");
    } else {
      removeChildCaretaker(child.childId, caretakerConfirmation.index);
    }

    setNotice(caretakerConfirmation.type === "add" ? "Caretaker added successfully." : "Caretaker removed successfully.");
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
              requestChildRemoval({ childId: child.childId, firstName: child.firstName, lastName: child.lastName, dateOfBirth: child.dateOfBirth, primaryCaretaker, requestCreatedBy: primaryCaretaker, additionalCaretakers, type: "Remove", status: "Pending" });
              setNotice("Removal request submitted for staff review.");
              setRemovalOpen(false);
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
                <p className={styles.desciptionNote}>Note* Only Caretakers with an existing account can be added. They must request an account and wait for confirmation before adding them here.</p>
                  <div className={styles.caretakerFields}>
                    {[["firstName", "First name"], ["lastName", "Last name"], ["role", "Role"], ["email", "Email"], ["phone", "Phone"], ["street", "Street"], ["city", "City"], ["state", "State"], ["zipCode", "ZIP code"]].map(([name, label]) => <label key={name}>{label}*
                    {name === "state" ? <select name={name} value={caretakerForm[name]} onChange={updateCaretakerForm} onBlur={handleCaretakerBlur} aria-invalid={caretakerErrors[name] ? "true" : "false"}>
                      <option value="">Select a state</option>
                      {usStates.map(([name]) => <option key={name} value={name}>{name}</option>)}
                    </select> : <input 
                        name={name} 
                      type={name === "phone" ? "tel" : undefined}
                      maxLength={name === "phone" ? 12 : undefined}
                        value={caretakerForm[name]} 
                        onChange={updateCaretakerForm} 
                        onBlur={handleCaretakerBlur} 
                        readOnly={name === "role"} 
                        disabled={name === "role"} 
                        aria-invalid={caretakerErrors[name] ? "true" : "false"} />}
                        {name === "phone" && <span className={styles.fieldHint}>Format: 469-555-0102</span>}
                        {caretakerErrors[name] && <span className={styles.fieldError}>{caretakerErrors[name]}</span>}</label>)}
                        </div>
                        <button className={styles.saveButton} type="submit">Add Caretaker</button></form>}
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