import { useState } from "react";
import { Link } from "react-router-dom";
import styles from "./Users.module.css";

export default function UsersPage({ users }) {
  const [search, setSearch] = useState("");

  // Make searches ignore capital letters and extra space
  const query = search.trim().toLowerCase();
  // Remove phone formatting
  const phoneQuery = query.replace(/[\s()+.-]/g, "");

  const filteredUsers = users.filter((user) => {
    if (user.isArchived) return false;
    
    const text = `${user.firstName} ${user.lastName} ${user.username} ${user.email}`;
    const matchesText = text.toLowerCase().includes(query);
    const matchesPhone = phoneQuery !== "" && user.phone.includes(phoneQuery);

    return matchesText || matchesPhone;
  });

  return (
    <div className={styles.page}>
      <h1 className={styles.brand}>Users</h1>
      <p className={styles.description}>Search, view, and edit user contact information.</p>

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
              {filteredUsers.map((user) => (
                <tr key={`${user.firstName} ${user.lastName}`}>
                  <td>{`${user.firstName} ${user.lastName}`.trim()}</td>
                  <td>{user.username}</td>
                  <td>{user.role}</td>
                  <td>{user.email}</td>
                  <td>{user.phone || "—"}</td>
                  <td>
                    <Link to={`/admin/users/${encodeURIComponent(user.firstName)}/${encodeURIComponent(user.lastName)}`} aria-label={`View ${user.username}`}>View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
