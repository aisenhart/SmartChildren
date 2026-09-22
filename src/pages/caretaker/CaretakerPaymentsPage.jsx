import styles from "./CaretakerHomePage.module.css";

export default function CaretakerPaymentsPage() {
  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Payments and Billing</h1>
        <p className={styles.intro}>Payment and billing details will be available here.</p>
      </div>
    </div>
  );
}