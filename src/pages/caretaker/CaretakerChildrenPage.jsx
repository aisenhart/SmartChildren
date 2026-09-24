import { useState } from "react";
import { Link } from "react-router-dom";
import styles from "../users/Users.module.css";

export default function CaretakerChildrenPage({ children = [] }) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const visibleChildren = children.filter((child) => !child.isArchived);
  const filteredChildren = visibleChildren.filter((child) => {
    if (!query) return true;
    return [child.firstName, child.lastName].some((name) => String(name || "").toLowerCase().includes(query));
  });

  return (
    <div className={styles.page}>
      <h1 className={styles.brand}>My Children</h1>
      <p className={styles.description}>Search and view profiles for children in your care.</p>
      <label>
        <input type="search" className={styles.searchInput} placeholder="Search by first name or last name" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <p className={styles.usersFound} role="status">{filteredChildren.length} children found</p>

      {filteredChildren.length === 0 ? (
        <p>No matching children. Try a different search.</p>
      ) : (
        <div className={styles.panel}>
          <table className={styles.table} aria-label="My children directory">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Date of Birth</th>
                <th scope="col">Primary Caretaker</th>
                <th scope="col">Authorized Caretaker Count</th>
                <th scope="col">Profile</th>
              </tr>
            </thead>
            <tbody>
              {filteredChildren.map((child) => (
                <tr key={child.childId}>
                  <td>{`${child.firstName} ${child.lastName}`.trim()}</td>
                  <td>{child.dateOfBirth || "Not provided"}</td>
                  <td>{`${child.primaryCaretaker?.firstName || ""} ${child.primaryCaretaker?.lastName || ""}`.trim() || "Not provided"}</td>
                  <td>{child.additionalCaretakers?.length ?? 0}</td>
                  <td><Link to={`/caretaker/children/${encodeURIComponent(child.childId)}/profile`} aria-label={`View ${child.firstName} ${child.lastName}`}>View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}