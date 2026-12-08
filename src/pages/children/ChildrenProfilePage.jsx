import AttendancePagination from "../../components/AttendancePagination";
import { validName, nameMessage } from "../../helpers/admission";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import PastAttendanceTable from "../../components/PastAttendanceTable";
import PaymentReceipts from "../../components/PaymentReceipts";
import { apiRequest } from "../../helpers/api";
import { formatBillingDate } from "../../helpers/payments";
import { usStateCodes } from "../../helpers/userContact";
import ledgerStyles from "./StaffPaymentLedger.module.css";
import styles from "../users/Users.module.css";

const NAME_PATTERN = /^(?=.*\p{L}.*\p{L})[\p{L}\p{M}]+(?:[ '-][\p{L}\p{M}]+)*$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^(?:[1-9]\d{2}|\([1-9]\d{2}\))[ .-]?\d{3}[ .-]?\d{4}$/;
const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;
const emptyCaretaker = () => ({
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  street: "",
  unit: "",
  city: "",
  state: "",
  zip: "",
});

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

function StaffPaymentLedger({ paymentHistory, saveBill }) {
  const [draft, setDraft] = useState({ dueOn: "", amountDue: "" });
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const values = edit || draft;

  function changeField(event) {
    const { name, value } = event.target;
    const update = edit ? setEdit : setDraft;
    update((current) => ({ ...current, [name]: value }));
    setError("");
    setNotice("");
  }

  function selectBill(record) {
    setEdit(record && {
      paymentId: record.paymentId,
      originalDueOn: record.dueOn,
      dueOn: record.dueOn,
      amountDue: String(record.amountDue),
    });
    setError("");
    setNotice("");
  }

  async function submitBill(event) {
    event.preventDefault();
    if (saving) return;
    const { dueOn, amountDue } = values;
    setNotice("");
    if (!dueOn || Number.isNaN(new Date(`${dueOn}T00:00:00`).getTime())) {
      setError("Enter a valid due date.");
      return;
    }
    if (!MONEY_PATTERN.test(String(amountDue)) || Number(amountDue) <= 0) {
      setError("Enter an amount greater than zero with up to two decimal places.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      if (edit) {
        await saveBill("/" + encodeURIComponent(edit.paymentId), "PATCH", { dueOn, amountDue });
        setEdit(null);
        setNotice("Bill updated.");
      } else {
        await saveBill("", "POST", { dueOn, amountDue });
        setDraft({ dueOn: "", amountDue: "" });
        setNotice("Bill added.");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={ledgerStyles.ledger}>
      <form key={edit?.paymentId ?? "new"} aria-label={edit ? "Edit bill" : "New bill"}
        className={ledgerStyles.editor} onSubmit={submitBill} noValidate>
        {edit && <h3>Editing bill due {formatBillingDate(edit.originalDueOn)}</h3>}
        <div className={ledgerStyles.fields}>
          <label>Due date
            <input type="date" name="dueOn" required autoFocus={Boolean(edit)} disabled={saving}
              value={values.dueOn} onChange={changeField} />
          </label>
          <label>Amount due ($)
            <input type="number" name="amountDue" min="0.01" step="0.01" required disabled={saving}
              value={values.amountDue} onChange={changeField} />
          </label>
          <div className={ledgerStyles.controls}>
            <button type="submit" disabled={saving} className={styles.saveButton}>
              {saving ? "Saving…" : edit ? "Save changes" : "Add bill"}
            </button>
            {edit && <button type="button" disabled={saving} onClick={() => selectBill(null)}>Cancel</button>}
          </div>
        </div>
        {error && <p className={styles.fieldError} role="alert">{error}</p>}
        {notice && <p className={ledgerStyles.notice} role="status">{notice}</p>}
      </form>

      <h3 className={ledgerStyles.ledgerTitle}>Bill ledger</h3>
      {paymentHistory.length === 0 ? <p>No bills recorded.</p> : (
        <div className={ledgerStyles.tableScroll}>
          <table className={ledgerStyles.table} aria-label="Payment ledger">
            <thead>
              <tr>
                <th scope="col">Due date</th><th scope="col">Amount due</th><th scope="col">Last paid</th>
                <th scope="col">Amount paid</th><th scope="col">Credit applied</th><th scope="col">Still due</th>
                <th scope="col">Running family balance</th><th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>{paymentHistory.map((record) => {
              const isPaid = record.balanceToBePaid <= 0;
              const status = isPaid ? "Paid" : record.amountPaid > 0 ? "Partially paid" : "Unpaid";
              return (
                <tr key={record.paymentId}>
                  <th scope="row">
                    <span className={ledgerStyles.dateLabel} aria-hidden="true">Due </span>{formatBillingDate(record.dueOn)}
                    <span className={isPaid ? ledgerStyles.paid : ledgerStyles.unpaid}>{status}</span>
                  </th>
                  <td data-label="Amount due">${record.amountDue.toFixed(2)}</td>
                  <td data-label="Last paid">{formatBillingDate(record.paidOn)}</td>
                  <td data-label="Amount paid">${record.amountPaid.toFixed(2)}</td>
                  <td data-label="Credit applied">
                    {record.creditSources?.length
                      ? record.creditSources.map((source, index) => (
                          <span key={`${source.paymentId}-${source.paidOn}-${index}`}>
                            ${source.amount.toFixed(2)} applied from {formatBillingDate(source.paidOn)}
                          </span>
                        ))
                      : "$0.00"}
                  </td>
                  <td data-label="Still due">${record.balanceToBePaid.toFixed(2)}</td>
                  <td data-label="Running family balance">
                    ${Math.abs(record.runningBalance).toFixed(2)}{record.runningBalance < 0 && " credit"}
                  </td>
                  <td className={ledgerStyles.action}>
                    {isPaid ? <span className={ledgerStyles.locked}>Locked</span> :
                      <button type="button" disabled={saving} onClick={() => selectBill(record)}>Edit</button>}
                  </td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function ChildrenProfilePage({ children = [], ...actions }) {
  const { childId, firstName, lastName } = useParams();
  const child = childId ? children.find((item) => item.childId === childId) : children.find((item) => item.firstName === firstName && item.lastName === lastName);
  return <ChildProfile key={JSON.stringify([firstName, lastName, childId])} child={child} {...actions} />;
}

function ChildProfile({ child, attendanceLoading, attendanceError, onRetryAttendance, requestChildRemoval, addChildCaretaker, removeChildCaretaker, basePath = "/staff/directory" }) {
  const isCaretakerView = basePath === "/caretaker/children";
  const primaryCaretakerName = child?.primaryCaretaker?.fullName ||
    [child?.primaryCaretaker?.firstName, child?.primaryCaretaker?.lastName].filter(Boolean).join(" ");
  const [notice, setNotice] = useState("");
  const [removalOpen, setRemovalOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");
  const [selectedCaretaker, setSelectedCaretaker] = useState(null);
  const [caretakerForm, setCaretakerForm] = useState(emptyCaretaker);
  const [caretakerErrors, setCaretakerErrors] = useState({});
  const [caretakerActionError, setCaretakerActionError] = useState("");
  const [isSavingCaretaker, setIsSavingCaretaker] = useState(false);
  const [payment, setPayment] = useState({ paymentId: "", amountPaid: "", nameOnCard: primaryCaretakerName, cardNumber: "", expiry: "", cvv: "" });
  const [paymentErrors, setPaymentErrors] = useState({});
  const [paymentSuccess, setPaymentSuccess] = useState("");
  const [paying, setPaying] = useState(false);
  const [ledger, setLedger] = useState(null);
  const [ledgerError, setLedgerError] = useState("");
  const [reload, setReload] = useState(0);
  const [removalSubmitted, setRemovalSubmitted] = useState(false);
  const [caretakerPage, setCaretakerPage] = useState(1);
  const [caretakerConfirmation, setCaretakerConfirmation] = useState(null);

  const billsPath = child && !child.isArchived
    ? `/api/${isCaretakerView ? "caretaker" : "staff"}/children/${encodeURIComponent(child.firstName)}/${encodeURIComponent(child.lastName)}/bills`
    : "";
  useEffect(() => {
    if (!billsPath) return;
    let active = true;
    apiRequest(billsPath)
      .then((result) => { if (active) { setLedger(result); setLedgerError(""); } })
      .catch((err) => { if (active) setLedgerError(err.message); });
    return () => { active = false; };
  }, [billsPath, reload]);

  useEffect(() => {
    if (!isCaretakerView || !primaryCaretakerName) return;
    setPayment((current) => ({ ...current, nameOnCard: primaryCaretakerName }));
  }, [isCaretakerView, primaryCaretakerName]);

  async function saveBill(suffix, method, body) {
    try {
      const result = await apiRequest(billsPath + suffix, { method, body });
      setLedger(result);
    } catch (err) {
      if (err.status === 409) setReload((count) => count + 1);
      throw err;
    }
  }

  const paymentHistory = ledger?.paymentHistory ?? [];
  const totalPaid = ledger?.amountPaid ?? 0;
  const remainingBalance = ledger?.balanceToBePaid ?? 0;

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
  const sections = [
    ["overview", "Overview"],
    ["attendance", "Attendance"],
    ["caretakers", "Caretakers"],
    isCaretakerView ? ["payment", "Make a Payment"] : ["records", "Billing"],
    ["history", "Payment history"],
  ];

  function updateCaretakerForm(event) {
    const { name, value } = event.target;
    setCaretakerForm((current) => ({ ...current, [name]: value }));
    setCaretakerErrors((current) => ({ ...current, [name]: "" }));
    setCaretakerActionError("");
  }

  function validateCaretakerField(field, value) {
    const trimmedValue = value.trim();
    if (!trimmedValue && field !== "unit") return "This field is required.";
    if (!trimmedValue) return "";
    if (["firstName", "lastName"].includes(field) && !validName(trimmedValue)) return nameMessage;
    if (field === "email" && (trimmedValue.length > 254 || !EMAIL_PATTERN.test(trimmedValue))) {
      return "Enter a valid email address.";
    }
    if (field === "phone" && !PHONE_PATTERN.test(trimmedValue)) {
      return "Enter a 10-digit phone number, such as 469-555-0102.";
    }
    if (field === "street" &&
      (!/\p{L}/u.test(trimmedValue) || !/\d/.test(trimmedValue) || trimmedValue.includes(",") ||
        !/^[\p{L}\p{M}\d .#'/-]+$/u.test(trimmedValue))) {
      return "Enter a street number and street name.";
    }
    if (field === "unit" && !/^[\p{L}\p{M}\d .#'-]+$/u.test(trimmedValue)) {
      return "Enter a valid apartment or unit.";
    }
    if (field === "city" && (!/[\p{L}\p{M}]/u.test(trimmedValue) || !/^[\p{L}\p{M}\d .'-]+$/u.test(trimmedValue))) {
      return "Enter a city name.";
    }
    if (field === "state" && !usStateCodes.includes(trimmedValue.toUpperCase())) {
      return "Select a valid state.";
    }
    if (field === "zip" && !/^\d{5}(?:-\d{4})?$/.test(trimmedValue)) {
      return "Enter a 5-digit ZIP code or ZIP+4.";
    }
    return "";
  }

  function handleCaretakerBlur(event) {
    const { name, value } = event.target;
    setCaretakerErrors((current) => ({ ...current, [name]: validateCaretakerField(name, value) }));
  }

  function handleAddCaretaker(event) {
    event.preventDefault();
    const fields = ["firstName", "lastName", "email", "phone", "street", "unit", "city", "state", "zip"];
    const errors = Object.fromEntries(fields.map((field) => [field, validateCaretakerField(field, caretakerForm[field])]));
    const mailingAddress = [
      caretakerForm.street.trim(),
      caretakerForm.unit.trim(),
      caretakerForm.city.trim(),
      `${caretakerForm.state.trim().toUpperCase()} ${caretakerForm.zip.trim()}`,
    ].filter(Boolean).join(", ");
    if (!errors.street && mailingAddress.length > 255) {
      errors.street = "The full mailing address must be 255 characters or fewer.";
    }
    if ([primaryCaretaker, ...additionalCaretakers].some((person) =>
      person.firstName?.toLowerCase() === caretakerForm.firstName.trim().toLowerCase() &&
      person.lastName?.toLowerCase() === caretakerForm.lastName.trim().toLowerCase())) {
      errors.firstName = "This caretaker is already listed for this child.";
    }
    setCaretakerErrors(errors);
    if (Object.values(errors).some(Boolean)) return;
    const caretaker = {
      firstName: caretakerForm.firstName.trim(),
      lastName: caretakerForm.lastName.trim(),
      email: caretakerForm.email.trim(),
      phone: caretakerForm.phone.trim(),
      mailingAddress,
    };
    setCaretakerConfirmation({
      type: "add",
      caretaker,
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
    if (field === "cardNumber" && !["4242424242424242", "4000000000000002"].includes(trimmedValue.replace(/\s/g, ""))) {
      return "Enter one of the demo card numbers shown above.";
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

  async function handlePayment(event) {
    event.preventDefault();
    const fields = ["paymentId", "amountPaid", "nameOnCard", "cardNumber", "expiry", "cvv"];
    const nextErrors = Object.fromEntries(fields.map((field) => [field, validatePaymentField(field, payment[field])]));
    setPaymentErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean) || paying) return;

    const cardNumber = payment.cardNumber.replace(/\s/g, "");
    const bill = paymentHistory.find((entry) => entry.paymentId === payment.paymentId);
    setPaying(true);
    setPaymentSuccess("");
    try {
      await saveBill("/" + encodeURIComponent(payment.paymentId) + "/payments", "POST", {
        amountPaid: payment.amountPaid, expectedAmountPaid: bill.amountPaid,
        nameOnCard: payment.nameOnCard, cardNumber, expiry: payment.expiry, cvv: payment.cvv,
      });
      setPayment({ paymentId: "", amountPaid: "", nameOnCard: primaryCaretakerName, cardNumber: "", expiry: "", cvv: "" });
      setPaymentErrors({});
      setPaymentSuccess("Demo payment recorded.");
    } catch (err) {
      setPaymentErrors({ submit: err.message });
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className={`${styles.page} ${styles.profilePage} ${isCaretakerView ? "" : styles.staffChildProfile}`}>
      <Link to={isCaretakerView ? "/caretaker/children" : "/staff/directory"}>
        Back to {isCaretakerView ? "My Children" : "Child Directory"}
      </Link>
      <div className={styles.profileHeader}>
        <div><p className={styles.profileSub}>Child Profile</p><h1>{fullName}</h1></div>
        {isCaretakerView && <div className={styles.profileBalance}><span>Balance due</span><strong>{ledger ? "$" + remainingBalance.toFixed(2) : "—"}</strong></div>}
      </div>

      <nav className={styles.profileTabs} aria-label="Child profile sections">
        {sections.map(([section, label]) => (
          <button key={section} type="button" aria-current={activeSection === section || undefined}
            className={activeSection === section ? styles.profileTabActive : styles.profileTab}
            onClick={() => setActiveSection(section)}>{label}</button>
        ))}
      </nav>

      {notice && <p className={styles.success} role="status">{notice}</p>}
      {ledgerError && <p role="alert">{ledgerError} <button type="button" onClick={() => setReload((n) => n + 1)}>Reload payments</button></p>}
      {!ledger && !ledgerError && ["payment", "history", "records"].includes(activeSection) && <p role="status">Loading payment records…</p>}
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
                setRemovalSubmitted(true);
                setNotice("Removal request submitted for staff review.");
                setRemovalOpen(false);
              }).catch((error) => setNotice(error.message || "Unable to submit removal request."));
            } catch (error) { setNotice(error.message); }
          }}>Submit removal request</button>
        </section>
      </div>}
      {activeSection === "attendance" && <section className={`${styles.panel} ${styles.profileCard} ${styles.caretakerTableCard}`}>
        <h2>Attendance records</h2>
        {attendanceLoading ? <p role="status">Loading attendance…</p> : attendanceError ?
          <div role="alert">{attendanceError} <button type="button" onClick={onRetryAttendance}>Retry attendance</button></div> :
          child.attendanceRecords.length ? <PastAttendanceTable tableClassName={styles.caretakerTable} rows={[...child.attendanceRecords].sort((a, b) => Date.parse(b.droppedOffAt) - Date.parse(a.droppedOffAt)).map((visit) => ({ child, visit }))} /> : <p>No attendance records yet.</p>}
      </section>}

      {activeSection === "overview" && <section className={styles.profileGrid}>
        <div className={`${styles.panel} ${styles.profileCard}`}><h2>Child Information</h2><dl className={styles.details}><dt>First name</dt><dd>{child.firstName || "—"}</dd><dt>Last name</dt><dd>{child.lastName || "—"}</dd><dt>Date of birth</dt><dd>{formatDateDisplay(child.dateOfBirth)}</dd></dl>{isCaretakerView && <div className={styles.profileActions}><button type="button" className={styles.confirmRejectButton} disabled={removalSubmitted || child.hasPendingRemoval} onClick={() => setRemovalOpen(true)}>Request Child Removal</button></div>}</div>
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
            <div className={styles.sectionHeading}><div><h2>Additional Caretakers</h2><p><span className={styles.count}>{additionalCaretakers.length}</span> {additionalCaretakers.length === 1 ? "additional caretaker" : "additional caretakers"}</p></div></div>
          {additionalCaretakers.length === 0 ? <p>No additional caretakers have been added.</p> : <div className={styles.tableScroll}>
            <table className={`${styles.table} ${styles.caretakerTable} ${isCaretakerView ? styles.caretakerTableWithActions : ""}`} aria-label="Authorized additional caretakers"><colgroup><col className={styles.caretakerNameColumn} /><col className={styles.caretakerEmailColumn} /><col className={styles.caretakerPhoneColumn} /><col className={styles.caretakerProfileColumn} />{isCaretakerView && <col className={styles.caretakerActionsColumn} />}</colgroup><thead>
              <tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Phone</th><th scope="col">Profile</th>{isCaretakerView && <th scope="col">Actions</th>}</tr></thead><tbody>{paginatedCaretakers.map((caretaker, index) => { const caretakerIndex = caretakerStartIndex + index; return <tr key={caretaker.username || `${caretakerName(caretaker)}-${caretakerIndex}`}><td>{caretakerName(caretaker)}</td><td>{caretaker.email || "—"}</td><td>{caretaker.phone || "—"}</td><td><button type="button" className={styles.tableAction} onClick={() => setSelectedCaretaker(caretaker)}>View</button></td>{isCaretakerView && <td><button type="button" className={styles.removeCaretakerButton} onClick={() => requestRemoveCaretaker(caretaker)}>Remove</button></td>}</tr>; })}
                </tbody></table>
                </div>}
          <AttendancePagination label="Additional caretakers pagination" pageSize={caretakerPageSize} total={additionalCaretakers.length} page={safeCaretakerPage} onPageChange={setCaretakerPage} />
        </div>
        {isCaretakerView &&
        <form className={`${styles.panel} ${styles.profileCard} ${styles.profileForm} ${styles.caretakerForm}`} onSubmit={handleAddCaretaker} noValidate>
          <h2>Add a Secondary Caretaker</h2>
          <p>This person does not need an account. Enter their contact details to authorize them for this child.</p>
          <div className={styles.caretakerFields}>
            {[["firstName", "First name"], ["lastName", "Last name"], ["email", "Email"], ["phone", "Phone"]].map(([name, label]) => (
              <label key={name}>{label}*
                <input
                  name={name}
                  type={name === "email" ? "email" : name === "phone" ? "tel" : "text"}
                  maxLength={["firstName", "lastName"].includes(name) ? 50 : undefined}
                  value={caretakerForm[name]}
                  onChange={updateCaretakerForm}
                  onBlur={handleCaretakerBlur}
                  aria-invalid={Boolean(caretakerErrors[name])}
                  required
                />
                {caretakerErrors[name] && <span className={styles.fieldError}>{caretakerErrors[name]}</span>}
              </label>
            ))}
            {[
              ["street", "Street address or PO Box", "text", 100],
              ["unit", "Apartment or unit", "text", 50],
              ["city", "City", "text", 50],
              ["zip", "ZIP code", "text", 10],
            ].map(([name, label, type, maxLength]) => (
              <label key={name}>{label}{name === "unit" ? " (optional)" : "*"}
                <input
                  name={name}
                  type={type}
                  maxLength={maxLength}
                  value={caretakerForm[name]}
                  onChange={updateCaretakerForm}
                  onBlur={handleCaretakerBlur}
                  aria-invalid={Boolean(caretakerErrors[name])}
                  required={name !== "unit"}
                />
                {caretakerErrors[name] && <span className={styles.fieldError}>{caretakerErrors[name]}</span>}
              </label>
            ))}
            <label>State*
              <select
                name="state"
                value={caretakerForm.state}
                onChange={updateCaretakerForm}
                onBlur={handleCaretakerBlur}
                aria-invalid={Boolean(caretakerErrors.state)}
                required
              >
                <option value="">Select a state</option>
                {usStateCodes.map((code) => <option key={code} value={code}>{code}</option>)}
              </select>
              {caretakerErrors.state && <span className={styles.fieldError}>{caretakerErrors.state}</span>}
            </label>
          </div>
          {caretakerActionError && <p className={styles.fieldError} role="alert">{caretakerActionError}</p>}
          <button className={styles.saveButton} type="submit">Add Secondary Caretaker</button>
        </form>}
      </section>}

      {ledger && activeSection === "payment" && isCaretakerView &&
      <form className={`${styles.panel} ${styles.profileCard} ${styles.profileForm}`} onSubmit={handlePayment}>
        <div className={styles.sectionHeading}><div><h2>Make a Payment</h2>
        <p>Use 4242 4242 4242 4242 for an approved demo payment or 4000 0000 0000 0002 for a decline.</p></div><strong>${remainingBalance.toFixed(2)} remaining</strong></div>
        {ledger.availableCredit > 0 && <p>Available credit <strong>${ledger.availableCredit.toFixed(2)}</strong></p>}
        <div className={styles.formGrid}><label>Payment Due*<select name="paymentId" value={payment.paymentId} onChange={handlePaymentChange} onBlur={handlePaymentBlur} aria-invalid={paymentErrors.paymentId ? "true" : "false"}><option value="">Select an Open Due</option>{paymentHistory.filter((record) => Number(record.balanceToBePaid) > 0).map((record) => <option key={record.paymentId} value={record.paymentId}>{formatDateDisplay(record.dueOn)} — ${Number(record.balanceToBePaid).toFixed(2)} remaining</option>)}</select>{paymentErrors.paymentId && <span className={styles.fieldError}>{paymentErrors.paymentId}</span>}</label>
        <label>Amount to Pay*<input name="amountPaid" type="number" min="0.01" step="0.01" max={paymentHistory.find((record) => record.paymentId === payment.paymentId)?.balanceToBePaid || undefined} value={payment.amountPaid} onChange={handlePaymentChange} onBlur={handlePaymentBlur} placeholder="Enter any amount or pay in full" aria-invalid={paymentErrors.amountPaid ? "true" : "false"} />{paymentErrors.amountPaid && <span className={styles.fieldError}>{paymentErrors.amountPaid}</span>}<button type="button" onClick={() => { const selectedRecord = paymentHistory.find((record) => record.paymentId === payment.paymentId); if (selectedRecord) setPayment((current) => ({ ...current, amountPaid: Number(selectedRecord.balanceToBePaid).toFixed(2) })); }}>Pay full balance</button></label>
        <label>Name on Card*<input name="nameOnCard" value={payment.nameOnCard} disabled readOnly autoComplete="name" aria-invalid={paymentErrors.nameOnCard ? "true" : "false"} />{paymentErrors.nameOnCard && <span className={styles.fieldError}>{paymentErrors.nameOnCard}</span>}</label>
        <label>Credit Card Number*<input name="cardNumber" inputMode="numeric" autoComplete="off" value={formatCardNumber(payment.cardNumber)} onChange={handlePaymentChange} onBlur={handlePaymentBlur} aria-invalid={paymentErrors.cardNumber ? "true" : "false"} />{paymentErrors.cardNumber && <span className={styles.fieldError}>{paymentErrors.cardNumber}</span>}</label>
        <label>Expiration*<input name="expiry" placeholder="MM/YY" autoComplete="off" value={payment.expiry} onChange={handlePaymentChange} onBlur={handlePaymentBlur} aria-invalid={paymentErrors.expiry ? "true" : "false"} />{paymentErrors.expiry && <span className={styles.fieldError}>{paymentErrors.expiry}</span>}</label>
        <label>Security Code*<input name="cvv" inputMode="numeric" autoComplete="off" value={payment.cvv} onChange={handlePaymentChange} onBlur={handlePaymentBlur} aria-invalid={paymentErrors.cvv ? "true" : "false"} />{paymentErrors.cvv && <span className={styles.fieldError}>{paymentErrors.cvv}</span>}</label>
        </div>{paymentErrors.submit && <p role="alert">{paymentErrors.submit}</p>}{paymentSuccess && <p className={styles.success} role="status">{paymentSuccess}</p>}<button className={styles.saveButton} type="submit" disabled={paying}>Pay by Credit Card</button></form>}

      {ledger && activeSection === "records" && !isCaretakerView &&
      <section className={`${styles.panel} ${styles.profileCard} ${styles.billingCard}`} aria-label="Billing">
        <dl className={styles.billingTotals} aria-label="Billing summary">
          <div><dt>Outstanding balance</dt><dd>${remainingBalance.toFixed(2)}</dd></div>
          <div><dt>Total paid</dt><dd>${totalPaid.toFixed(2)}</dd></div>
          {ledger.availableCredit > 0 && <div><dt>Available credit</dt><dd>${ledger.availableCredit.toFixed(2)}</dd></div>}
        </dl>
        <StaffPaymentLedger paymentHistory={paymentHistory} saveBill={saveBill} />
      </section>}

      {ledger && activeSection === "history" &&
      <section className={`${styles.panel} ${styles.profileCard} ${styles.billingCard}`} aria-labelledby="receipts-heading">
        <header className={styles.receiptsHeading}>
          <h2 id="receipts-heading">Payment receipts</h2>
          <p>Total paid <strong>${totalPaid.toFixed(2)}</strong></p>
        </header>
        <PaymentReceipts bills={paymentHistory} saveBill={isCaretakerView ? undefined : saveBill} />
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
