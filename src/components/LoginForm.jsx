import styles from "./LoginForm.module.css";

export default function LoginForm({
  username,
  password,
  message,
  onUsernameChange,
  onPasswordChange,
  onSubmit,
  autoFocus = false,
}) {
  return (
    <form className={styles.loginBox} onSubmit={onSubmit}>
      <h2 className={styles.loginTitle}>Welcome Back</h2>
      <h3 className={styles.loginSubtitle}>Sign in to access the administrator workspace</h3>
      <p className={styles.demoLogin}>Demo login: admin / admin123</p>

      {message && <p className={styles.errorMessage} role="alert">{message}</p>}

      <label>
        Username
        <input
          autoComplete="username"
          name="username"
          onChange={(event) => onUsernameChange(event.target.value)}
          value={username}
        />
      </label>

      <label>
        Password
        <input
          autoComplete="current-password"
          autoFocus={autoFocus}
          name="password"
          onChange={(event) => onPasswordChange(event.target.value)}
          type="password"
          value={password}
        />
      </label>

      <button className={styles.primaryButton} type="submit">Sign in</button>
    </form>
  );
}
