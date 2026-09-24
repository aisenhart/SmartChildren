import { formatDate, formatTime, localDate } from "../helpers/attendance";
import styles from "./AttendanceTable.module.css";

export default function PastAttendanceTable({ rows, tableClassName = "" }) {
  return (
    <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Past attendance records">
      <table className={`${styles.table} ${tableClassName}`.trim()}>
        <caption className={styles.srOnly}>Past attendance, newest visits first</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Child</th>
            <th scope="col">Drop-off</th>
            <th scope="col">Pickup</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ child, visit }) => {
            const date = localDate(visit.droppedOffAt);
            return (
              <tr key={`${child.childId}-${visit.droppedOffAt}`}>
                <td>{formatDate(date)}</td>
                <th scope="row" className={styles.childName}>
                  {child.firstName} {child.lastName}
                  <span>DOB: {child.dateOfBirth}{child.isArchived ? " · Archived" : ""}</span>
                </th>
                <td>
                  {formatTime(visit.droppedOffAt, date)}
                  <span className={styles.caretaker}>{visit.droppedOffBy?.firstName} {visit.droppedOffBy?.lastName}</span>
                </td>
                <td>
                  {visit.pickedUpAt ? formatTime(visit.pickedUpAt, date) : "Not checked out"}
                  <span className={styles.caretaker}>{visit.pickedUpBy?.firstName} {visit.pickedUpBy?.lastName}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
