import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { formatPhoneNumber } from "../../helpers/userContact";
import { apiRequest } from "../../helpers/api";
import styles from "./Users.module.css";

export default function UsersPage({ users, pagesize=5 }) {
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [searchError, setSearchError] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const query = search.trim();

  useEffect(() => {
    if (!query) {
      setSearchResults(null);
      setSearchError("");
      setIsSearching(false);
      return undefined;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const result = await apiRequest(`/api/admin/accounts/search?q=${encodeURIComponent(query)}`);
        if (active) {
          setSearchResults(result ?? []);
          setSearchError("");
        }
      } catch (error) {
        if (active) setSearchError(error.message || "Unable to search users.");
      } finally {
        if (active) setIsSearching(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const filteredUsers = (query ? searchResults ?? [] : users).filter((user) => !user.isArchived);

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
            setCurrentPage(1);
            setSearch(event.target.value);
          }}
        />
      </label>

      {searchError && <p role="alert">{searchError}</p>}
      {isSearching && <p role="status">Searching...</p>}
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
