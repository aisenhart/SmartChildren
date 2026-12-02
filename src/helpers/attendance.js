export function localDate(value = new Date()) {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDate(value) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    month: "short", day: "numeric", year: "numeric",
  });
}

export function formatTime(value, day) {
  if (!value) return "—";
  const time = new Date(value).toLocaleTimeString(undefined, {
    hour: "numeric", minute: "2-digit",
  });
  if (day && localDate(value) !== day) {
    return `${formatDate(localDate(value))}, ${time}`;
  }
  return time;
}

export function authorizedCaretakers(child) {
  return [
    ...(child.primaryCaretaker ? [{
      ...child.primaryCaretaker,
      relationship: "Primary caretaker",
    }] : []),
    ...child.additionalCaretakers,
  ];
}

export function visitsForDate(visits, date, now = new Date()) {

  return visits.filter((visit) => {
    const arrivalDate = localDate(visit.droppedOffAt);
    const pickupDate = localDate(visit.pickedUpAt || now);
    return arrivalDate <= date && date <= pickupDate;
  });
}

export function attendanceStatus(visits, date) {
  if (visits.length === 0) return "not-in";
  const stillHere = visits.some((visit) => !visit.pickedUpAt || localDate(visit.pickedUpAt) > date);
  return stillHere ? "in" : "out";
}

export function attendanceCounts(children, date = localDate(), now = new Date()) {
  const counts = { in: 0, out: 0, "not-in": 0 };
  for (const child of children) {
    const visits = visitsForDate(child.attendanceRecords, date, now);
    if (child.isArchived && visits.length === 0) continue;
    counts[attendanceStatus(visits, date)] += 1;
  }
  return counts;
}

export function pastAttendance(children, date = "", now = new Date()) {
  const today = localDate(now);
  if (date && date >= today) return [];

  return children.flatMap((child) => {
    const visits = date
      ? visitsForDate(child.attendanceRecords, date, now)
      : child.attendanceRecords;

    return visits
      .filter((visit) => localDate(visit.droppedOffAt) < today)
      .map((visit) => ({ child, visit }));
  }).sort((a, b) => Date.parse(b.visit.droppedOffAt) - Date.parse(a.visit.droppedOffAt));
}

export function recordVisit(children, { childId, caretaker, action, date }, now = new Date()) {
  const child = children.find((item) => item.childId === childId);
  if (!child || (child.isArchived && action !== "out")) throw new Error("This child is not currently enrolled.");
  if (date !== localDate(now)) throw new Error("Attendance can only be recorded for today. Close this window and try again.");

  const authorized = authorizedCaretakers(child).some((person) =>
    caretaker && person.firstName === caretaker.firstName && person.lastName === caretaker.lastName
  );
  if (!authorized) throw new Error("Select an authorized caretaker for this child.");

  const visits = child.attendanceRecords;
  const openVisit = visits.find((visit) => !visit.pickedUpAt);
  const person = { firstName: caretaker.firstName, lastName: caretaker.lastName };
  const timestamp = now.toISOString();
  let updatedVisits;

  if (action === "in") {
    if (openVisit) throw new Error("This child is already checked in.");
    if (visits.some((visit) => Date.parse(visit.pickedUpAt) > now.getTime())) {
      throw new Error("Check-in cannot be earlier than the previous checkout. Check your device clock.");
    }
    updatedVisits = [...visits, {
      droppedOffAt: timestamp,
      droppedOffBy: person,
      pickedUpAt: null,
      pickedUpBy: null,
    }];
  } else if (action === "out") {
    if (!openVisit) throw new Error("This child is not checked in.");
    if (now.getTime() < Date.parse(openVisit.droppedOffAt)) {
      throw new Error("Checkout cannot be earlier than check-in. Check your device clock.");
    }
    updatedVisits = visits.map((visit) => {
      if (visit === openVisit) return { ...visit, pickedUpAt: timestamp, pickedUpBy: person };
      return visit;
    });
  } else {
    throw new Error("Choose check-in or checkout.");
  }

  return children.map((item) => {
    if (item.childId === childId) return { ...item, attendanceRecords: updatedVisits };
    return item;
  });
}
