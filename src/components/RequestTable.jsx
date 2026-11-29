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
    setPendingAction({ request, action });
  }

  async function handleConfirm() {
    if (!pendingAction?.request || !pendingAction?.action) return;

    const { request, action } = pendingAction;
    setIsSubmitting(true);
    try {
      if (action === "Approve") {
        await onApprove?.(request);
      } else if (action === "Reject") {
        await onReject?.(request);
      }
      setPendingAction(null);
    } catch (error) {
      alert(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCancel() {
    setPendingAction(null);
  }

  function formatLocalDate(value) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

  const activeAction = pendingAction?.action || "";
  const activeRequest = pendingAction?.request;

  return (
    <div className={styles.panel}>
      <table className={styles.table} aria-label="Account requests">
        <thead>
          <tr>
            <th scope="col">Details</th>
            <th scope="col">Name</th>
            <th scope="col">Email</th>
            <th scope="col">Request Type</th>
            <th scope="col">Requested Role</th>
            <th scope="col">Request Date</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>

        <tbody>
          {paginatedRequests.map((request) => {
            const isExpanded = expandedRows.has(request.requestId);

            return (
              <Fragment key={request.requestId}>
                <tr>
                  <td>
                    <button
                      type="button"
                      className={styles.expandButton}
                      onClick={() => toggleRow(request.requestId)}
                      aria-expanded={isExpanded}
                      aria-controls={isExpanded ? `account-details-${request.requestId}` : undefined}
                      aria-label={`${
                        isExpanded ? "Hide" : "Show"
                      } details for ${request.firstName} ${request.lastName}`}
                    >
                      <span aria-hidden="true">{isExpanded ? "−" : "+"}</span>{" "}
                      {isExpanded ? "Hide" : "Details"}
                    </button>
                  </td>

                  <td>
                    {request.firstName} {request.lastName}
                  </td>

                  <td>{request.email || "Not provided"}</td>

                  <td>
                    <span className={styles.typeCell}>
                      {request.type === "New" && (
                        <span
                          className={`material-symbols-outlined ${styles.addIcon} ${styles.bgAdd}`}
                          aria-hidden="true">
                          person_add
                        </span>
                      )}

                      {request.type === "Remove" && (
                        <span
                          className={`material-symbols-outlined ${styles.removeIcon} ${styles.bgRemove}`}
                          aria-hidden="true">
                          person_off
                        </span>
                      )}
                      <span>{request.type === "New" ? "Add" : "Remove"}</span>
                    </span>
                  </td>
                  <td>{request.requestedRole}</td>
                  <td>{formatLocalDate(request.requestDate)}</td>
                  <td>
                    {request.status === "Pending" ? (
                      <div className={styles.actionGroup}>
                        <button
                          type="button"
                          className={styles.btnApprove}
                          onClick={() =>
                            handleActionClick(request, "Approve")
                          }
                        >
                          Approve
                        </button>

                        <button
                          type="button"
                          className={styles.btnReject}
                          onClick={() =>
                            handleActionClick(request, "Reject")
                          }
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`${styles.badge} ${
                          request.status === "Approved"
                            ? styles.badgeApproved
                            : styles.badgeRejected
                        }`}
                      >
                        {request.status}
                      </span>
                    )}
                  </td>
                </tr>

                {isExpanded && (
                  <tr id={`account-details-${request.requestId}`} className={styles.detailsRow}>
                    <td colSpan="8">
                      <div className={styles.requestDetails}>
                        <strong>Contact Details</strong>

                        <span>
                          <b>Email:</b> {request.email}
                        </span>

                        <span>
                          <b>Phone:</b> {request.phone}
                        </span>

                        <span>
                          <b>Address:</b> {request.mailingAddress || "Not provided"}
                        </span>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>

      {totalItems > 0 && (
        <div className={styles.paginationContainer}>
          <div className={styles.pagination}>            
            
            <span className={styles.itemsSummary}>
              Showing <strong>{startIndex + 1}</strong>–
              <strong>{endIndex}</strong> of <strong>{totalItems}</strong>
            </span>

            <button
              type="button"
              className={styles.iconButton}
              onClick={() => setCurrentPage((prev) => prev - 1)}
              disabled={safeCurrentPage === 1}
              aria-label="Previous page">
              <span className="material-symbols-outlined">
                chevron_left
              </span>
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <span className={styles.pageNumber} key={page}>
                Page {page}
              </span>
            ))}

            <button
              type="button"
              className={styles.iconButton}
              onClick={() => setCurrentPage((prev) => prev + 1)}
              disabled={safeCurrentPage === totalPages}
              aria-label="Next page">
              <span className="material-symbols-outlined">
                chevron_right
              </span>
            </button>
          </div>
        </div>
      )} 

      {activeRequest &&
        activeAction &&
        createPortal(
          <div
            className={styles.modalOverlay}
            role="dialog"
            aria-modal="true"
          >
            <div className={styles.modal}>
                {activeAction === "Approve" && (
                  <h2 className={styles.modalTitle}>Confirm Approval</h2>
                )}
                {activeAction === "Reject" && (
                  <h2 className={styles.modalTitle}>Confirm Rejection</h2>
                )}
              <p>
                Are you sure you want to{" "}
                <strong>{activeAction}</strong> the{" "}
                <strong>{activeRequest.type}</strong> request for{" "}
                <strong>
                  {activeRequest.firstName} {activeRequest.lastName}
                </strong>
                ?
              </p>

              {activeAction === "Approve" &&
                activeRequest.type === "Remove" && (
                  <p className={styles.warningText}>
                    *This will permanently remove this user from the system.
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
