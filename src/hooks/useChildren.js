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
  const amountDue = Number(entry.amountDue ?? paymentInfo.amountDue ?? 0);
  const amountPaid = Number(entry.amountPaid ?? 0);
  const paidOn = entry.paidOn || entry.date || null;

  return {
    paymentId: entry.paymentId || createPaymentId(),
    childId: child.childId || child.requestId || "",
    childFirstName: entry.childFirstName || child.firstName || "",
    childLastName: entry.childLastName || child.lastName || "",
    primaryCaretakerFirstName: entry.primaryCaretakerFirstName || caretaker.firstName || "",
    primaryCaretakerLastName: entry.primaryCaretakerLastName || caretaker.lastName || "",
    dueOn: entry.dueOn || paymentInfo.dueOn || "",
    amountDue,
    paidOn,
    amountPaid,
    balanceToBePaid: Math.max(amountDue - amountPaid, 0),
    paidBy: entry.paidBy || "",
    paymentMethod: entry.paymentMethod || "Credit card",
    cardLast4: entry.cardLast4 || "",
    paymentEvents: Array.isArray(entry.paymentEvents)
      ? entry.paymentEvents
      : paidOn && amountPaid > 0
        ? [{ paidOn, amountPaid, paidBy: entry.paidBy || "", paymentMethod: entry.paymentMethod || "Credit card", cardLast4: entry.cardLast4 || "" }]
        : [],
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

  // Make existing demo balances selectable in the caretaker payment form.
  if (!normalizedPaymentInfo.paymentHistory.length && normalizedPaymentInfo.amountDue > 0) {
    normalizedPaymentInfo.paymentHistory = [normalizePaymentRecord({
      paymentId: `initial-${child.childId || child.requestId}`, dueOn: normalizedPaymentInfo.dueOn,
      amountDue: normalizedPaymentInfo.amountDue, amountPaid: normalizedPaymentInfo.amountPaid,
      paidOn: normalizedPaymentInfo.amountPaid > 0 ? normalizedPaymentInfo.paidOn : null,
    }, child, normalizedPaymentInfo)];
  }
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

      return (request.childId ? child.childId === request.childId : matchesRequest || matchesName)
        ? { ...child, isArchived: true, archivedAt: new Date().toISOString() }
        : child;
    });

    setChildren(updatedChildren);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedChildren));
  }

  function updatePaymentChildren(updatedChildren) {
    setChildren(updatedChildren);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedChildren));
  }

  function addChildPaymentDue(childId, dueOn, amountDue) {
    let addedRecord;
    const recordedAt = new Date().toISOString();
    const recordedBy = sessionStorage.getItem("smart-children-role") || "Staff";
    const updatedChildren = children.map((child) => {
      if (child.childId !== childId) return child;

      const paymentInfo = child.paymentInfo || {};
      addedRecord = normalizePaymentRecord({
        paymentId: createPaymentId(),
        dueOn,
        amountDue: Number(amountDue),
        paidOn: null,
        amountPaid: 0,
        paidBy: "",
        recordedBy,
        recordedAt,
      }, child, paymentInfo);

      return {
        ...child,
        paymentInfo: {
          ...paymentInfo,
          paymentHistory: [...(paymentInfo.paymentHistory || []), addedRecord],
        },
      };
    });

    updatePaymentChildren(updatedChildren);
    return addedRecord;
  }

  function updateChildPaymentRecord(childId, paymentId, changes) {
    let updatedRecord;
    const updatedChildren = children.map((child) => {
      if (child.childId !== childId) return child;

      const paymentHistory = (child.paymentInfo?.paymentHistory || []).map((record) => {
        if (record.paymentId !== paymentId) return record;
        if (record.paidOn) return record;

        updatedRecord = normalizePaymentRecord({
          ...record,
          dueOn: changes.dueOn,
          amountDue: Number(changes.amountDue),
          paidOn: null,
          amountPaid: 0,
          balanceToBePaid: Number(changes.amountDue),
        }, child, child.paymentInfo || {});
        return updatedRecord;
      });

      return { ...child, paymentInfo: { ...child.paymentInfo, paymentHistory } };
    });

    updatePaymentChildren(updatedChildren);
    return updatedRecord;
  }

  function payChildPaymentRecord(childId, paymentId, payment) {
    let paidRecord;
    const paidOn = new Date().toISOString();
    const updatedChildren = children.map((child) => {
      if (child.childId !== childId) return child;

      const paymentHistory = (child.paymentInfo?.paymentHistory || []).map((record) => {
        const currentBalance = Math.max(Number(record.balanceToBePaid), 0);
        if (record.paymentId !== paymentId || currentBalance <= 0) return record;
        const paymentAmount = Number(payment.amountPaid);
        const amountPaid = Math.min(Number(record.amountPaid) + paymentAmount, Number(record.amountDue));
        const balanceToBePaid = Math.max(Number(record.amountDue) - amountPaid, 0);
        const paymentEvent = {
          paidOn,
          amountPaid: paymentAmount,
          paidBy: payment.paidBy,
          paymentMethod: "Credit card",
          cardLast4: payment.cardLast4,
        };
        paidRecord = normalizePaymentRecord({
          ...record,
          paidOn: balanceToBePaid === 0 ? paidOn : null,
          amountPaid,
          balanceToBePaid,
          paidBy: payment.paidBy,
          paymentMethod: "Credit card",
          cardLast4: payment.cardLast4,
          paymentEvents: [...(record.paymentEvents || []), paymentEvent],
        }, child, child.paymentInfo || {});
        return paidRecord;
      });

      return { ...child, paymentInfo: { ...child.paymentInfo, paymentHistory } };
    });

    updatePaymentChildren(updatedChildren);
    return paidRecord;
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
    addChildPaymentDue,
    updateChildPaymentRecord,
    payChildPaymentRecord,
    addChildCaretaker,
    removeChildCaretaker,
    recordAttendance,
  };
}
