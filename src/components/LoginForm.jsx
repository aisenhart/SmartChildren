import styles from "./LoginForm.module.css";

export default function LoginForm({
  username,
  password,
  message,
  onUsernameChange,
  onPasswordChange,
  onSubmit,
}) {
  return (
    <form className={styles.loginBox} onSubmit={onSubmit}>
      <h2 className={styles.loginTitle}>Welcome Back</h2>
      <h3 className={styles.loginSubtitle}>Sign in to access the administrator workspace</h3>
      <p className={styles.demoLogin}>Demo login: admin / admin123</p>

      {message && <p className={styles.errorMessage}>{message}</p>}

      <label>
        Username
        <input
          onChange={(event) => onUsernameChange(event.target.value)}
          value={username}
        />
      </label>

      <label>
        Password
        <input
          onChange={(event) => onPasswordChange(event.target.value)}
          type="password"
          value={password}
        />
      </label>

      <button className={styles.primaryButton} type="submit">Sign in</button>
    </form>
  );
}
