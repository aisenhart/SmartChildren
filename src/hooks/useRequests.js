import { useState } from "react";
import { sampleChildRequests } from "../data/sampleChildRequests.js";

export default function useRequests() {
  const storageKey = "smart-children-child-requests-v2";

  const [requests, setRequests] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(saved) ? saved : sampleChildRequests;
    } catch {
      return sampleChildRequests;
    }
  });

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
    localStorage.setItem(storageKey, JSON.stringify(updated));
    setRequests(updated);
  }

  return { requests, updateRequestStatus, addRequest };
}
