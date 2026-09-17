import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import styles from "../users/Users.module.css";

export default function ChildrenPage({ children = [], pagesize = 5 }) {
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const query = search.trim().toLowerCase();
  const normalizedDobQuery = query.replace(/[^0-9]/g, "");

  const filteredChildren = children.filter((child) => {
    if (child.isArchived) return false;

    const firstName = (child.firstName || "").toLowerCase();
    const lastName = (child.lastName || "").toLowerCase();
    const normalizedDob = (child.dateOfBirth || "").replace(/[^0-9]/g, "");
    const matchesName = firstName.includes(query) || lastName.includes(query);
    const matchesDateOfBirth = normalizedDobQuery !== "" && normalizedDob.includes(normalizedDobQuery);

    return query === "" || matchesName || matchesDateOfBirth;
  });

  const totalItems = filteredChildren.length;
  const totalPages = Math.ceil(totalItems / pagesize) || 1;
  const safeCurrentPage = Math.min(Math.max(currentPage, 1), totalPages);

  const startIndex = (safeCurrentPage - 1) * pagesize;
  const endIndex = Math.min(startIndex + pagesize, totalItems);
  const paginatedChildren = filteredChildren.slice(startIndex, endIndex);

  return (
    <div className={styles.page}>
      <h1 className={styles.brand}>Children</h1>
      <p className={styles.description}>Search and view children profiles.</p>

      <label>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search by first name, last name, or date of birth"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setCurrentPage(1);
          }}
        />
      </label>

      <p className={styles.usersFound} role="status">{filteredChildren.length} children found</p>

      {filteredChildren.length === 0 ? (
        <p>No matching children. Try a different search.</p>
      ) : (
        <div className={styles.panel}>
          <table className={styles.table} aria-label="User directory">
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
              {paginatedChildren.map((child) => (
                <tr key={child.childId || child.requestId || `${child.firstName}-${child.lastName}`}>
                  <td>{`${child.firstName} ${child.lastName}`.trim()}</td>
                  <td>{child.dateOfBirth || "Not provided"}</td>
                  <td>{`${child.primaryCaretaker?.firstName || ""} ${child.primaryCaretaker?.lastName || ""}`.trim() || "Not provided"}</td>
                  <td>{child.additionalCaretakers?.length ?? 0}</td>
                  <td>
                    <Link to={`/staff/directory/${encodeURIComponent(child.firstName)}/${encodeURIComponent(child.lastName)}`} aria-label={`View ${child.firstName} ${child.lastName}`}>View</Link>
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
