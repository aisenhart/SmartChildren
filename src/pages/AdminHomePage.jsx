import { Link } from "react-router-dom";
import NewRequestAlert from "../components/NewRequestAlert";
import styles from "./AdminHomePage.module.css";

export default function AdminHomePage({ users }) {
  // Count each role using the users in directory
  const staffCount = users.filter((user) => user.role === "Staff").length;
  const caretakerCount = users.filter((user) => user.role === "Caretaker").length;
  const adminCount = users.filter((user) => user.role === "Administrator").length;

  return (
    <div>
      <h1 className={styles.brand}>Welcome, Administrator</h1>
      <p className={styles.intro}>
        Manage user accounts and review requests for Smart Children.
      </p>

      <section className={styles.panel} aria-labelledby="users-heading">
        <h2 id="users-heading">User overview</h2>
        <p>View user profiles, search the directory, or update contact information.</p>

        <dl className={styles.counts}>
          <div>
            <dt>Total users</dt>
            <dd>{users.length}</dd>
          </div>
          <div>
            <dt>Administrators</dt>
            <dd>{adminCount}</dd>
          </div>
          <div>
            <dt>Staff</dt>
            <dd>{staffCount}</dd>
          </div>
          <div>
            <dt>Caretakers</dt>
            <dd>{caretakerCount}</dd>
          </div>
        </dl>

        <Link className={styles.buttonLink} to="/admin/users">Manage users</Link>
      </section>

      <section className={styles.panel} aria-labelledby="requests-heading">
        <h2 id="requests-heading">Account requests</h2>
        <p>Review requests to add or remove user accounts.</p>

        {/* Replace this with a Requests link */}
      </section>
    </div>
    <section><NewRequestAlert /></section>
    
</div>
  );
}
