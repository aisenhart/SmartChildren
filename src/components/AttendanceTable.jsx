import { formatDate, formatTime } from "../helpers/attendance";
import styles from "./AttendanceTable.module.css";

export const attendanceLabels = {
  "not-in": "Not checked in",
  in: "Checked in",
  out: "Checked out",
};

export default function AttendanceTable({ rows, date, onAction }) {
  return (
    <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Daily attendance roster">
      <table className={styles.table}>
        <caption className={styles.srOnly}>Attendance for {formatDate(date)}</caption>
        <thead>
          <tr>
            <th scope="col">Child</th>
            <th scope="col">Status</th>
            <th scope="col">Drop-off</th>
            <th scope="col">Pickup</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ child, visits, status }) => {
            const name = `${child.firstName} ${child.lastName}`;
            const latestVisit = visits[visits.length - 1];
            const isCheckedIn = child.attendanceRecords.some((visit) => !visit.pickedUpAt);

            return (
              <tr key={child.childId}>
                <th scope="row" className={styles.childName}>
                  {name}<span>DOB: {child.dateOfBirth}</span>
                </th>
                <td>
                  <span className={`${styles.badge} ${styles[status]}`}>{attendanceLabels[status]}</span>
                </td>
                <td>
                  {formatTime(latestVisit?.droppedOffAt, date)}
                  <span className={styles.caretaker}>{latestVisit?.droppedOffBy?.firstName} {latestVisit?.droppedOffBy?.lastName}</span>
                </td>
                <td>
                  {formatTime(latestVisit?.pickedUpAt, date)}
                  <span className={styles.caretaker}>{latestVisit?.pickedUpBy?.firstName} {latestVisit?.pickedUpBy?.lastName}</span>
                </td>
                <td>
                  {(!child.isArchived || isCheckedIn) && (
                    <button
                      type="button"
                      className={isCheckedIn ? styles.checkOut : styles.checkIn}
                      onClick={() => onAction(child, isCheckedIn ? "out" : "in")}
                    >
                      {isCheckedIn ? "Check out" : "Check in"}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
