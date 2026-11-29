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
  const [pendingUser, setPendingUser] = useState(null);
  const [requestingAccount, setRequestingAccount] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();
    if (!username || !password) {
      setMessage("Please enter a username and password.");
      return;
    }

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setMessage(response.status === 401 ? "The username or password is incorrect." : body.error || "Unable to sign in.");
        return;
      }
      setPendingUser(await response.json());
    } catch {
      setMessage("Cannot reach the server. Please try again.");
      return;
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
    setPendingUser(null);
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
          <TwoFactorForm username={pendingUser.username} onVerified={() => logIn(pendingUser)} onBack={backToLogin} />
        ) : (
          <LoginForm
            message={message}
            onPasswordChange={setPassword}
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
