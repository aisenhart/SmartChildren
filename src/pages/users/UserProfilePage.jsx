import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { formatPhoneNumber } from "../../helpers/userContact";
import { apiRequest } from "../../helpers/api";
import styles from "./Users.module.css";

export default function UserProfilePage({ users, requestRemoval, currentUser, isSelfProfile = false, backPath = "/admin/users" }) {
  const { username } = useParams();
  const user = isSelfProfile
    ? users.find((item) => item.username === currentUser?.username)
    : users.find((item) => item.username === username);

  if (!user || user.isArchived) {
    return (
      <div className={`${styles.page} ${styles.profilePage}`}>
        <h1>User not found</h1>
        <Link to={backPath}>Back</Link>
      </div>
    );
  }

  return <ProfileDetails key={user.username} {...{ user, requestRemoval, isSelfProfile, backPath }} />;
}

function ProfileDetails({ user, requestRemoval, isSelfProfile, backPath }) {
  const location = useLocation();
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [isRemoving, setIsRemoving] = useState(false);
  const fullName = `${user.firstName} ${user.lastName}`.trim() || "Administrator";
  const removalNote = user.role === "Administrator"
    ? "Administrator accounts cannot be removed."
    : user.isPrimaryCaretaker
      ? "This user is a primary caretaker. Remove their associated child before removing this account."
      : "";

  async function handleRemove() {
    if (!window.confirm(`Request removal of ${user.username}? An administrator will review the request.`)) {
      return;
    }

    try {
      setIsRemoving(true);
      setError("");
      if (isSelfProfile) await apiRequest("/api/account-removal-requests", { method: "POST" });
      else await requestRemoval(user.username);
      setSubmitted(true);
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
          {user.role !== "Administrator" && <>
          <dt>First name</dt><dd>{user.firstName}</dd>
          <dt>Last name</dt><dd>{user.lastName}</dd>
          <dt>Phone</dt><dd>{formatPhoneNumber(user.phone ?? "") || "—"}</dd>
          {user.role === "Caretaker" && <><dt>Mailing address</dt><dd>{user.address || "—"}</dd></>}
          </>}
        </dl>
        <div className={styles.profileActions}>
            {!isSelfProfile && (
              <Link className={styles.editLink} to={`/admin/users/${encodeURIComponent(user.username)}/edit`}>Edit contact information</Link>
            )}
            {user.role !== "Administrator" && <button
              type="button"
              className={styles.removeButton}
              onClick={handleRemove}
              disabled={submitted || isRemoving}
              aria-describedby={removalNote ? "removal-note" : undefined}
            >
              {isRemoving ? "Submitting..." : "Request account removal"}
            </button>}
          </div>
          {submitted && <p role="status">Your removal request is pending administrator review.</p>}
          {removalNote && user.role !== "Administrator" && (
            <p id="removal-note" className={styles.removalNote}>
              {removalNote}
            </p>
          )}
      </section>
    </div>
  );
}
