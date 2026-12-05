import { useState } from "react";
import { Link } from "react-router-dom";
import AttendancePagination from "../../components/AttendancePagination";
import styles from "../users/Users.module.css";

export default function ChildrenPage({ children = [], pagesize = 5 }) {
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);

  const filteredChildren = children.filter((child) => {
    if (child.isArchived) return false;

    const name = `${child.firstName} ${child.lastName}`.toLowerCase();
    const dob = child.dateOfBirth || "";
    const [year, month, day] = dob.split("-");
    const dates = [dob, `${month}/${day}/${year}`, `${Number(month)}/${Number(day)}/${year}`];
    return terms.every((term) => name.includes(term) || dates.some((date) => date.replaceAll("-", "/").includes(term.replaceAll("-", "/"))));
  });

  const totalItems = filteredChildren.length;
  const totalPages = Math.ceil(totalItems / pagesize) || 1;
  const safeCurrentPage = Math.min(Math.max(currentPage, 1), totalPages);

  const startIndex = (safeCurrentPage - 1) * pagesize;
  const endIndex = Math.min(startIndex + pagesize, totalItems);
  const paginatedChildren = filteredChildren.slice(startIndex, endIndex);

  return (
    <div className={`${styles.page} ${styles.directoryPage}`}>
      <header className={styles.directoryHeader}>
        <div>
          <h1 className={styles.brand}>Children</h1>
          <p className={styles.description}>Search and view child profiles.</p>
        </div>
        <Link className={styles.editLink} to="/staff/directory/archived-billing">Archived billing records</Link>
      </header>

      <label>
        <input
          type="search"
          aria-label="Search children"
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
        <p>{terms.length ? "No matching children. Try a different search." : "No children are currently enrolled."}</p>
      ) : (
        <div className={styles.panel}>
          <div className={styles.tableScroll}>
            <table className={styles.table} aria-label="Child directory">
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
                    <td>{(child.primaryCaretaker ? 1 : 0) + (child.additionalCaretakers?.length ?? 0)}</td>
                    <td>
                      <Link to={`/staff/directory/${encodeURIComponent(child.firstName)}/${encodeURIComponent(child.lastName)}`} aria-label={`View ${child.firstName} ${child.lastName}`}>View</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <AttendancePagination
            label="Child directory pagination"
            total={totalItems}
            page={safeCurrentPage}
            pageSize={pagesize}
            onPageChange={setCurrentPage}
          />
        </div>
      )}
    </div>
  );
}
