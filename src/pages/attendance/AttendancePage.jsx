import { useState } from "react";
import AttendanceTable, { attendanceLabels } from "../../components/AttendanceTable";
import AttendancePagination from "../../components/AttendancePagination";
import AttendanceDialog from "../../components/AttendanceDialog";
import { attendanceStatus, formatDate, localDate, visitsForDate } from "../../helpers/attendance";
import styles from "./Attendance.module.css";
import tableStyles from "../../components/AttendanceTable.module.css";

export default function AttendancePage({ children, storageError, reloadAttendance, recordAttendance }) {
  const today = localDate();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pendingAction, setPendingAction] = useState(null);
  const [success, setSuccess] = useState("");

  const query = search.trim().toLowerCase();
  const dailyRows = children.map((child) => {
    const visits = visitsForDate(child.attendanceRecords, today);
    return { child, visits, status: attendanceStatus(visits, today) };
  });

  const rows = dailyRows.filter((row) => {
    const name = `${row.child.firstName} ${row.child.lastName}`.toLowerCase();
    const matchesName = name.includes(query);
    const matchesStatus = status === "all" || row.status === status;
    const showChild = row.child.status === "Active" || row.visits.length > 0;
    return matchesName && matchesStatus && showChild;
  });
  rows.sort((a, b) =>
    a.child.lastName.localeCompare(b.child.lastName) ||
    a.child.firstName.localeCompare(b.child.firstName) ||
    a.child.dob.localeCompare(b.child.dob)
  );

  const totalPages = Math.ceil(rows.length / 5) || 1;
  const page = Math.min(currentPage, totalPages);

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Attendance</h1>
      <p className={styles.description}>Check children in and out for today.</p>
      <div className={styles.filters}>
        <label className={styles.search} htmlFor="attendance-search">
          Search children
          <input
            id="attendance-search"
            type="search"
            placeholder="Search by first or last name"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(1);
              setSuccess("");
            }}
          />
        </label>
        <label htmlFor="attendance-status">
          Status
          <select id="attendance-status" value={status} onChange={(event) => {
            setStatus(event.target.value);
            setCurrentPage(1);
            setSuccess("");
          }}>
            <option value="all">All</option>
            {Object.entries(attendanceLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
      </div>
      {storageError && (
        <div className={styles.error} role="alert">
          <p>{storageError}</p>
          <button type="button" onClick={reloadAttendance}>Retry loading</button>
        </div>
      )}
      {!storageError && (
        <>
          <div className={styles.summary}>
            <p role="status">{rows.length} {rows.length === 1 ? "child" : "children"} found</p>
            <p>Today · {formatDate(today)}</p>
          </div>
          {success && <p className={styles.success} role="status">{success}</p>}
          <section className={tableStyles.panel} aria-label="Attendance results">
            {rows.length ? (
              <>
                <AttendanceTable
                  rows={rows.slice((page - 1) * 5, page * 5)}
                  date={today}
                  onAction={(child, action) => {
                    setSuccess("");
                    setPendingAction({ child, action, date: localDate() });
                  }}
                />
                <AttendancePagination total={rows.length} page={page} onPageChange={setCurrentPage} />
              </>
            ) : (
              <div className={styles.empty}>
                <h2>No matching children</h2>
                <p>Try a different name or choose another status.</p>
                <button type="button" onClick={() => {
                  setSearch("");
                  setStatus("all");
                  setCurrentPage(1);
                  setSuccess("");
                }}>Clear filters</button>
              </div>
            )}
          </section>
        </>
      )}
      {pendingAction && (
        <AttendanceDialog
          {...pendingAction}
          onRecord={recordAttendance}
          onClose={() => setPendingAction(null)}
          onSuccess={setSuccess}
        />
      )}
    </div>
  );
}
