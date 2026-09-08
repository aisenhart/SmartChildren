import { Link, useLocation, useParams } from "react-router-dom";
import styles from "./Users.module.css";

export default function UserProfilePage({ users }) {
  const { firstName, lastName } = useParams();
  const location = useLocation();
  const user = users.find((item) => item.firstName === firstName && item.lastName === lastName);

  if (!user) {
    return (
      <div className={styles.page}>
        <h1>User not found</h1>
        <Link to="/admin/users">Back to users</Link>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Link to="/admin/users">Back to users</Link>
      <h1>{`${user.firstName} ${user.lastName}`.trim() || "Administrator"}</h1>

      {location.state?.saved && (
        <p className={styles.success} role="status">Contact information saved.</p>
      )}


      <section className={styles.panel}>
        <h2>Profile details</h2>
        <dl className={styles.details}>
          <dt>Username</dt><dd>{user.username}</dd>
          <dt>Role</dt><dd>{user.role}</dd>
          <dt>Email</dt><dd>{user.email}</dd>
          <dt>First name</dt><dd>{user.firstName}</dd>
          <dt>Last name</dt><dd>{user.lastName}</dd>
          <dt>Phone</dt><dd>{user.phone}</dd>
          <dt>Mailing address</dt><dd>{user.address}</dd>
        </dl>
        <Link to={`/admin/users/${encodeURIComponent(firstName)}/${encodeURIComponent(lastName)}/edit`}>Edit contact information</Link>
      </section>
    </div>
  );
}
