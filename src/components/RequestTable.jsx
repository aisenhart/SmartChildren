import AttendancePagination from "./AttendancePagination";
import styles from "./RequestTable.module.css";
import { Fragment, useState } from "react";
import { createPortal } from "react-dom";

export default function RequestTable({
  requests = [],
  onApprove,
  onReject,
  pagesize = 5,
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pendingAction, setPendingAction] = useState(null);
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");

  const totalItems = requests.length;
  const totalPages = Math.ceil(totalItems / pagesize) || 1;
  const safeCurrentPage = Math.min(Math.max(currentPage, 1), totalPages);

  const startIndex = (safeCurrentPage - 1) * pagesize;
  const endIndex = Math.min(startIndex + pagesize, totalItems);
  const paginatedRequests = requests.slice(startIndex, endIndex);

  function toggleRow(requestId) {
    setExpandedRows((current) => {
      const next = new Set(current);

      if (next.has(requestId)) {
        next.delete(requestId);
      } else {
        next.add(requestId);
      }

      return next;
    });
  }

  function handleActionClick(request, action) {
    if (!request || !action) return;
    setActionError("");
    setPendingAction({ request, action });
  }

  async function handleConfirm() {
    if (!pendingAction?.request || !pendingAction?.action || isSubmitting) return;

    const { request, action } = pendingAction;
    setIsSubmitting(true);
    setActionError("");
    try {
      if (action === "Approve") {
        await onApprove(request);
      } else if (action === "Reject") {
        await onReject(request);
      }
      setPendingAction(null);
    } catch (error) {
      setActionError(error.message || "Unable to process this request.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCancel() {
    setPendingAction(null);
  }

  const activeAction = pendingAction?.action || "";
  const activeRequest = pendingAction?.request;

  return (
    <div className={`${styles.panel} ${styles.accountPanel}`}>
      <div className={styles.accountTableScroll}>
        <table className={`${styles.table} ${styles.accountTable}`} aria-label="Account requests">
          <thead>
            <tr>
              <th scope="col">Account</th>
              <th scope="col">Request type</th>
              <th scope="col">Role</th>
              <th scope="col">Submitted</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedRequests.map((request) => {
              const isExpanded = expandedRows.has(request.requestId);
              const name = `${request.firstName} ${request.lastName}`;
              const detailsId = `account-details-${request.requestId}`;

              return (
                <Fragment key={request.requestId}>
                  <tr className={styles.accountRow}>
                    <td>
                      <button
                        type="button"
                        className={styles.accountName}
                        onClick={() => toggleRow(request.requestId)}
                        aria-expanded={isExpanded}
                        aria-controls={isExpanded ? detailsId : undefined}
                        aria-label={`${isExpanded ? "Hide" : "Show"} details for ${name}`}
                      >
                        <span className={styles.chevron} aria-hidden="true" />
                        {name}
                      </button>
                      <span className={styles.accountEmail}>{request.email || "Email not provided"}</span>
                    </td>
                    <td><span className={styles.mobileLabel} aria-hidden="true">Request type</span>{request.type === "New" ? "New account" : "Account removal"}</td>
                    <td><span className={styles.mobileLabel} aria-hidden="true">Role</span>{request.requestedRole}</td>
                    <td><span className={styles.mobileLabel} aria-hidden="true">Submitted</span>{request.createdOn}</td>
                    <td>
                      {request.status === "Pending" ? (
                        <div className={styles.actionGroup}>
                          <button type="button" className={styles.btnApprove} onClick={() => handleActionClick(request, "Approve")}>
                            Approve
                          </button>
                          <button type="button" className={styles.btnReject} onClick={() => handleActionClick(request, "Reject")}>
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className={`${styles.badge} ${request.status === "Approved" ? styles.badgeApproved : styles.badgeRejected}`}>
                          {request.status}
                        </span>
                      )}
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr id={detailsId} className={styles.detailsRow}>
                      <td colSpan="5">
                        <div className={styles.requestDetails}>
                          <strong>Contact details</strong>
                          <span><b>Phone</b> {request.phone || "Not provided"}</span>
                          <span><b>Address</b> {request.mailingAddress || "Not provided"}</span>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <AttendancePagination label="Account requests pagination" pageSize={pagesize} total={totalItems} page={safeCurrentPage} onPageChange={setCurrentPage} />

      {activeRequest &&
        activeAction &&
        createPortal(
          <div
            className={styles.modalOverlay}
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-review-title"
          >
            <div className={styles.modal}>
              <h2 id="account-review-title" className={styles.modalTitle}>
                {activeAction === "Approve" ? "Confirm Approval" : "Confirm Rejection"}
              </h2>
              <p>
                {activeAction} the {activeRequest.type === "New" ? "new account" : "account removal"} request for{" "}
                <strong>{activeRequest.firstName} {activeRequest.lastName}</strong>?
              </p>

              {actionError && <p className={styles.warningText} role="alert">{actionError}</p>}
              {activeAction === "Approve" &&
                activeRequest.type === "Remove" && (
                  <p className={styles.warningText}>
                    Approving this request archives the account.
                  </p>
                )}

              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={handleCancel}
                  className={styles.cancelButton}
                  disabled={isSubmitting}
                >Cancel
                </button>

                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={isSubmitting}
                  className={
                    activeAction === "Approve"
                      ? styles.confirmApproveButton
                      : styles.confirmRejectButton
                  }
                >{isSubmitting ? "Saving..." : `Yes, ${activeAction}`}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
