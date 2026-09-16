import ChildRequestTable from "../../components/ChildRequestTable";
import RequestTable from "../../components/RequestTable";
import styles from "./RequestsPage.module.css";

export default function RequestsPage({ requests, updateRequestStatus, onApprove, onEnroll, onWithdraw, isStaff = false }) {
  return (
    <div className="page">
        <section>
            <h1 className={styles.pageTitle}>Requests</h1>
            <p className={styles.description}>
              {isStaff
                ? "Review, approve or reject child enrollment requests."
                : "Review, approve or reject user account requests."}
            </p>
        </section>

        <div>
          {isStaff ? (
            <ChildRequestTable
              requests={requests}
              updateRequestStatus={updateRequestStatus}
              onEnroll={onEnroll}
              onWithdraw={onWithdraw}
            />
          ) : (
            <RequestTable
              requests={requests}
              updateRequestStatus={updateRequestStatus}
              onApprove={onApprove}
            />
          )}
        </div>
    </div>
    
  );
}