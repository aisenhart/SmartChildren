import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../helpers/api";
import { formatBillingDate } from "../../helpers/payments";
import PaymentReceipts from "../../components/PaymentReceipts";
import styles from "../users/Users.module.css";

export default function ArchivedBillingPage() {
  const [name, setName] = useState("");
  const [search, setSearch] = useState({ name: "" });
  const [matches, setMatches] = useState(null);
  const [selected, setSelected] = useState(null);
  const [ledger, setLedger] = useState(null);
  const [listError, setListError] = useState("");
  const [ledgerError, setLedgerError] = useState("");

  useEffect(() => {
    let active = true;
    setMatches(null);
    setListError("");
    apiRequest("/api/staff/archived-billing?name=" + encodeURIComponent(search.name))
      .then((result) => { if (active) setMatches(result); })
      .catch((error) => { if (active) setListError(error.message); });
    return () => { active = false; };
  }, [search]);

  useEffect(() => {
    let active = true;
    setLedger(null);
    setLedgerError("");
    if (!selected) return;
    apiRequest(`/api/staff/children/${encodeURIComponent(selected.firstName)}/${encodeURIComponent(selected.lastName)}/bills`)
      .then((result) => { if (active) setLedger(result); })
      .catch((error) => { if (active) setLedgerError(error.message); });
    return () => { active = false; };
  }, [selected]);

  return <div className={`${styles.page} ${styles.directoryPage}`}>
    <Link className={styles.directoryBack} to="/staff/directory">Back to child directory</Link>
    <header className={styles.directoryHeader}>
      <div>
        <h1 className={styles.brand}>Archived billing records</h1>
        <p className={styles.description}>Find bills and receipts for children who have withdrawn.</p>
      </div>
    </header>
    <section className={`${styles.panel} ${styles.profileCard}`} aria-label="Archived child lookup">
      <form className={styles.archiveSearch} onSubmit={(event) => {
        event.preventDefault();
        setSelected(null);
        setSearch({ name: name.trim() });
      }}>
        <label>Child’s name<input type="search" value={name} maxLength={101} onChange={(event) => setName(event.target.value)} /></label>
        <button type="submit" className={styles.saveButton}>Search</button>
      </form>
      {listError ? <p className={styles.archiveStatus} role="alert">{listError}</p> : !matches ? <p className={styles.archiveStatus} role="status">Loading archived records…</p> :
        matches.length === 0 ? <p className={styles.archiveStatus} role="status">{search.name
          ? `No archived billing records found for “${search.name}”.`
          : "No archived billing records yet."}</p> :
          <ul className={styles.archiveMatches}>{matches.map((child) => <li key={JSON.stringify([child.firstName, child.lastName])}>
            <button type="button"
              aria-current={selected?.firstName === child.firstName && selected.lastName === child.lastName || undefined}
              onClick={() => setSelected({ ...child })}>{child.firstName} {child.lastName}</button>
            {child.withdrawnOn && <span>Withdrawn {child.withdrawnOn}</span>}
          </li>)}</ul>}
    </section>
    {selected && <section className={`${styles.panel} ${styles.profileCard}`}>
      <h2>{selected.firstName} {selected.lastName}</h2>
      {ledgerError ? <p role="alert">{ledgerError}</p> : !ledger ? <p role="status">Loading billing history…</p> : <>
        <dl className={styles.archiveTotals}>
          <div><dt>Outstanding balance</dt><dd>${ledger.balanceToBePaid.toFixed(2)}</dd></div>
          <div><dt>Total paid</dt><dd>${ledger.amountPaid.toFixed(2)}</dd></div>
          {ledger.availableCredit > 0 && <div><dt>Available credit</dt><dd>${ledger.availableCredit.toFixed(2)}</dd></div>}
        </dl>
        <div className={styles.tableScroll}><table className={styles.table} aria-label="Archived bills">
          <thead><tr><th>Due date</th><th>Responsible caretaker</th><th>Charge</th><th>Payments</th><th>Credit applied</th><th>Still due</th></tr></thead>
          <tbody>{ledger.paymentHistory.map((bill) => <tr key={bill.paymentId}>
            <td>{bill.dueOn}</td><td>{bill.primaryCaretaker.firstName} {bill.primaryCaretaker.lastName}</td>
            <td>${bill.amountDue.toFixed(2)}</td><td>${bill.amountPaid.toFixed(2)}</td>
            <td>{bill.creditSources?.length
              ? bill.creditSources.map((source, index) => (
                  <span key={`${source.paymentId}-${source.paidOn}-${index}`} style={{ display: "block" }}>
                    ${source.amount.toFixed(2)} - from {formatBillingDate(source.paidOn)}
                  </span>
                ))
              : "$0.00"}</td>
            <td>${bill.balanceToBePaid.toFixed(2)}</td>
          </tr>)}</tbody>
        </table></div>
        <h3>Receipts</h3><PaymentReceipts bills={ledger.paymentHistory} />
      </>}
    </section>}
  </div>;
}
