import { NavLink } from "react-router-dom";
import styles from "./SideMenu.module.css";

export default function SideMenu({ currentUser, logOut, onOpenPasswordModal, role = "Administrator", isPrimaryCaretaker = false }) {
  const isStaff = role === "Staff";
  const isCaretaker = role === "Caretaker";
  const profilePath = role === "Administrator"
    ? `/admin/users/${encodeURIComponent(currentUser.firstName)}/${encodeURIComponent(currentUser.lastName)}`
    : `/${role.toLowerCase()}/profile`;

  function links() {
    if (isStaff) {
      return (
        <>
          <NavLink
            className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
            end
            to="/staff"
          >
            Home
          </NavLink>

          <NavLink
            className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
            to="/staff/attendance"
          >
            Attendance
          </NavLink>


          <NavLink
            className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
            to="/staff/directory"
          >
            Child Directory
          </NavLink>

                    <NavLink
            className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
            to="/staff/requests"
          >
            Requests
          </NavLink>
        </>
      );
    }

    if (isCaretaker) {
      return (
        <>
          <NavLink
            className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
            end
            to="/caretaker"
          >
            Home
          </NavLink>
          <NavLink
            className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
            to="/caretaker/children"
          >
            {isPrimaryCaretaker ? "My Children Directory" : "Caretaker Directory"}
          </NavLink>
          {isPrimaryCaretaker && (
            <NavLink
              className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
              to="/caretaker/requests/new"
            >
              Admit Child
            </NavLink>
          )}
        </>
      );
    }

    return (
      <>
        <NavLink
          className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
          end
          to="/admin"
        >
          Home
        </NavLink>

        <NavLink
          className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
          to="/admin/requests"
        >
          Requests
        </NavLink>

        <NavLink
          className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
          to="/admin/users"
        >
          Users
        </NavLink>
      </>
    );
  }

  return (
    <aside className={styles.sideNav}>
      <div>
        <div className={styles.brandMark}>
          <img
            src="/handprint-image.png"
            alt="Smart Children logo"
            className={styles["logo-image"]}
          />
        </div>
        <strong className={styles.brand}>Smart Children</strong>
        <p>{isStaff ? "Staff Portal" : isCaretaker ? "Caretaker Portal" : "Administrator Portal"}</p>
      </div>

      <section className={styles.signedInUser} aria-label="Signed-in user">
        <span>Signed in as</span>
        <strong>{[currentUser.firstName, currentUser.lastName].filter(Boolean).join(" ") || currentUser.username}</strong>
        <span>{currentUser.username}</span>
        <NavLink
          className={({ isActive }) => `${styles.profileLink} ${isActive ? styles.profileLinkActive : ""}`}
          to={profilePath}
        >
          View Profile
        </NavLink>
      </section>

      <nav className={styles.nav}>{links()}</nav>

      <button className={styles.password} onClick={onOpenPasswordModal}  type="button">
        Change Password
      </button>
      <button className={styles.signOut} onClick={logOut} type="button">
        Sign out
      </button>
    </aside>
  );
}
