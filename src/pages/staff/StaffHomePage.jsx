import { Link } from "react-router-dom";
import styles from "./StaffHomePage.module.css";

export default function StaffHomePage({ users, requests, children = [] }) {
  const enrolledChildren = children.filter((child) => !child.isArchived).length;
  const pendingRequests = requests.filter((request) => request.status === "Pending").length;

  return (
    <div className={styles.page}>
      <h1 className={styles.brand}>Welcome, Staff</h1>
      <p className={styles.intro}>
        Review and manage child enrollments, attendance and payments for Smart Children.
      </p>

      <section className={styles.metricsGrid} aria-label="Staff dashboard summary">
        <div className={styles.metricCard}>
          <div className={`${styles.iconWrapper} ${styles.bgBlue}`}>
            <span className="material-symbols-outlined">group</span>
          </div>
          <div className={styles.metricContent}>
            <span className={styles.metricLabel}>Enrolled children</span>
            <span className={styles.metricValue}>{enrolledChildren}</span>
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={`${styles.iconWrapper} ${styles.bgAmber}`}>
            <span className="material-symbols-outlined">pending_actions</span>
          </div>
          <div className={styles.metricContent}>
            <span className={styles.metricLabel}>Pending requests</span>
            <span className={styles.metricValue}>{pendingRequests}</span>
          </div>
        </div>
      </section>

      <div className={styles.modulesGrid}>
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <span className="material-symbols-outlined">folder_open</span>
            <h2>Child Directory</h2>
          </div>
          <p className={styles.panelDescription}>
            Review child profiles, search the directory, and view detailed enrollment information.
          </p>
          <div className={styles.panelFooter}>
            <Link className={styles.primaryButton} to="/staff/directory">
              Browse directory
              <span className="material-symbols-outlined">arrow_forward</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
