import { attendanceStatus, formatDate } from "../../helpers/attendance";
import styles from "./StaffHomePage.module.css";

export default function StaffHomePage({ today, requests, children = [] }) {
  const attendance = { in: 0, out: 0, "not-in": 0 };
  for (const child of children) attendance[attendanceStatus(child.attendanceRecords, today)]++;
  const enrolledChildren = children.filter((child) => !child.isArchived).length;
  const pendingRequests = requests.filter((request) => request.status === "Pending").length;

  return (
    <div className={styles.page}>
      <h1 className={styles.brand}>Welcome, Staff</h1>
      <p className={styles.intro}>
        A quick look at attendance and enrollment for Smart Children.
      </p>

      <section className={styles.metricsGrid} aria-label="Staff dashboard summary">
        <div className={styles.metricCard}>
          <div className={`${styles.iconWrapper} ${styles.bgBlue}`} aria-hidden="true">
            <span className="material-symbols-outlined">group</span>
          </div>
          <div className={styles.metricContent}>
            <span className={styles.metricLabel}>Enrolled children</span>
            <span className={styles.metricValue}>{enrolledChildren}</span>
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={`${styles.iconWrapper} ${styles.bgAmber}`} aria-hidden="true">
            <span className="material-symbols-outlined">pending_actions</span>
          </div>
          <div className={styles.metricContent}>
            <span className={styles.metricLabel}>Pending requests</span>
            <span className={styles.metricValue}>{pendingRequests}</span>
          </div>
        </div>
      </section>

      <section className={styles.panel} aria-labelledby="today-heading">
        <div className={styles.panelHeader}>
          <h2 id="today-heading">Today's attendance</h2>
          <p>{formatDate(today)}</p>
        </div>
        <dl className={styles.attendanceCounts}>
          <div>
            <dt>Checked in now</dt>
            <dd className={styles.checkedIn}>{attendance.in}</dd>
          </div>
          <div>
            <dt>Checked out</dt>
            <dd>{attendance.out}</dd>
          </div>
          <div>
            <dt>Not checked in</dt>
            <dd>{attendance["not-in"]}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
