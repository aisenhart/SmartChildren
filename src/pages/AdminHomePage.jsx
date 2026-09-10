import { Link } from "react-router-dom";
import styles from "./AdminHomePage.module.css";

export default function AdminHomePage({ users }) {
  // Count each role using the users in directory
  const activeUsers = users.filter((user) => !user.isArchived);
  const staffCount = users.filter((user) => user.role === "Staff" && !user.isArchived).length;
  const caretakerCount = users.filter((user) => user.role === "Caretaker" && !user.isArchived).length;
  const adminCount = users.filter((user) => user.role === "Administrator" && !user.isArchived).length;

  return (
    <div>
      <h1 className={styles.brand}>Welcome, Administrator</h1>
      <p className={styles.intro}>
        Manage user accounts and review requests for Smart Children.
      </p>

      <section className={styles.metricsGrid} aria-label="User metrics summary">
        <div className={styles.metricCard}>
          <div className={`${styles.iconWrapper} ${styles.bgBlue}`}>
            <span className="material-symbols-outlined">group</span>
          </div>
          <div className={styles.metricContent}>
            <span className={styles.metricLabel}>Total Users</span>
            <span className={styles.metricValue}>{activeUsers.length}</span>
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={`${styles.iconWrapper} ${styles.bgPurple}`}>
            <span className="material-symbols-outlined">shield_person</span>
          </div>
          <div className={styles.metricContent}>
            <span className={styles.metricLabel}>Administrators</span>
            <span className={styles.metricValue}>{adminCount}</span>
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={`${styles.iconWrapper} ${styles.bgAmber}`}>
            <span className="material-symbols-outlined">badge</span>
          </div>
          <div className={styles.metricContent}>
            <span className={styles.metricLabel}>Staff Members</span>
            <span className={styles.metricValue}>{staffCount}</span>
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={`${styles.iconWrapper} ${styles.bgEmerald}`}>
            <span className="material-symbols-outlined">family_restroom</span>
          </div>
          <div className={styles.metricContent}>
            <span className={styles.metricLabel}>Caretakers</span>
            <span className={styles.metricValue}>{caretakerCount}</span>
          </div>
        </div>
      </section>

      <div className={styles.modulesGrid}>
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <span className="material-symbols-outlined">manage_accounts</span>
            <h2>User Management</h2>
          </div>
          <p className={styles.panelDescription}>
            View user profiles, search the directory, or update contact information.
          </p>
          <div className={styles.panelFooter}>
            <Link className={styles.primaryButton} to="/admin/users">
              Manage Users
              <span className="material-symbols-outlined">arrow_forward</span>
            </Link>
          </div>
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <span className="material-symbols-outlined">pending_actions</span>
            <h2>Account Requests</h2>
          </div>
          <p className={styles.panelDescription}>
            Review requests to add or remove user accounts.
          </p>
          <div className={styles.panelFooter}>
            <Link className={styles.secondaryButton} to="/admin/requests">
              Review Requests
              <span className="material-symbols-outlined">arrow_forward</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
