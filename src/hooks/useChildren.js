import { useState } from "react";
import { sampleChildren } from "../data/sampleChildren";
import { sampleUsers } from "../data/sampleUsers";
import { recordVisit } from "../helpers/attendance";

const STORAGE_KEY = "smart-children-directory-v2";

function createPaymentId() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `payment-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function normalizePaymentRecord(entry, child, paymentInfo) {
  const caretaker = child.primaryCaretaker || {};

  return {
    paymentId: entry.paymentId || createPaymentId(),
    childId: child.childId || child.requestId || "",
    childFirstName: entry.childFirstName || child.firstName || "",
    childLastName: entry.childLastName || child.lastName || "",
    primaryCaretakerFirstName: entry.primaryCaretakerFirstName || caretaker.firstName || "",
    primaryCaretakerLastName: entry.primaryCaretakerLastName || caretaker.lastName || "",
    dueOn: entry.dueOn || paymentInfo.dueOn || "",
    amountDue: Number(entry.amountDue ?? paymentInfo.amountDue ?? 0),
    paidOn: entry.paidOn || entry.date || "",
    amountPaid: Number(entry.amountPaid ?? 0),
    balanceToBePaid: Number(entry.balanceToBePaid ?? entry.remainingBalance ?? 0),
    paidBy: entry.paidBy || "",
    paymentMethod: entry.paymentMethod || "Credit card",
    cardLast4: entry.cardLast4 || "",
    recordedBy: entry.recordedBy || "Staff",
    recordedAt: entry.recordedAt || new Date().toISOString(),
    type: entry.type || "payment",
    status: entry.status || "posted",
  };
}

function normalizeChild(child) {
  const primaryCaretaker = child.primaryCaretaker || {
    firstName: child.primaryCaretakerName?.split(" ")[0] || "",
    lastName: child.primaryCaretakerName?.split(" ").slice(1).join(" ") || "",
  };

  const normalizedPaymentInfo = {
    dueOn: child.paymentInfo?.dueOn || "",
    amountDue: Number(child.paymentInfo?.amountDue ?? 0),
    paidOn: child.paymentInfo?.paidOn || "",
    amountPaid: Number(child.paymentInfo?.amountPaid ?? 0),
    balanceToBePaid: Number(child.paymentInfo?.balanceToBePaid ?? 0),
    paymentHistory: [],
  };
  const matchingCaretaker = sampleUsers.find((user) =>
    user.role === "Caretaker" &&
    ((user.email && user.email === primaryCaretaker.email) ||
      (user.firstName === primaryCaretaker.firstName && user.lastName === primaryCaretaker.lastName))
  );

  normalizedPaymentInfo.paymentHistory = Array.isArray(child.paymentInfo?.paymentHistory)
    ? child.paymentInfo.paymentHistory.map((entry) => normalizePaymentRecord(entry, child, normalizedPaymentInfo))
    : [];

  const totalPaid = normalizedPaymentInfo.paymentHistory.reduce(
    (sum, entry) => sum + Number(entry.amountPaid ?? 0),
    0
  );

  if (normalizedPaymentInfo.paymentHistory.length > 0) {
    normalizedPaymentInfo.amountPaid = totalPaid;
    normalizedPaymentInfo.balanceToBePaid = Math.max(
      normalizedPaymentInfo.amountDue - totalPaid,
      0
    );
    normalizedPaymentInfo.paidOn = normalizedPaymentInfo.paymentHistory.at(-1)?.paidOn || "";
  }

  return {
    ...child,
    childId: child.childId || child.requestId,
    primaryCaretakerId: child.primaryCaretakerId || primaryCaretaker.id || matchingCaretaker?.id || "",
    dateOfBirth: child.dateOfBirth || child.dob || "",
    primaryCaretaker,
    additionalCaretakers: child.additionalCaretakers || child.otherCaretakers || [],
    attendanceRecords: child.attendanceRecords || [],
    paymentInfo: normalizedPaymentInfo,
    isArchived: child.isArchived ?? false,
  };
}

export default function useChildren() {
  const [children, setChildren] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return Array.isArray(saved)
        ? saved.map(normalizeChild)
        : sampleChildren.map(normalizeChild);
    } catch {
      return sampleChildren.map(normalizeChild);
    }
  });

  function addChild(request) {
    const child = normalizeChild({
      childId: `enrolled-${request.requestId}`,
      requestId: request.requestId,
      firstName: request.firstName,
      lastName: request.lastName,
      dateOfBirth: request.dateOfBirth,
      primaryCaretaker: request.primaryCaretaker,
      additionalCaretakers: request.additionalCaretakers ?? [],
      enrolledAt: new Date().toISOString(),
      isArchived: false,
    });
    const existingIndex = children.findIndex(
      (existingChild) => existingChild.requestId === request.requestId
    );
    const updatedChildren = existingIndex === -1
      ? [...children, child]
      : children.map((existingChild, index) =>
        index === existingIndex
          ? { ...existingChild, ...child, isArchived: false, archivedAt: undefined }
          : existingChild
      );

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

  function updateChildPaymentInfo(firstName, lastName, paymentInfo) {
    const updatedChildren = children.map((child) => {
      const matchesChild = child.firstName === firstName && child.lastName === lastName;

      if (!matchesChild) {
        return child;
      }

      const amountDue = Number(paymentInfo?.amountDue ?? 0);
      const paymentHistory = child.paymentInfo?.paymentHistory || [];
      const totalPaid = paymentHistory.reduce(
        (sum, entry) => sum + Number(entry.amountPaid ?? 0),
        0
      );

      const normalizedPaymentInfo = {
        dueOn: paymentInfo?.dueOn || "",
        amountDue,
        paidOn: paymentHistory.at(-1)?.paidOn || paymentInfo?.paidOn || "",
        amountPaid: totalPaid || Number(paymentInfo?.amountPaid ?? 0),
        balanceToBePaid: Math.max(amountDue - totalPaid, 0),
        paymentHistory,
      };

      return {
        ...child,
        paymentInfo: normalizedPaymentInfo,
      };
    });

    setChildren(updatedChildren);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedChildren));
  }

  function addChildPaymentRecord(firstName, lastName, payment) {
    const recordedAt = new Date().toISOString();
    const recordedBy = sessionStorage.getItem("smart-children-role") || "Staff";
    let addedRecord;

    const updatedChildren = children.map((child) => {
      if (child.firstName !== firstName || child.lastName !== lastName) {
        return child;
      }

      const paymentInfo = child.paymentInfo || {};
      const paymentHistory = paymentInfo.paymentHistory || [];
      const totalPaid = paymentHistory.reduce(
        (sum, entry) => sum + Number(entry.amountPaid ?? 0),
        0
      );
      const amountPaid = Number(payment.amountPaid ?? 0);
      const amountDue = Number(paymentInfo.amountDue ?? 0);
      const balanceToBePaid = Math.max(amountDue - totalPaid - amountPaid, 0);

      addedRecord = normalizePaymentRecord({
        ...payment,
        paymentId: createPaymentId(),
        paidOn: payment.paidOn || payment.date,
        amountPaid,
        balanceToBePaid,
        dueOn: paymentInfo.dueOn,
        amountDue,
        recordedAt,
        recordedBy,
      }, child, paymentInfo);

      const nextPaymentInfo = {
        ...paymentInfo,
        paidOn: addedRecord.paidOn,
        amountPaid: totalPaid + amountPaid,
        balanceToBePaid,
        paymentHistory: [...paymentHistory, addedRecord],
      };

      return { ...child, paymentInfo: nextPaymentInfo };
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedChildren));
    setChildren(updatedChildren);
    return addedRecord;
  }

  function updateChildCaretakers(childId, updateCaretakers) {
    const updatedChildren = children.map((child) => {
      if (child.childId !== childId) return child;

      return {
        ...child,
        additionalCaretakers: updateCaretakers(child.additionalCaretakers || []),
      };
    });

    setChildren(updatedChildren);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedChildren));
  }

  function addChildCaretaker(childId, caretaker) {
    updateChildCaretakers(childId, (caretakers) => [...caretakers, caretaker]);
  }

  function removeChildCaretaker(childId, caretakerIndex) {
    updateChildCaretakers(childId, (caretakers) => caretakers.filter((_, index) => index !== caretakerIndex));
  }

  function recordAttendance(input) {
    const updatedChildren = recordVisit(children, input);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedChildren));
    } catch {
      throw new Error("Attendance could not be saved. Check that browser storage is available, then try again. Nothing was recorded.");
    }
    setChildren(updatedChildren);
  }

  return {
    children,
    addChild,
    removeChild,
    updateChildPaymentInfo,
    addChildPaymentRecord,
    addChildCaretaker,
    removeChildCaretaker,
    recordAttendance,
  };
}
