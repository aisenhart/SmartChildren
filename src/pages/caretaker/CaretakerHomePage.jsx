import styles from "./CaretakerHomePage.module.css";

export default function CaretakerHomePage({ currentUser }) {
  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Welcome, {currentUser?.firstName || "Caretaker"}</h1>
        <p className={styles.intro}>Keep track of your children, requests, and payments.</p>
      </div>
    </div>
  );
}