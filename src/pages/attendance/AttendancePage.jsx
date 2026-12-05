import { useEffect, useState } from "react";
import AttendanceTable, { attendanceLabels } from "../../components/AttendanceTable";
import PastAttendanceTable from "../../components/PastAttendanceTable";
import AttendancePagination from "../../components/AttendancePagination";
import AttendanceDialog from "../../components/AttendanceDialog";
import { attendanceStatus, formatDate, localDate } from "../../helpers/attendance";
import { apiRequest } from "../../helpers/api";
import styles from "./Attendance.module.css";
import tableStyles from "../../components/AttendanceTable.module.css";

export default function AttendancePage({ today, children, recordAttendance, refreshRoster }) {
  const yesterday = new Date(`${today}T12:00:00`);
  yesterday.setDate(yesterday.getDate() - 1);
  const [activeTab, setActiveTab] = useState("current");
  const [pastDate, setPastDate] = useState("");
  const [appliedFilters, setAppliedFilters] = useState(null);
  const [history, setHistory] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pendingAction, setPendingAction] = useState(null);
  const [success, setSuccess] = useState("");

  const isPast = activeTab === "past";
  const dateError = isPast && pastDate >= today ? "Choose a date before today." : "";
  const query = search.trim().toLowerCase();
  const hasPastFilters = Boolean(query || pastDate);
  const showResults = !isPast || Boolean(appliedFilters && !dateError);
  const waitingForHistory = isPast && appliedFilters && history?.filters !== appliedFilters;
  const historyError = isPast && history?.filters === appliedFilters && history?.error;
  useEffect(() => {
    if (!appliedFilters) return;
    let active = true;
    const params = new URLSearchParams(appliedFilters);
    apiRequest(`/api/staff/attendance?${params}`)
      .then((rows) => { if (active) setHistory({ filters: appliedFilters, rows }); })
      .catch((error) => { if (active) setHistory({ filters: appliedFilters, error: error.message }); });
    return () => { active = false; };
  }, [appliedFilters]);
  const dailyRows = children.map((child) => {
    const visits = child.attendanceRecords;
    return { child, visits, status: attendanceStatus(visits, today) };
  });

  const currentRows = dailyRows.filter((row) => {
    const name = `${row.child.firstName} ${row.child.lastName}`.toLowerCase();
    const matchesName = name.includes(query);
    const matchesStatus = status === "all" || row.status === status;
    const showChild = !row.child.isArchived || row.visits.length > 0;
    return matchesName && matchesStatus && showChild;
  });
  currentRows.sort((a, b) =>
    a.child.lastName.localeCompare(b.child.lastName) ||
    a.child.firstName.localeCompare(b.child.firstName) ||
    a.child.dateOfBirth.localeCompare(b.child.dateOfBirth)
  );

  const rows = isPast ? (history?.filters === appliedFilters ? history?.rows || [] : []) : currentRows;
  const totalPages = Math.ceil(rows.length / 5) || 1;
  const page = Math.min(currentPage, totalPages);
  const hasFilters = Boolean(search || (isPast ? pastDate : status !== "all"));

  function changeTab(tab) {
    setActiveTab(tab);
    setAppliedFilters(null);
    setCurrentPage(1);
    setSuccess("");
  }

  function handleTabKeyDown(event) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    let nextTab = isPast ? "current" : "past";
    if (event.key === "Home") nextTab = "current";
    if (event.key === "End") nextTab = "past";
    changeTab(nextTab);
    document.getElementById(`attendance-${nextTab}-tab`).focus();
  }

  function clearFilters() {
    setSearch("");
    setStatus("all");
    setPastDate("");
    setAppliedFilters(null);
    setCurrentPage(1);
    setSuccess("");
  }

  function applyFilters(event) {
    event.preventDefault();
    if (!isPast || !hasPastFilters || dateError) return;
    setAppliedFilters({ name: search.trim(), date: pastDate });
    setCurrentPage(1);
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Attendance</h1>
      <p className={styles.description}>Manage today's check-ins and review past visits.</p>
      <div className={styles.tabs} role="tablist" aria-label="Attendance views" onKeyDown={handleTabKeyDown}>
        {["current", "past"].map((tab) => (
          <button
            key={tab}
            id={`attendance-${tab}-tab`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls="attendance-panel"
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => changeTab(tab)}
          >
            {tab === "current" ? "Current attendance" : "Past attendance"}
          </button>
        ))}
      </div>
      <section id="attendance-panel" role="tabpanel" aria-labelledby={`attendance-${activeTab}-tab`}>
        <p className={styles.tabDescription}>
          {isPast
            ? "Review earlier visits by child or date, including archived children."
            : "Check children in when they arrive and out when they leave."}
        </p>
        <form className={styles.filters} onSubmit={applyFilters}>
          <label className={styles.search} htmlFor="attendance-search">
            Search children
            <input
              id="attendance-search"
              type="search"
              placeholder="Search by first or last name"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setAppliedFilters(null);
                setCurrentPage(1);
                setSuccess("");
              }}
            />
          </label>
          {isPast ? (
            <label htmlFor="attendance-date">
              Attendance date (optional)
              <input
                id="attendance-date"
                type="date"
                max={localDate(yesterday)}
                value={pastDate}
                aria-invalid={Boolean(dateError)}
                aria-describedby="attendance-date-help"
                onChange={(event) => {
                  setPastDate(event.target.value);
                  setAppliedFilters(null);
                  setCurrentPage(1);
                }}
              />
            </label>
          ) : (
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
          )}
          {isPast && (
            <button type="submit" disabled={!hasPastFilters || Boolean(dateError)}>Apply filters</button>
          )}
          {hasFilters && <button type="button" onClick={clearFilters}>Clear filters</button>}
          {!isPast && <button type="button" onClick={refreshRoster}>Refresh roster</button>}
        </form>
        {isPast && (
          <p id="attendance-date-help" className={dateError ? styles.error : styles.hint} role={dateError ? "alert" : undefined}>
            {dateError || "Enter a child's name or choose a past date, then apply filters to view visits."}
          </p>
        )}
        {showResults && !waitingForHistory && !historyError && <div className={styles.summary}>
          <p role="status">
            {rows.length} {isPast ? (rows.length === 1 ? "visit" : "visits") : (rows.length === 1 ? "child" : "children")} found
          </p>
          <p>{isPast ? `${pastDate ? formatDate(pastDate) : "All past dates"} · Newest first` : `Today · ${formatDate(today)}`}</p>
        </div>}
        {success && <p className={styles.success} role="status">{success}</p>}
        <section className={tableStyles.panel} aria-label="Attendance results">
          {waitingForHistory ? <p role="status">Loading attendance…</p> : historyError ? <p role="alert">{historyError}</p> : !showResults ? (
            <div className={styles.empty}>
              <h2>Apply filters to view past attendance</h2>
              <p>Search by child or choose a past date, then select Apply filters.</p>
            </div>
          ) : rows.length ? (
            <>
              {isPast ? (
                <PastAttendanceTable rows={rows.slice((page - 1) * 5, page * 5)} />
              ) : (
                <AttendanceTable
                  rows={rows.slice((page - 1) * 5, page * 5)}
                  date={today}
                  onAction={(child, action) => {
                    setSuccess("");
                    setPendingAction({ child, action, date: today });
                  }}
                />
              )}
              <AttendancePagination total={rows.length} page={page} onPageChange={setCurrentPage} />
            </>
          ) : (
            <div className={styles.empty}>
              <h2>{isPast ? "No past attendance found" : "No matching children"}</h2>
              <p>{isPast
                ? "Try a different name or date, then apply filters again."
                : "Try a different name or choose another status."}</p>
            </div>
          )}
        </section>
      </section>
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
