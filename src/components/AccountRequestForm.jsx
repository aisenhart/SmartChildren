import { useState } from "react";
import { validName, nameMessage } from "../helpers/admission";
import { apiRequest } from "../helpers/api";
import styles from "./LoginForm.module.css";

export default function AccountRequestForm({ onBack }) {
  const [role, setRole] = useState("Caretaker");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    const body = Object.fromEntries(new FormData(event.currentTarget));
    for (const field of ["firstName", "lastName"]) {
      if (!validName(body[field])) {
        setError(`${field === "firstName" ? "First name" : "Last name"}: ${nameMessage}`);
        event.currentTarget.elements.namedItem(field)?.focus();
        return;
      }
    }
    setIsSubmitting(true);
    try {
      await apiRequest("/api/account-requests", {
        method: "POST",
        body,
      });
      setSubmitted(true);
    } catch (error) {
      setError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <section className={styles.loginBox} aria-labelledby="request-sent-title">
        <h1 id="request-sent-title" className={styles.loginTitle}>Account request submitted</h1>
        <p role="status">After an administrator approves your request, check the <a href="http://127.0.0.1:1080" target="_blank" rel="noreferrer">demo inbox</a> for an email with your username and temporary password.</p>
        <button type="button" onClick={onBack}>Back to sign in</button>
      </section>
    );
  }

  return (
    <form className={styles.loginBox} onSubmit={submit} aria-labelledby="account-request-title">
      <h1 id="account-request-title" className={styles.loginTitle}>Request an account</h1>
      <p>An administrator will review your request. All fields are required.</p>

      <label htmlFor="request-first-name">
        First name
        <input id="request-first-name" name="firstName" autoComplete="given-name" maxLength={50} required />
      </label>
      <label htmlFor="request-last-name">
        Last name
        <input id="request-last-name" name="lastName" autoComplete="family-name" maxLength={50} required />
      </label>
      <label htmlFor="request-email">
        Email
        <input id="request-email" name="email" type="email" autoComplete="email" maxLength={254} required />
      </label>
      <label htmlFor="request-phone">
        Phone
        <input id="request-phone" name="phone" type="tel" autoComplete="tel-national" placeholder="469-555-0102" required />
      </label>
      <label htmlFor="request-role">
        Requested role
        <select id="request-role" name="requestedRole" value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="Caretaker">Caretaker</option>
          <option value="Staff">Staff</option>
        </select>
      </label>
      {role === "Caretaker" && (
        <label htmlFor="request-address">
          Mailing address
          <input id="request-address" name="mailingAddress" maxLength={250} placeholder="123 Main St, Dallas, TX 75201" aria-describedby="request-address-hint" required />
          <span id="request-address-hint" className={styles.fieldHint}>Include street, city, state and ZIP, separated by commas as shown above.</span>
        </label>
      )}

      {error && <p className={styles.errorMessage} role="alert">{error}</p>}
      <button className={styles.primaryButton} type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Submitting..." : "Submit account request"}
      </button>
      <button type="button" onClick={onBack}>Back to sign in</button>
    </form>
  );
}
