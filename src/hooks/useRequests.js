import { useState } from "react";
import { sampleRequests } from "../data/sampleRequests.js";
import { sampleChildRequests } from "../data/sampleChildRequests.js";
import { createAccountRequest } from "../helpers/accountRequests.js";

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

  function addAccountRequest(input) {
    const request = createAccountRequest(input);
    let updated;
    try {
      // Include requests submitted in another tab since this form opened.
      const saved = JSON.parse(localStorage.getItem(storageKey));
      updated = [request, ...(Array.isArray(saved) ? saved : requests)];
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch {
      throw new Error("Your request could not be saved. Check that browser storage is available and try again.");
    }
    setRequests(updated);
  }

  function updateRequestStatus(requestId, status) {
    // Preserve submissions made after the administrator opened the queue.
    let current = requests;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (Array.isArray(saved)) current = saved;
    } catch {
      // Keep the current session usable if storage cannot be read.
    }
    const updated = current.map((req) =>
      req.requestId === requestId ? { ...req, status } : req
    );
    setRequests(updated);

    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to persist requests state:", e);
    }
  }

  function addRequest(request) {
    const nextRequest = {
      ...request,
      requestId: `request-${Date.now()}`,
      requestDate: new Date().toISOString().slice(0, 10),
    };
    const updated = [...requests, nextRequest];
    setRequests(updated);
    localStorage.setItem(storageKey, JSON.stringify(updated));
  }

  return { requests, updateRequestStatus, addAccountRequest, addRequest };
}
