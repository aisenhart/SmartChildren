import { useState } from "react";
import { sampleRequests } from "../data/sampleRequests";
import { sampleChildRequests } from "../data/sampleChildRequests";

export default function useRequests(requestType = "account") {
  const isChildRequest = requestType === "child";
  const initialRequests = isChildRequest ? sampleChildRequests : sampleRequests;
  const storageKey = isChildRequest
    ? "smart-children-child-requests-v2"
    : "smart-children-requests-v1";

  const [requests, setRequests] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(saved) ? saved : initialRequests;
    } catch {
      return initialRequests;
    }
  });

  function updateRequestStatus(requestId, status) {
    const updated = requests.map((req) =>
      req.requestId === requestId ? { ...req, status } : req
    );
    setRequests(updated);

    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to persist requests state:", e);
    }
  }

  return { requests, updateRequestStatus };
}
