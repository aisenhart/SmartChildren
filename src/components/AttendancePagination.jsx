import styles from "./AttendanceTable.module.css";

export default function AttendancePagination({ total, page, onPageChange, pageSize = 5, label = "Attendance pagination" }) {
  if (!total) return null;
  const pages = Math.ceil(total / pageSize);
  return (
    <nav className={styles.pagination} aria-label={label}>
      <span>Showing <strong>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}</strong> of <strong>{total}</strong></span>
      <div>
        <button type="button" onClick={() => onPageChange(page - 1)} disabled={page === 1} aria-label="Previous page">‹</button>
        <span>Page {page} of {pages}</span>
        <button type="button" onClick={() => onPageChange(page + 1)} disabled={page === pages} aria-label="Next page">›</button>
      </div>
    </nav>
  );
}
