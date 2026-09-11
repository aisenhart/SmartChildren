import { useEffect, useRef, useState } from "react";
import formStyles from "./LoginForm.module.css";
import styles from "./TwoFactorForm.module.css";


const DEMO_CODE = "123456";

export default function TwoFactorForm({ username, onVerified, onBack }) {
  const [code, setCode] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (resendSeconds === 0) return;
    const timer = setTimeout(() => setResendSeconds(resendSeconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  useEffect(() => {
    if (!verified) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(onVerified);
    });
    return () => cancelAnimationFrame(frame);
  }, [verified, onVerified]);

  function verify(event) {
    event.preventDefault();
    if (verified) return;

    if (!/^\d{6}$/.test(code)) {
      setError("Enter all 6 digits from your sign-in email.");
      inputRef.current?.focus();
      return;
    }

    if (code !== DEMO_CODE) {
      setError("That code doesn't match. Check your email and try again, or request a new code.");
      inputRef.current?.focus();
      inputRef.current?.select();
      return;
    }

    setError("");
    setVerified(true);
  }

  function resendCode() {
    if (verified || resendSeconds > 0) return;
    setError("");
    setCode("");
    setResendSeconds(30);
    inputRef.current?.focus();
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
          <path d="m3 7 9 6 9-6" />
        </svg>
      </div>

      <header className={styles.heading}>
        <h1 id="verification-title">Check your email</h1>
        <p>Enter the 6-digit code from your email.</p>
      </header>

      <p className={styles.account}>Signing in as <strong>{username}</strong></p>

      <label htmlFor="verification-code">
        Email verification code
        <input
          ref={inputRef}
          id="verification-code"
          name="verification-code"
          className={styles.codeInput}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          spellCheck={false}
          placeholder="000000"
          value={code}
          readOnly={verified}
          aria-required="true"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "verification-feedback" : undefined}
          onChange={(event) => {
            setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
            setError("");
          }}
        />
      </label>

      {error && (
        <p id="verification-feedback" className={styles.feedback} role="alert">
          {error}
        </p>
      )}

      <button className={formStyles.primaryButton} type="submit" disabled={verified} data-verified={verified}>
        {verified ? "✓ Verified" : "Verify and sign in"}
      </button>

      <div className={styles.resendArea}>
        <p>Didn't get the email? Check your spam folder.</p>
        <button className={styles.textButton} type="button" onClick={resendCode} disabled={verified || resendSeconds > 0}>
          {resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : "Resend code"}
        </button>
      </div>

      <button className={`${styles.textButton} ${styles.backButton}`} type="button" onClick={onBack} disabled={verified}>
        <span aria-hidden="true">← </span>Back to sign in
      </button>
    </form>
  );
}
