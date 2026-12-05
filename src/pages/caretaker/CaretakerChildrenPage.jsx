import { useEffect, useState } from "react";
import AttendancePagination from "../../components/AttendancePagination";
import { Link } from "react-router-dom";
import styles from "../users/Users.module.css";

export default function CaretakerChildrenPage({ children = [], onSearch, onRetry, isLoading = false, error = "" }) {
  const [search, setSearch] = useState("");
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const [page, setPage] = useState(1);
  const query = search.trim();
  const current = result?.query === query && result.retry === retry ? result : null;
  const loading = query ? !current : isLoading;
  const problem = query ? current?.error : error;
  const filteredChildren = (query ? current?.rows || [] : children).filter((child) => !child.isArchived);
  const pageSize = 5;
  const currentPage = Math.min(page, Math.ceil(filteredChildren.length / pageSize) || 1);
  const visible = filteredChildren.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => {
    if (!query) return;
    let active = true;
    const timer = setTimeout(() => {
      const [firstName, ...lastNameParts] = query.split(/\s+/);
      const searches = lastNameParts.length
        ? onSearch(firstName, lastNameParts.join(" "))
        : Promise.all([onSearch(firstName, ""), onSearch("", firstName)])
          .then((results) => [...new Map(results.flat().map((child) => [child.childId, child])).values()]);
      searches
        .then((rows) => { if (active) setResult({ query, retry, rows }); })
        .catch((error) => { if (active) setResult({ query, retry, error: error.message || "Unable to search children." }); });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, retry, onSearch]);

  return (
    <div className={styles.page}>
      <h1 className={styles.brand}>My Children</h1>
      <p className={styles.description}>Search and view profiles for children in your care.</p>
      <label>
        <input type="search" aria-label="Search children" className={styles.searchInput} placeholder="Search by first name or last name" value={search} onChange={(event) => { if (event.target.value.trim() !== query) setResult(null); setSearch(event.target.value); setPage(1); }} />
      </label>
      {loading ? <p role="status">{query ? "Searching children…" : "Loading children…"}</p> :
        problem ? <div role="alert">{problem} <button type="button" onClick={query ? () => setRetry((value) => value + 1) : onRetry}>Retry</button></div> :
        filteredChildren.length === 0 ? <p role="status">{query ? "No matching children. Try a different search." : "You have no enrolled children."}</p> : <>
        <p className={styles.usersFound} role="status">{filteredChildren.length} {filteredChildren.length === 1 ? "child" : "children"} found</p>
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
              {visible.map((child) => (
                <tr key={child.childId || `${child.firstName}-${child.lastName}`}>
                  <td>{`${child.firstName} ${child.lastName}`.trim()}</td>
                  <td>{child.dateOfBirth || "Not provided"}</td>
                  <td>{`${child.primaryCaretaker?.firstName || ""} ${child.primaryCaretaker?.lastName || ""}`.trim() || "Not provided"}</td>
                  <td>{(child.primaryCaretaker ? 1 : 0) + (child.additionalCaretakers?.length ?? 0)}</td>
                  <td><Link to={`/caretaker/children/${encodeURIComponent(child.firstName)}/${encodeURIComponent(child.lastName)}/profile`} aria-label={`View ${child.firstName} ${child.lastName}`}>View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
          <AttendancePagination label="My children pagination" pageSize={pageSize} total={filteredChildren.length} page={currentPage} onPageChange={setPage} />
        </div></>}
    </div>
  );
}