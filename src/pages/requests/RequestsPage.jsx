import { useState } from "react";
import ChildRequestTable from "../../components/ChildRequestTable";
import RequestTable from "../../components/RequestTable";
import styles from "./RequestsPage.module.css";

const accountTabs = [
  { type: "All", label: "All requests", queue: "account requests" },
  { type: "New", label: "New accounts", queue: "account creation requests" },
  { type: "Remove", label: "Account removals", queue: "account removal requests" },
];

function RequestQueueTabs({ selected, onChange }) {
  function navigate(event, index) {
    const last = accountTabs.length - 1;
    let next;
    switch (event.key) {
      case "ArrowRight": next = index === last ? 0 : index + 1; break;
      case "ArrowLeft": next = index === 0 ? last : index - 1; break;
      case "Home": next = 0; break;
      case "End": next = last; break;
      default: return;
    }
    event.preventDefault();
    event.currentTarget.parentElement.children[next].focus();
    onChange(accountTabs[next].type);
  }

  return (
    <div className={styles.tabs} role="tablist" aria-label="Account request queues">
      {accountTabs.map(({ type, label }, index) => (
        <button key={type} id={`queue-tab-${type}`} type="button" role="tab"
          aria-selected={selected === type} aria-controls="account-request-results"
          tabIndex={selected === type ? 0 : -1}
          onKeyDown={(event) => navigate(event, index)} onClick={() => onChange(type)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function QueueResults({ requests = [], isLoading, error, queue, isStaff, onApprove, onReject, onDecision }) {
  const [notice, setNotice] = useState("");
  async function review(action, ...args) {
    setNotice("");
    setNotice(await action(...args));
  }

  return (
    <>
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      {isLoading ? (
        <p className={styles.queueMessage} role="status">Loading {queue}…</p>
      ) : error ? (
        <div className={styles.queueMessage} role="alert">
          <strong>Unable to load {queue}.</strong>
          <p>{error}</p>
        </div>
      ) : requests.length === 0 ? (
        <p className={styles.queueMessage} role="status">No pending {queue}.</p>
      ) : isStaff ? (
        <ChildRequestTable requests={requests} onDecision={(...args) => review(onDecision, ...args)} />
      ) : (
        <RequestTable requests={requests} onApprove={(request) => review(onApprove, request)} onReject={(request) => review(onReject, request)} />
      )}
    </>
  );
}

export default function RequestsPage({ queueType, onQueueTypeChange, onRetry, isStaff = false, ...queueProps }) {
  const queue = isStaff ? "child enrollment and withdrawal requests" : accountTabs.find(({ type }) => type === queueType).queue;
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.pageTitle}>Requests</h1>
          <p>{isStaff ? "Review pending child enrollment and withdrawal requests." : "Review pending requests to create or remove an account."}</p>
        </div>
        <button type="button" className={styles.refreshButton} onClick={onRetry} disabled={queueProps.isLoading}>Refresh</button>
      </header>
      {isStaff ? <QueueResults {...queueProps} queue={queue} isStaff /> : <>
        <RequestQueueTabs selected={queueType} onChange={onQueueTypeChange} />
        <div role="tabpanel" id="account-request-results" aria-labelledby={`queue-tab-${queueType}`} tabIndex={0}>
          <QueueResults key={queueType} {...queueProps} queue={queue} />
        </div>
      </>}
    </div>
  );
}
