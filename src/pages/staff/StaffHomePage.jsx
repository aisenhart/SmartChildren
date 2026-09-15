import styles from "./StaffHomePage.module.css";

export default function StaffHomePage({ users, requests }) {
  const activeUsers = users.filter((user) => !user.isArchived);
  const pendingRequests = requests.filter((request) => request.status === "Pending");

  return (
    <div className={styles.page}>
      <h1>Welcome, Staff</h1>
      <p className={styles.intro}>
        View the latest account activity and stay connected to the Smart Children team.
      </p>

      <section className={styles.metrics} aria-label="Staff dashboard summary">
        <div className={styles.metric}>
          <span className="material-symbols-outlined">group</span>
          <div>
            <strong>{activeUsers.length}</strong>
            <span>Active users</span>
          </div>
        </div>
        <div className={styles.metric}>
          <span className="material-symbols-outlined">pending_actions</span>
          <div>
            <strong>{pendingRequests.length}</strong>
            <span>Pending requests</span>
          </div>
        </div>
      </section>

      <section className={styles.panel}>
        <span className="material-symbols-outlined">task_alt</span>
        <div>
          <h2>Staff workspace</h2>
          <p>Your account is ready. Use this dashboard to keep track of the current workspace summary.</p>
        </div>
      </section>
    </div>
  );
}
