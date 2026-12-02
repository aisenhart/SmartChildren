import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { formatPhoneNumber } from "../../helpers/userContact";
import { apiRequest } from "../../helpers/api";
import AttendancePagination from "../../components/AttendancePagination";
import styles from "./Users.module.css";

export default function UsersPage({ users, pagesize=5 }) {
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [response, setResponse] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  const query = search.trim();

  useEffect(() => {
    if (!query) return;

    let active = true;
    const timer = setTimeout(async () => {
      try {
        const users = await apiRequest(`/api/admin/accounts/search?q=${encodeURIComponent(query)}`);
        if (active) setResponse({ query, users });
      } catch (error) {
        if (active) setResponse({ query, error: error.message || "Unable to search users." });
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const currentResponse = response?.query === query ? response : null;
  const isSearching = query && !currentResponse;
  const searchError = currentResponse?.error;
  const filteredUsers = (query ? currentResponse?.users ?? [] : users).filter((user) => !user.isArchived);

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
          onChange={(event) => {
            if (event.target.value.trim() !== query) setResponse(null);
            setCurrentPage(1);
            setSearch(event.target.value);
          }}
        />
      </label>

      {searchError && <p role="alert">{searchError}</p>}
      {isSearching && <p role="status">Searching...</p>}
      {!isSearching && !searchError && (
        <>
          <p className={styles.usersFound} role="status">{totalItems} users found</p>
          {totalItems === 0 && <p>No matching users. Try a different search.</p>}
        </>
      )}
      {totalItems > 0 && (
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
                <tr key={user.username}>
                  <td>{`${user.firstName} ${user.lastName}`.trim() || user.username}</td>
                  <td>{user.username}</td>
                  <td>{user.role}</td>
                  <td>{user.email}</td>
                  <td>{formatPhoneNumber(user.phone ?? "") || "—"}</td>
                  <td>
                    <Link to={`/admin/users/${encodeURIComponent(user.username)}`} aria-label={`View ${user.username}`}>View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <AttendancePagination total={totalItems} page={safeCurrentPage} onPageChange={setCurrentPage} pageSize={pagesize} label="User directory pagination" />

        </div>
      )}
    </div>
  );
}
