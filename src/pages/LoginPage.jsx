import { useState } from "react";
import LoginForm from "../components/LoginForm";
import TwoFactorForm from "../components/TwoFactorForm";
import AccountRequestForm from "../components/AccountRequestForm";
import { apiRequest } from "../helpers/api";
import styles from "./LoginPage.module.css";

export default function LoginPage({ logIn }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [requestingAccount, setRequestingAccount] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();
    if (!username || !password) {
      setMessage("Please enter a username and password.");
      return;
    }

    if (submitting) return;
    setSubmitting(true);
    try {
      await apiRequest("/api/auth/login", { method: "POST", body: { username, password } });
    } catch (error) {
      setMessage(error.message || "Cannot reach the server. Please try again.");
      return;
    } finally {
      setSubmitting(false);
    }
    setPassword("");
    setMessage("");
    setNeedsVerification(true);
  }

  async function backToLogin() {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } catch {
      // Returning to the login form should not depend on network availability.
    }
    setNeedsVerification(false);
  }

  return (
    <div className={styles.loginPage}>
      <section className={styles.loginIntro}>
        <div className={styles.brandMark}>
          <img
            src="/handprint-image.png"
            alt="Smart Children logo"
            className={styles["logo-image"]}
          />
        </div>

        <h2 className={styles.brand}>Smart Children</h2>
        <p className={styles["admin-header"]}>Childcare Management System</p>
      </section>

      <section className={styles.loginFormArea}>
        {requestingAccount ? (
          <AccountRequestForm onBack={() => setRequestingAccount(false)} />
        ) : needsVerification ? (
          <TwoFactorForm username={username} onVerified={logIn} onBack={backToLogin} />
        ) : (
          <LoginForm
            message={message}
            onPasswordChange={setPassword}
            submitting={submitting}
            onSubmit={handleLogin}
            onUsernameChange={setUsername}
            password={password}
            username={username}
            autoFocus={Boolean(username)}
            onRequestAccount={() => {
              setPassword("");
              setMessage("");
              setRequestingAccount(true);
            }}
          />
        )}
      </section>
    </div>
  );
}
