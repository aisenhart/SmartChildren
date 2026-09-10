// src/hooks/useRequests.js
import { useState } from "react";
import { sampleRequests } from "../data/sampleRequests";

export default function useRequests() {
  const [requests, setRequests] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("smart-children-requests-v1"));
      return Array.isArray(saved) ? saved : sampleRequests;
    } catch {
      return sampleRequests;
    }
  });

  function updateRequestStatus(requestId, status) {
    const updated = requests.map((req) =>
      req.requestId === requestId ? { ...req, status } : req
    );
    setRequests(updated);

    try {
      localStorage.setItem("smart-children-requests-v1", JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to persist requests state:", e);
    }
  }

  return { requests, updateRequestStatus };
}