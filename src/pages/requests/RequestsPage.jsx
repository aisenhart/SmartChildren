import RequestTable from "../../components/RequestTable";
import styles from "./RequestsPage.module.css";

export default function RequestsPage({ requests, updateRequestStatus, onApprove }) {
  return (
    <div className="page">
        <section>
            <h1 className={styles.pageTitle}>Requests</h1>
            <p className={styles.description}>Review, approve or reject user account requests.</p>
        </section>

        <div>
            <RequestTable requests={requests} updateRequestStatus={updateRequestStatus} onApprove={onApprove} />
        </div>
    </div>
    
  );
}