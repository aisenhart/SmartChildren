import styles from "./StaffHomePage.module.css";

export default function StaffHomePage({ users, requests, children = [] }) {
  const activeChildren = children.filter((child) => !child.isArchived);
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

      <section className={styles.directory} aria-labelledby="children-directory-title">
        <div className={styles.directoryHeader}>
          <div>
            <h2 id="children-directory-title">Children Directory</h2>
            <p>Enrolled children are added here after admission.</p>
          </div>
          <strong>{activeChildren.length}</strong>
        </div>
        {activeChildren.length > 0 ? (
          <div className={styles.childList}>
            {activeChildren.map((child) => (
              <div className={styles.childRow} key={child.requestId}>
                <span className="material-symbols-outlined">child_care</span>
                <div>
                  <strong>{child.firstName} {child.lastName}</strong>
                  <span>Date of birth: {child.dateOfBirth || "Not provided"}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className={styles.emptyDirectory}>No children have been enrolled yet.</p>
        )}
      </section>
    </div>
  );
}
