import styles from "./RequestTable.module.css";
import { Fragment, useState } from "react";
import { createPortal } from "react-dom";

export default function RequestTable({
  requests = [],
  updateRequestStatus,
  onApprove,
}) {
  const [pendingAction, setPendingAction] = useState(null);
  const [expandedRows, setExpandedRows] = useState(new Set());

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

  function handleConfirm() {
    if (!pendingAction?.request || !pendingAction?.action) return;

    const { request, action } = pendingAction;

    if (action === "Approve") {
      try {
        onApprove(request);
        updateRequestStatus(request.requestId, "Approved");
      } catch (error) {
        alert(error.message);
        setPendingAction(null);
        return;
      }
    }

    if (action === "Reject") {
      updateRequestStatus(request.requestId, "Rejected");
    }

    setPendingAction(null);
  }

  function handleCancel() {
    setPendingAction(null);
  }

  const activeAction = pendingAction?.action || "";
  const activeRequest = pendingAction?.request;

  return (
    <div className={styles.panel}>
      <table className={styles.table} aria-label="Account requests">
        <thead>
          <tr>
            <th scope="col" aria-label="Expand row"></th>
            <th scope="col">Request ID</th>
            <th scope="col">Name</th>
            <th scope="col">Email</th>
            <th scope="col">Request Type</th>
            <th scope="col">Requested Role</th>
            <th scope="col">Request Date</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>

        <tbody>
          {requests.map((request) => {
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
                      aria-label={`${
                        isExpanded ? "Hide" : "Show"
                      } details for ${request.firstName} ${request.lastName}`}
                    >
                      {isExpanded ? "−" : "+"}
                    </button>
                  </td>

                  <td>{request.requestId}</td>

                  <td>
                    {request.firstName} {request.lastName}
                  </td>

                  <td>{request.email || "Not provided"}</td>

                  <td>
                    <span className={styles.typeCell}>
                      {request.type === "New" && (
                        <span
                          className={`material-symbols-outlined ${styles.addIcon}`}
                          aria-label="Add request">
                          person_add
                        </span>
                      )}

                      {request.type === "Remove" && (
                        <span
                          className={`material-symbols-outlined ${styles.removeIcon}`}
                          aria-label="Remove request">
                          person_off
                        </span>
                      )}
                    </span>
                  </td>
                  <td>{request.requestedRole}</td>
                  <td>{request.requestDate}</td>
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
                  <tr className={styles.detailsRow}>
                    <td colSpan="9">
                      <div className={styles.requestDetails}>
                        <strong>Contact Details</strong>

                        <span>
                          <b>Email:</b> {request.email}
                        </span>

                        <span>
                          <b>Phone:</b> {request.phone}
                        </span>

                        <span>
                          <b>Address:</b> {request.mailingAddress}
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
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleConfirm}
                  className={
                    activeAction === "Approve"
                      ? styles.confirmApproveButton
                      : styles.confirmRejectButton
                  }
                >
                  Yes, {activeAction}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}