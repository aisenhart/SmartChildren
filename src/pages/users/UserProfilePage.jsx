import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { formatPhoneNumber } from "../../helpers/userContact";
import styles from "./Users.module.css";

export default function UserProfilePage({ users, removeUser, currentUser, isSelfProfile = false, backPath = "/admin/users" }) {
  const { firstName, lastName } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [isRemoving, setIsRemoving] = useState(false);
  const user = isSelfProfile
    ? users.find((item) => item.username === currentUser?.username)
    : users.find((item) => item.firstName === firstName && item.lastName === lastName);

  if (!user || user.isArchived) {
    return (
      <div className={`${styles.page} ${styles.profilePage}`}>
        <h1>User not found</h1>
        <Link to={backPath}>Back</Link>
      </div>
    );
  }

  const fullName = `${user.firstName} ${user.lastName}`.trim() || "Administrator";
  const removalNote = user.role === "Administrator"
    ? "Administrator accounts cannot be removed."
    : user.isPrimaryCaretaker
      ? "This user is a primary caretaker. Remove their associated child before removing this account."
      : "";

  async function handleRemove() {
    if (!window.confirm(`Remove ${fullName}? This will archive their account and remove them from the user directory.`)) {
      return;
    }

    try {
      setIsRemoving(true);
      await removeUser(firstName, lastName);
      navigate("/admin/users", { replace: true, state: { removed: fullName } });
    } catch (error) {
      setError(error.message);
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <div className={`${styles.page} ${styles.profilePage}`}>
      <Link to={backPath}>Back</Link>
      <h1>{fullName}</h1>

      {location.state?.saved && (
        <p className={styles.success} role="status">Contact information saved.</p>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}

      <section className={`${styles.panel} ${styles.profilePanel}`}>
        <h2>Profile details</h2>
        <dl className={styles.details}>
          <dt>Username</dt><dd>{user.username}</dd>
          <dt>Role</dt><dd>{user.role}</dd>
          <dt>Email</dt><dd>{user.email || "—"}</dd>
          <dt>First name</dt><dd>{user.firstName}</dd>
          <dt>Last name</dt><dd>{user.lastName}</dd>
          <dt>Phone</dt><dd>{formatPhoneNumber(user.phone ?? "") || "—"}</dd>
          <dt>Mailing address</dt><dd>{user.address || "—"}</dd>
        </dl>
        {!isSelfProfile && <>
          <div className={styles.profileActions}>
            {user.role !== "Administrator" && (
              <Link className={styles.editLink} to={`/admin/users/${encodeURIComponent(firstName)}/${encodeURIComponent(lastName)}/edit`}>Edit contact information</Link>
            )}
            <button
              type="button"
              className={styles.removeButton}
              onClick={handleRemove}
              disabled={Boolean(removalNote) || isRemoving}
              aria-describedby={removalNote ? "removal-note" : undefined}
            >
              {isRemoving ? "Removing..." : "Remove user"}
            </button>
          </div>
          {removalNote && (
            <p id="removal-note" className={styles.removalNote}>
              {removalNote}
            </p>
          )}
        </>}
      </section>
    </div>
  );
}
