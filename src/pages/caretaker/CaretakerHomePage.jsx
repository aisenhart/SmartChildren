import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiRequest } from "../../helpers/api";
import styles from "./CaretakerHomePage.module.css";

export default function CaretakerHomePage({ currentUser, children = [] }) {
  const isPrimaryCaretaker = Boolean(currentUser?.isPrimaryCaretaker);
  const myChildren = children.filter(
    (child) => !child.isArchived && child.primaryCaretakerId === currentUser?.id
  );
  const [balances, setBalances] = useState(null);
  const [billingError, setBillingError] = useState("");
  useEffect(() => {
    if (!isPrimaryCaretaker) return;
    let active = true;
    apiRequest("/api/caretaker/billing-summary")
      .then((rows) => { if (active) setBalances(rows); })
      .catch((error) => { if (active) setBillingError(error.message); });
    return () => { active = false; };
  }, [isPrimaryCaretaker, currentUser.username]);

  return (
    <div className={styles.page}>
      <h1 className={styles.brand}>Welcome, {currentUser?.firstName || "Caretaker"}</h1>
      <p className={styles.intro}>
        {isPrimaryCaretaker
          ? "Keep track of your children and payments."
          : "Request admission to become a child’s primary caretaker."}
      </p>

      {isPrimaryCaretaker ? (
        <>
          <section className={styles.metricsGrid} aria-label="Caretaker dashboard summary">
            <div className={styles.metricCard}>
              <div className={`${styles.iconWrapper} ${styles.bgBlue}`} aria-hidden="true">
                <span className="material-symbols-outlined">family_restroom</span>
              </div>
              <div className={styles.metricContent}>
                <span className={styles.metricLabel}>My children</span>
                <span className={styles.metricValue}>{myChildren.length}</span>
              </div>
            </div>

            <div className={styles.metricCard}>
              <div className={`${styles.iconWrapper} ${styles.bgAmber}`} aria-hidden="true">
                <span className="material-symbols-outlined">payments</span>
              </div>
              <div className={styles.metricContent}>
                <span className={styles.metricLabel}>Children with a balance due</span>
                {billingError ? <span role="alert">{billingError}</span> :
                  <span className={styles.metricValue}>{balances ? balances.filter((row) => row.balanceToBePaid > 0).length : "…"}</span>}
              </div>
            </div>
          </section>

          <section className={styles.modulesGrid} aria-label="Caretaker actions">
            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <span className="material-symbols-outlined" aria-hidden="true">search</span>
                <h2>My Children</h2>
              </div>
              <p className={styles.panelDescription}>Search and view profiles for children in your care.</p>
              <div className={styles.panelFooter}>
                <Link className={styles.primaryButton} to="/caretaker/children">
                  Search My Children
                  <span className="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
                </Link>
              </div>
            </div>

            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <span className="material-symbols-outlined" aria-hidden="true">person_add</span>
                <h2>Admit a Child</h2>
              </div>
              <p className={styles.panelDescription}>Submit a request to admit a child to Smart Children.</p>
              <div className={styles.panelFooter}>
                <Link className={styles.secondaryButton} to="/caretaker/requests/new">
                  Admit a Child
                  <span className="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
                </Link>
              </div>
            </div>
          </section>
        </>
      ) : (
        <section className={styles.modulesGrid} aria-label="Caretaker actions">
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <span className="material-symbols-outlined" aria-hidden="true">manage_search</span>
              <h2>Admit a Child</h2>
            </div>
            <p className={styles.panelDescription}>You can manage children after staff approve your admission request.</p>
            <div className={styles.panelFooter}>
              <Link className={styles.primaryButton} to="/caretaker/requests/new">
                Admit a Child
                <span className="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
