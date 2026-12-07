import styles from "./LoginForm.module.css";
import { useState } from "react";

export default function LoginForm({
  username,
  password,
  message,
  onUsernameChange,
  onPasswordChange,
  onSubmit,
  submitting,
  onRequestAccount,
  autoFocus = false,
}) {

  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});

  function validateField(fieldName, value) {
    let errorMsg = "";

    if (fieldName === "username" && !value.trim()) {
      errorMsg = "Username is required.";
    }

    if (fieldName === "password" && !value) {
      errorMsg = "Password is required.";
    }

    setErrors((prev) => ({ ...prev, [fieldName]: errorMsg }));
  }

  function handleBlur(fieldName, value) {
    setTouched((prev) => ({ ...prev, [fieldName]: true }));
    validateField(fieldName, value);
  }

  return (
    <form className={styles.loginBox} onSubmit={onSubmit}>
      <h2 className={styles.loginTitle}>Welcome to Smart Children</h2>
      <p className={styles.loginSubtitle}>Enter your username and password. We’ll email you a sign-in code.</p>

      {message && <p className={styles.errorMessage} role="alert">{message}</p>}

      <div className={styles.fieldGroup}>
        <label htmlFor="username">Username</label>
        <input
          autoComplete="username"
          name="username"
          id="username"
          onChange={(event) => {
            onUsernameChange(event.target.value);
            if (touched.username) validateField("username", event.target.value);
          }}
          onBlur={(event) => handleBlur("username", event.target.value)}
          value={username}
          className={touched.username && errors.username ? styles.inputError : ""}
        />
        {touched.username && errors.username && (
          <span className={styles.fieldError}>{errors.username}</span>
        )}
      </div>

      <div className={styles.fieldGroup}>
        <label htmlFor="password">Password</label>
        <input
          autoComplete="current-password"
          autoFocus={autoFocus}
          name="password"
          id="password"
          type="password"
          onChange={(event) => {
            onPasswordChange(event.target.value);
            if (touched.password) validateField("password", event.target.value);
          }}
          onBlur={(event) => handleBlur("password", event.target.value)}
          value={password}
          className={touched.password && errors.password ? styles.inputError : ""}
        />
        {touched.password && errors.password && (
          <span className={styles.fieldError}>{errors.password}</span>
        )}
      </div>

      <button className={styles.primaryButton} type="submit" disabled={submitting}>{submitting ? "Signing in..." : "Sign in"}</button>
      <button type="button" onClick={onRequestAccount} disabled={submitting}>Request an account</button>
    </form>
  );
}
