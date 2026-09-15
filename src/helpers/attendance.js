export const attendanceStorageKey = "smart-children-attendance-v2";


export function sameChild(first, second) {
  return first.firstName === second.firstName &&
    first.lastName === second.lastName && first.dob === second.dob;
}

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

export function formatDOB(value) {
  const [year, month, day] = value.split("-");
  return `${month}/${day}/${year}`;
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
    {
      firstName: child.primaryCaretakerFirstName,
      lastName: child.primaryCaretakerLastName,
      relationship: "Primary caretaker",
    },
    ...child.otherCaretakers,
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

function validName(person) {
  return person && typeof person.firstName === "string" && person.firstName.trim() &&
    typeof person.lastName === "string" && person.lastName.trim();
}

function validTimestamp(value) {
  return typeof value === "string" && value.includes("T") && Number.isFinite(Date.parse(value));
}

export function readAttendance(storage, sampleChildren) {
  const saved = storage.getItem(attendanceStorageKey);
  if (saved === null) return sampleChildren;

  const children = JSON.parse(saved);
  if (!Array.isArray(children)) throw new Error("Invalid attendance data.");


  for (const child of children) {
    if (!validName(child) || !sampleChildren.some((sample) => sameChild(sample, child)) ||
        children.filter((item) => item && sameChild(item, child)).length !== 1 ||
        !Array.isArray(child.attendanceRecords)) {
      throw new Error("Invalid child attendance data.");
    }

    let previousPickup = 0;
    for (const visit of child.attendanceRecords) {
      if (!visit || !validTimestamp(visit.droppedOffAt) || !validName(visit.droppedOffBy) ||
          Date.parse(visit.droppedOffAt) < previousPickup) {
        throw new Error("Invalid check-in data.");
      }
      if (visit.pickedUpAt === null && visit.pickedUpBy === null) {
        previousPickup = Infinity;
      } else {
        if (!validTimestamp(visit.pickedUpAt) || !validName(visit.pickedUpBy) ||
            Date.parse(visit.pickedUpAt) < Date.parse(visit.droppedOffAt)) {
          throw new Error("Invalid checkout data.");
        }
        previousPickup = Date.parse(visit.pickedUpAt);
      }
    }
  }


  return sampleChildren.map((child) => {
    const savedChild = children.find((item) => sameChild(item, child));
    return { ...child, attendanceRecords: savedChild ? savedChild.attendanceRecords : [] };
  });
}

export function recordVisit(children, { firstName, lastName, dob, caretaker, action, date }, now = new Date()) {
  const child = children.find((item) => sameChild(item, { firstName, lastName, dob }));
  if (!child || child.status !== "Active") throw new Error("This child is not currently enrolled.");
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
    if (sameChild(item, child)) return { ...item, attendanceRecords: updatedVisits };
    return item;
  });
}
