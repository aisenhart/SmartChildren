import { useEffect, useRef, useState } from "react";
import formStyles from "./LoginForm.module.css";
import styles from "./TwoFactorForm.module.css";
import { apiRequest } from "../helpers/api";

export default function TwoFactorForm({ username, onVerified, onBack }) {
  const [code, setCode] = useState("");
  const [resendSeconds, setResendSeconds] = useState(30);
  const [resent, setResent] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (resendSeconds === 0) return;
    const timer = setTimeout(() => setResendSeconds(resendSeconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  async function verify(event) {
    event.preventDefault();
    if (pending) return;
    if (!/^\d{4}$/.test(code)) {
      setError("Enter all four digits from your latest sign-in email.");
      inputRef.current?.focus();
      return;
    }
    setError("");
    setPending(true);
    try {
      const user = await apiRequest("/api/auth/verify", { method: "POST", body: { code } });
      onVerified(user);
    } catch (error) {
      setError(error.message);
      inputRef.current?.focus();
      inputRef.current?.select();
    } finally {
      setPending(false);
    }
  }

  async function resendCode() {
    if (pending || resendSeconds > 0) return;
    setPending(true);
    setError("");
    setResent(false);
    try {
      await apiRequest("/api/auth/resend", { method: "POST" });
      setCode("");
      setResendSeconds(30);
      setResent(true);
      inputRef.current?.focus();
    } catch (error) {
      setError(error.status === 503 ? "We couldn’t email a new code. Go back to sign in and try again." : error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className={`${formStyles.loginBox} ${styles.verificationBox}`}
      onSubmit={verify}
      aria-labelledby="verification-title"
      noValidate
    >
      <div className={styles.steps} aria-label="Sign-in progress">
        <span><span aria-hidden="true">✓ </span>Sign in</span>
        <span className={styles.stepRule} aria-hidden="true" />
        <span aria-current="step">Verify identity</span>
      </div>

      <div className={styles.securityIcon} aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 6 9 7 9-7" />
        </svg>
      </div>

      <header className={styles.heading}>
        <h1 id="verification-title">Verify your sign-in</h1>
        <p>Open the <a href="http://127.0.0.1:1080" target="_blank" rel="noreferrer">demo inbox</a> and enter the four-digit code from your latest sign-in email.</p>
      </header>

      <p className={styles.account}>Signing in as <strong>{username}</strong></p>

      <label htmlFor="verification-code">
        Verification code
        <input
          ref={inputRef}
          id="verification-code"
          name="verification-code"
          className={styles.codeInput}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          spellCheck={false}
          placeholder="0000"
          maxLength={4}
          value={code}
          readOnly={pending}
          aria-required="true"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "verification-feedback" : undefined}
          onChange={(event) => {
            setCode(event.target.value.replace(/\D/g, "").slice(0, 4));
            setError("");
          }}
        />
      </label>

      {error && (
        <p id="verification-feedback" className={styles.feedback} role="alert">
          {error}
        </p>
      )}

      <button className={formStyles.primaryButton} type="submit" disabled={pending}>
        Verify and sign in
      </button>

      <div className={styles.resendArea}>
        <p role="status">{resent ? "A new code was emailed. Use it within five minutes." : "The code expires in five minutes."}</p>
        <button className={styles.textButton} type="button" onClick={resendCode} disabled={pending || resendSeconds > 0}>
          {resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : "Resend code"}
        </button>
      </div>

      <button className={`${styles.textButton} ${styles.backButton}`} type="button" onClick={onBack} disabled={pending}>
        <span aria-hidden="true">← </span>Back to sign in
      </button>
    </form>
  );
}
