import { NavLink } from "react-router-dom";
import styles from "./SideMenu.module.css";

export default function Navigation({ logOut }) {
  function links() {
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

        <button className={styles.navLink} type="button">
          Users
        </button>
      </>
    );
  }

  return (
    <aside className={styles.sideNav}>
      <div>
        <strong className="brand">Smart Children</strong>
        <p>Administrator Portal</p>
      </div>

      <nav className={styles.nav}>{links()}</nav>

      <button className={styles.signOut} onClick={logOut} type="button">
        Sign out
      </button>
    </aside>
  );
}
