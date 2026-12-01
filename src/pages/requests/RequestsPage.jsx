import ChildRequestTable from "../../components/ChildRequestTable";
import RequestTable from "../../components/RequestTable";
import styles from "./RequestsPage.module.css";

export default function RequestsPage({ requests, updateRequestStatus, onApprove, onEnroll, onWithdraw, onDecision, isStaff = false }) {
  return (
    <div className="page">
        <section>
            <h1 className={styles.pageTitle}>Requests</h1>
            <p className={styles.description}>
              {isStaff
                ? "Review, approve or reject child enrollment and withdrawal requests."
                : "Review, approve or reject user account requests."}
              {" "}Add requests {isStaff ? "enroll a child" : "create an account"}; Remove requests {isStaff ? "withdraw a child" : "archive an account"}.
              {" "}Select Details to view more information about a request.
            </p>
        </section>

        <div>
          {isStaff ? (
            <ChildRequestTable
              requests={requests}
              updateRequestStatus={updateRequestStatus}
              onEnroll={onEnroll}
              onWithdraw={onWithdraw}
              onDecision={onDecision}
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
