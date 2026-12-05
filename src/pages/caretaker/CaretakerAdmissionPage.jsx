import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { validateAdmission } from "../../helpers/admission.js";
import { formatPhoneNumber } from "../../helpers/userContact.js";
import styles from "./CaretakerHomePage.module.css";

const emptyChild = () => ({ firstName: "", lastName: "", dateOfBirth: "", additionalCaretakers: [] });

export default function CaretakerAdmissionPage({ currentUser, addRequest }) {
  const [draft, setDraft] = useState(emptyChild);
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(null);
  const nextCaretakerKey = useRef(1);
  const feedbackRef = useRef(null);
  const primaryErrors = Object.entries(errors).filter(([name]) => name.startsWith("primaryCaretaker."));

  function field(name, label, type = "text", index) {
    const secondary = index !== undefined;
    const path = secondary ? `additionalCaretakers.${index}.${name}` : name;
    const value = secondary ? draft.additionalCaretakers[index][name] : draft[name];
    function updateField(value) {
      setDraft((current) => secondary ? { ...current, additionalCaretakers: current.additionalCaretakers.map((person, i) =>
        i === index ? { ...person, [name]: value } : person) } : { ...current, [name]: value });
      setErrors((current) => ({ ...current, [path]: "" }));
      setSaveError("");
    }
    return <div className={styles.admissionField} key={name}>
      <label htmlFor={path}>{label}</label>
      <input id={path} name={path} type={type} value={value} required
        maxLength={["firstName", "lastName"].includes(name) ? 50 : name === "mailingAddress" ? 255 : undefined}
        autoComplete="off" aria-invalid={Boolean(errors[path])}
        aria-describedby={errors[path] ? `${path}-error` : undefined}
        placeholder={name === "mailingAddress" ? "123 Main St, Dallas, TX 75201" : undefined}
        onChange={(event) => updateField(event.target.value)}
        onBlur={() => setErrors((current) => ({ ...current, [path]: validateAdmission(draft, currentUser).errors[path] || "" }))} />
      {errors[path] && <p id={`${path}-error`} className={styles.fieldError}>{errors[path]}</p>}
    </div>;
  }

  async function submit(event) {
    event.preventDefault();
    if (submitted || isSubmitting) return;
    setSaveError("");
    const result = validateAdmission(draft, currentUser);
    setErrors(result.errors);
    if (Object.keys(result.errors).length) {
      const firstField = Object.keys(result.errors).find((name) => !name.startsWith("primaryCaretaker."));
      if (firstField) event.currentTarget.elements.namedItem(firstField)?.focus();
      else feedbackRef.current?.focus();
      return;
    }
    try {
      setIsSubmitting(true);
      await addRequest(result.request);
      setSubmitted(result.request);
    }
    catch (error) { setSaveError(error.message); }
    finally { setIsSubmitting(false); }
  }

  return <div className={styles.page}>
    <header>
      <h1 className={styles.brand}>Admit a Child</h1>
      <p className={styles.intro}>Request admission for a child. Staff will review your request before enrollment.</p>
    </header>
    {!currentUser || currentUser.isArchived ? (
      <p role="alert">Your caretaker account is no longer active. Please sign in with an active caretaker account.</p>
    ) : submitted ? (
      <section className={`${styles.panel} ${styles.admissionForm}`} aria-labelledby="admission-success">
        <h2 id="admission-success">Admission request submitted</h2>
        <p role="status">Your request for <strong>{submitted.firstName} {submitted.lastName}</strong> is pending staff review. The child will be enrolled after approval.</p>
        <div className={styles.admissionActions}>
          <button className={styles.primaryButton} onClick={() => { setDraft(emptyChild()); setErrors({}); setSubmitted(null); }}>Request another admission</button>
          <Link className={styles.secondaryButton} to="/caretaker">Back to home</Link>
        </div>
      </section>
    ) : (
      <form className={`${styles.panel} ${styles.admissionForm}`} onSubmit={submit} noValidate>
        <p className={styles.intro}>All fields are required unless marked optional.</p>
        <fieldset className={styles.admissionSection}>
          <legend>Child information</legend>
          <div className={styles.admissionGrid}>
            {field("firstName", "First name")}
            {field("lastName", "Last name")}
            {field("dateOfBirth", "Date of birth", "date")}
          </div>
        </fieldset>
        <section aria-labelledby="primary-caretaker-heading">
          <h2 id="primary-caretaker-heading">Primary caretaker</h2>
          <p className={styles.intro}>You will be this child’s primary caretaker. These details come from your account.</p>
          <dl className={styles.caretakerDetails}>
            <dt>Name</dt><dd>{currentUser.firstName} {currentUser.lastName}</dd>
            <dt>Email</dt><dd>{currentUser.email || "Not provided"}</dd>
            <dt>Phone</dt><dd>{formatPhoneNumber(currentUser.phone) || "Not provided"}</dd>
            <dt>Mailing address</dt><dd>{currentUser.address || "Not provided"}</dd>
          </dl>
          <div ref={feedbackRef} tabIndex={-1}>
            {primaryErrors.length > 0 && <p className={styles.fieldError} role="alert">Your account contact information needs correction before submitting. Ask an administrator to update your profile. {primaryErrors.map(([, message]) => message).join(" ")}</p>}
          </div>
        </section>
        <section aria-labelledby="secondary-caretakers-heading">
          <h2 id="secondary-caretakers-heading">Secondary caretakers (optional)</h2>
          {draft.additionalCaretakers.map((person, index) => <fieldset className={styles.admissionSection} key={person.key}>
            <legend>Secondary caretaker {index + 1}</legend>
            <div className={styles.admissionGrid}>
              {field("firstName", "First name", "text", index)}
              {field("lastName", "Last name", "text", index)}
              {field("email", "Email", "email", index)}
              {field("phone", "Phone", "tel", index)}
              {field("mailingAddress", "Mailing address", "text", index)}
            </div>
            <button type="button" className={styles.secondaryButton} onClick={() => {
              setDraft((current) => ({ ...current, additionalCaretakers: current.additionalCaretakers.filter((item) => item.key !== person.key) }));
              setErrors((current) => Object.fromEntries(Object.entries(current).filter(([path]) => !path.startsWith("additionalCaretakers."))));
            }}>Remove secondary caretaker {index + 1}</button>
          </fieldset>)}
          <button type="button" className={styles.secondaryButton} onClick={() => {
            const person = { key: nextCaretakerKey.current++, firstName: "", lastName: "", email: "", phone: "", mailingAddress: "" };
            setDraft((current) => ({ ...current, additionalCaretakers: [...current.additionalCaretakers, person] }));
          }}>Add secondary caretaker</button>
        </section>
        {saveError && <p className={styles.fieldError} role="alert">{saveError}</p>}
        <div className={styles.admissionActions}>
          <button className={styles.primaryButton} type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Submitting..." : "Submit admission request"}
          </button>
          <Link className={styles.secondaryButton} to="/caretaker">Cancel</Link>
        </div>
      </form>
    )}
  </div>;
}
