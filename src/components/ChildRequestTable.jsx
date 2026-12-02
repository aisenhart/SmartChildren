import styles from "./RequestTable.module.css";
import { Fragment, useState } from "react";
import { createPortal } from "react-dom";

function caretakerDetails(request) {
  const caretaker = request.primaryCaretaker || {};
  const caretakerName = caretaker.fullName || [caretaker.firstName, caretaker.lastName]
    .filter(Boolean)
    .join(" ");

  return {
    name: caretakerName || request.primaryCaretakerName || "Not provided",
    email: caretaker.email || request.caretakerEmail || "Not provided",
    phone: caretaker.phone || request.caretakerPhone || "Not provided",
    address: caretaker.mailingAddress || request.mailingAddress || "Not provided",
  };
}

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function isPrimaryCaretakerRequester(request) {
  const requester = request.requestCreatedBy;
  const caretaker = request.primaryCaretaker;

  if (!requester || !caretaker) return false;

  return ["firstName", "lastName", "email", "phone", "mailingAddress"].every((field) => {
    const requesterValue = normalize(requester[field]);
    const caretakerValue = normalize(caretaker[field]);

    return requesterValue && caretakerValue && requesterValue === caretakerValue;
  });
}

function additionalCaretakerDetails(request) {
  return Array.isArray(request.additionalCaretakers)
    ? request.additionalCaretakers
    : [];
}

function personName(person) {
  return person?.fullName || [person?.firstName, person?.lastName]
    .filter(Boolean)
    .join(" ") || "Unnamed caretaker";
}

