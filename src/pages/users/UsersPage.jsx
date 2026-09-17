import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { formatPhoneNumber } from "../../helpers/userContact";
import styles from "./Users.module.css";

export default function UsersPage({ users, pagesize=5 }) {
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Make searches ignore capital letters and extra space
  const query = search.trim().toLowerCase();
  // Remove phone formatting
  const phoneQuery = query.replace(/[\s()+.-]/g, "");

  const filteredUsers = users.filter((user) => {
    if (user.isArchived) return false;
    
    const text = `${user.firstName} ${user.lastName} ${user.username} ${user.email}`;
    const matchesText = text.toLowerCase().includes(query);
    const matchesPhone = phoneQuery !== "" && user.phone.replace(/[\s()+.-]/g, "").includes(phoneQuery);

    return matchesText || matchesPhone;
  });

  const totalItems = filteredUsers.length;
  const totalPages = Math.ceil(totalItems / pagesize) || 1;
  const safeCurrentPage = Math.min(Math.max(currentPage, 1), totalPages);

  const startIndex = (safeCurrentPage - 1) * pagesize;
  const endIndex = Math.min(startIndex + pagesize, totalItems);
  const paginatedUsers = filteredUsers.slice(startIndex, endIndex);

  return (
    <div className={styles.page}>
      <h1 className={styles.brand}>Users</h1>
      <p className={styles.description}>Search, view, edit, and remove users.</p>

      {location.state?.removed && (
        <p className={styles.success} role="status">{location.state.removed} has been removed.</p>
      )}

      <label>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search by name, username, phone, or email"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>

      <p className={styles.usersFound} role="status">{filteredUsers.length} users found</p>

      {filteredUsers.length === 0 ? (
        <p>No matching users. Try a different search.</p>
      ) : (
        <div className={styles.panel}>
          <table className={styles.table} aria-label="User directory">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Username</th>
                <th scope="col">Role</th>
                <th scope="col">Email</th>
                <th scope="col">Phone</th>
                <th scope="col">Profile</th>
              </tr>
            </thead>
            <tbody>
              {paginatedUsers.map((user) => (
                <tr key={`${user.firstName} ${user.lastName}`}>
                  <td>{`${user.firstName} ${user.lastName}`.trim()}</td>
                  <td>{user.username}</td>
                  <td>{user.role}</td>
                  <td>{user.email}</td>
                  <td>{formatPhoneNumber(user.phone ?? "") || "—"}</td>
                  <td>
                    <Link to={`/admin/users/${encodeURIComponent(user.firstName)}/${encodeURIComponent(user.lastName)}`} aria-label={`View ${user.username}`}>View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

            {totalItems > 0 && (
              <div className={styles.paginationContainer}>
                <div className={styles.pagination}>

                  <span className={styles.itemsSummary}>
                    Showing <strong>{startIndex + 1}</strong>–
                    <strong>{endIndex}</strong> of <strong>{totalItems}</strong>
                  </span>

                  <button
                    type="button"
                    className={styles.iconButton}
                    onClick={() => setCurrentPage((prev) => prev - 1)}
                    disabled={safeCurrentPage === 1}
                    aria-label="Previous page">
                    <span className="material-symbols-outlined">
                      chevron_left
                    </span>
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <span className={styles.pageNumber} key={page}>
                      Page {page}
                    </span>
                  ))}

                  <button
                    type="button"
                    className={styles.iconButton}
                    onClick={() => setCurrentPage((prev) => prev + 1)}
                    disabled={safeCurrentPage === totalPages}
                    aria-label="Next page">
                    <span className="material-symbols-outlined">
                      chevron_right
                    </span>
                  </button>
                </div>
              </div>
            )} 
        </div>
      )}
    </div>
  );
}
