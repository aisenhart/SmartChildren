import { useState } from "react";
import LoginForm from "../components/LoginForm";
import TwoFactorForm from "../components/TwoFactorForm";
import AccountRequestForm from "../components/AccountRequestForm";
import { sampleUsers } from "../data/sampleUsers";
import styles from "./LoginPage.module.css";

export default function LoginPage({ logIn, adminPassword, staffPassword, caretakerPassword }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const [pendingUser, setPendingUser] = useState(null);
  const [requestingAccount, setRequestingAccount] = useState(false);

  function handleLogin(event) {
    event.preventDefault();
    if (!username || !password) {
      setMessage("Please enter a username and password.");
      return;
    }

    const user = sampleUsers.find((item) => item.username === username && !item.isArchived);
    const validPassword = user?.role === "Administrator"
      ? password === adminPassword
      : user?.role === "Staff"
        ? password === staffPassword
        : user?.role === "Caretaker" && password === caretakerPassword;

    if (!user || !validPassword || !["Administrator", "Staff", "Caretaker"].includes(user.role)) {
      setMessage("The username or password is incorrect.");
      return;
    }

    setPendingUser(user);
    setPassword("");
    setMessage("");
    setNeedsVerification(true);
  }

  function backToLogin() {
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