export default function ChildRequestTable({ requests = [], updateRequestStatus, onEnroll, onWithdraw, onDecision }) {
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [pendingAction, setPendingAction] = useState(null);
  const [validationError, setValidationError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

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

  function updateStatus(request, status) {
    updateRequestStatus(request.requestId, status);
  }

  function handleActionClick(request, action) {
    const isInvalidApproval = !onDecision && action === "Approve" && !isPrimaryCaretakerRequester(request);
    setValidationError(
      isInvalidApproval
        ? "This request cannot be processed because it was not submitted by the child's primary caretaker."
        : ""
    );
    setPendingAction({ request, action });
  }

  async function handleConfirm() {
    if (!pendingAction) return;
    setIsProcessing(true);
    setValidationError("");
    try {
      const status = pendingAction.action === "Approve" ? "Approved" : "Rejected";
      if (onDecision) {
        await onDecision(pendingAction.request, status);
      } else {
        if (pendingAction.action === "Approve") {
          if (!isPrimaryCaretakerRequester(pendingAction.request)) return;
          if (pendingAction.request.type === "Remove") onWithdraw?.(pendingAction.request);
          else onEnroll?.(pendingAction.request);
        }
        await updateStatus(pendingAction.request, status);
      }
      setPendingAction(null);
    } catch (error) {
      setValidationError(error.message || "Unable to process this request.");
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <div className={styles.panel}>
      <table className={styles.table} aria-label="Child enrollment requests">
        <thead>
          <tr>
            <th scope="col">Details</th>
            <th scope="col">Request ID</th>
            <th scope="col">Request Type</th>
            <th scope="col">Child Name</th>
            <th scope="col">Date of Birth</th>
            <th scope="col">Primary Caretaker Name</th>
            <th scope="col">Authorized Caretaker Count</th>
            <th scope="col">Request Date</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => {
            const caretaker = caretakerDetails(request);
            const additionalCaretakers = additionalCaretakerDetails(request);
            const isPending = request.status === "Pending";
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
                      aria-controls={isExpanded ? `child-details-${request.requestId}` : undefined}
                      aria-label={`${isExpanded ? "Hide" : "Show"} primary caretaker details for ${request.firstName} ${request.lastName}`}
                    >
                      <span aria-hidden="true">{isExpanded ? "−" : "+"}</span>{" "}
                      {isExpanded ? "Hide" : "Details"}
                    </button>
                  </td>
                  <td>{request.requestId}</td>
                  <td>
                    <span className={styles.typeCell}>
                      {request.type === "New" && (
                        <span
                          className={`material-symbols-outlined ${styles.addIcon} ${styles.bgAdd}`}
                          aria-hidden="true"
                        >
                          person_add
                        </span>
                      )}
                      {request.type === "Remove" && (
                        <span
                          className={`material-symbols-outlined ${styles.removeIcon} ${styles.bgRemove}`}
                          aria-hidden="true"
                        >
                          person_off
                        </span>
                      )}
                      <span>{request.type === "New" ? "Add" : "Remove"}</span>
                    </span>
                  </td>
                  <td>{request.firstName} {request.lastName}</td>
                  <td>{request.dateOfBirth || "Not provided"}</td>
                  <td>{caretaker.name}</td>
                  <td>{additionalCaretakers.length}</td>
                  <td>{request.requestDate|| "Not provided"}</td>
                  <td>
                    {isPending ? (
                      <div className={styles.actionGroup}>
                        <button
                          type="button"
                          className={styles.btnApprove}
                          onClick={() => handleActionClick(request, "Approve")}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className={styles.btnReject}
                          onClick={() => handleActionClick(request, "Reject")}
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className={`${styles.badge} ${
                        request.status === "Approved"
                          ? styles.badgeApproved
                          : styles.badgeRejected
                      }`}>
                        {request.status}
                      </span>
                    )}
                  </td>
                </tr>
                {isExpanded && (
                  <tr id={`child-details-${request.requestId}`} className={styles.detailsRow}>
                    <td colSpan="9">
                      <div className={styles.requestDetails}>
                        <strong>Primary Caretaker Details</strong>
                        <span><b>Name:</b> {caretaker.name}</span>
                        <span><b>Email:</b> {caretaker.email}</span>
                        <span><b>Phone:</b> {caretaker.phone}</span>
                        <span><b>Mailing Address:</b> {caretaker.address}</span>
                        <strong>Additional Caretakers ({additionalCaretakers.length})</strong>
                        {additionalCaretakers.length > 0 ? (
                          additionalCaretakers.map((additionalCaretaker, index) => (
                            <div className={styles.additionalCaretaker} key={`${request.requestId}-caretaker-${index}`}>
                              <b>{personName(additionalCaretaker)}</b>
                              {additionalCaretaker.relationship && (
                                <span><b>Relationship:</b> {additionalCaretaker.relationship}</span>
                              )}
                              <span><b>Email:</b> {additionalCaretaker.email || "Not provided"}</span>
                              <span><b>Phone:</b> {additionalCaretaker.phone || "Not provided"}</span>
                              <span><b>Mailing Address:</b> {additionalCaretaker.mailingAddress || "Not provided"}</span>
                            </div>
                          ))
                        ) : (
                          <span>No additional caretakers listed.</span>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>

      {pendingAction &&
        createPortal(
          <div className={styles.modalOverlay} role="dialog" aria-modal="true">
            <div className={styles.modal}>
              <h2 className={styles.modalTitle}>
                {pendingAction.action === "Approve" && pendingAction.request.type === "Remove"
                  ? "Confirm Withdrawal Approval"
                  : pendingAction.action === "Approve"
                    ? "Confirm Admission"
                    : "Confirm Rejection"}
              </h2>
              <p>
                {pendingAction.request.type === "Remove"
                  ? pendingAction.action === "Approve"
                    ? "Are you sure you want to approve the withdrawal of"
                    : "Are you sure you want to reject the withdrawal request for"
                  : `Are you sure you want to ${pendingAction.action === "Approve" ? "admit" : "reject"} the enrollment request for`} {" "}
                <strong>
                  {pendingAction.request.firstName} {pendingAction.request.lastName}
                </strong>
                ?
              </p>
              {validationError && (
                <p className={styles.warningText} role="alert">
                  {validationError}
                </p>
              )}
              {pendingAction.action === "Approve" && pendingAction.request.type === "Remove" && !validationError && (
                <p className={styles.warningText}>
                  Approving this withdrawal will remove the student from the facility.
                </p>
              )}
              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className={styles.cancelButton}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={isProcessing || (pendingAction.action === "Approve" && Boolean(validationError))}
                  className={pendingAction.action === "Approve"
                    ? styles.confirmApproveButton
                    : styles.confirmRejectButton}
                >
                  Yes, {pendingAction.action === "Approve"
                    ? pendingAction.request.type === "Remove" ? "Approve Withdrawal" : "Admit"
                    : "Reject"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
