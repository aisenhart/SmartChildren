import styles from "./AdminHomePage.module.css";

export default function AdminHomePage() {
  return (
    <div className={styles.page}>
      <h1>Welcome, Administrator</h1>

      <section className={styles.welcomeCard}>
        <h2>Information / welcome card</h2>
        <p>Important Info</p>
      </section>
    </div>
  );
}
