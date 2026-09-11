import { useState } from "react";
import LoginForm from "../components/LoginForm";
import TwoFactorForm from "../components/TwoFactorForm";
import styles from "./LoginPage.module.css";

export default function LoginPage({ logIn, adminPassword }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);

  function handleLogin(event) {
    event.preventDefault();

    if (!username || !password) {
      setMessage("Please enter a username and password.");
      return;
    }

    if (username !== "admin" || password !== adminPassword) {
      setMessage("The username or password is incorrect.");
      return;
    }

    setPassword("");
    setMessage("");
    setNeedsVerification(true);
  }

  function backToLogin() {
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
        <p className={styles["admin-header"]}>Administrator Portal</p>
      </section>

      <section className={styles.loginFormArea}>
        {needsVerification ? (
          <TwoFactorForm username={username} onVerified={logIn} onBack={backToLogin} />
        ) : (
          <LoginForm
            message={message}
            onPasswordChange={setPassword}
            onSubmit={handleLogin}
            onUsernameChange={setUsername}
            password={password}
            username={username}
            autoFocus={Boolean(username)}
          />
        )}
      </section>
    </div>
  );
}
