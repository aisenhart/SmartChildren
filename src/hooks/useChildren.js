import { useState } from "react";
import { sampleChildren } from "../data/sampleChildren";

const STORAGE_KEY = "smart-children-directory-v1";

export default function useChildren() {
  const [children, setChildren] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return Array.isArray(saved)
        ? saved.map((child) => ({ ...child, isArchived: child.isArchived ?? false }))
        : sampleChildren;
    } catch {
      return sampleChildren;
    }
  });

  function addChild(request) {
    if (children.some((child) => child.requestId === request.requestId)) {
      return false;
    }

    const child = {
      requestId: request.requestId,
      firstName: request.firstName,
      lastName: request.lastName,
      dateOfBirth: request.dateOfBirth,
      primaryCaretaker: request.primaryCaretaker,
      additionalCaretakers: request.additionalCaretakers ?? [],
      enrolledAt: new Date().toISOString(),
      isArchived: false,
    };
    const updatedChildren = [...children, child];

    setChildren(updatedChildren);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedChildren));
    return true;
  }

  function removeChild(request) {
    const updatedChildren = children.map((child) => {
      const matchesRequest = child.requestId === request.requestId;
      const matchesName = `${child.firstName} ${child.lastName}` === `${request.firstName} ${request.lastName}`;

      return matchesRequest || matchesName
        ? { ...child, isArchived: true, archivedAt: new Date().toISOString() }
        : child;
    });

    setChildren(updatedChildren);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedChildren));
  }

  return { children, addChild, removeChild };
}
