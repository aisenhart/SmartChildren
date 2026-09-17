import assert from "node:assert/strict";
import test from "node:test";
import { sampleChildren } from "../data/sampleChildren.js";
import { sampleChildRequests } from "../data/sampleChildRequests.js";
import { attendanceStatus, localDate, recordVisit, visitsForDate } from "./attendance.js";

test("attendance uses directory records and keeps payments intact", () => {
  const now = new Date(2026, 8, 17, 9);
  const date = localDate(now);
  const child = sampleChildren[0];
  const input = { childId: child.childId, caretaker: child.primaryCaretaker, action: "in", date };
  // Even children with identical names and birthdays must have separate visits.
  const twin = { ...child, childId: "twin", attendanceRecords: [] };
  const children = [...sampleChildren, twin];
  const checkedIn = recordVisit(children, input, now);
  assert.equal(attendanceStatus(visitsForDate(checkedIn[0].attendanceRecords, date, now), date), "in");
  assert.equal(checkedIn.at(-1), twin);
  assert.equal(checkedIn[0].paymentInfo, child.paymentInfo);
  assert.equal(child.attendanceRecords.length, 1);
  assert.throws(() => recordVisit(checkedIn, input, now), /already checked in/);
  assert.throws(() => recordVisit(children, { ...input, action: "out" }, now), /not checked in/);
  assert.throws(() => recordVisit(children, { ...input, caretaker: { firstName: "Unknown", lastName: "Person" } }, now), /authorized caretaker/);
  assert.throws(() => recordVisit(children, { ...input, date: "2026-09-16" }, now), /today/);
  assert.throws(() => recordVisit(children, { ...input, childId: "missing" }, now), /not currently enrolled/);

  const tomorrow = new Date(2026, 8, 18, 9);
  const tomorrowDate = localDate(tomorrow);
  assert.equal(visitsForDate(checkedIn[0].attendanceRecords, tomorrowDate, tomorrow).length, 1);
  const archived = checkedIn.map((item) => item.childId === child.childId ? { ...item, isArchived: true } : item);
  assert.throws(() => recordVisit(archived, input, now), /not currently enrolled/);
  const checkedOut = recordVisit(archived, {
    ...input, action: "out", date: tomorrowDate, caretaker: child.additionalCaretakers[0],
  }, tomorrow);
  assert.equal(attendanceStatus(visitsForDate(checkedOut[0].attendanceRecords, tomorrowDate, tomorrow), tomorrowDate), "out");
  assert.equal(checkedOut[0].attendanceRecords.at(-1).pickedUpBy.firstName, "Maria");

  const request = sampleChildRequests[0];
  const enrolled = { ...request, childId: `enrolled-${request.requestId}`, isArchived: false, attendanceRecords: [] };
  const recorded = recordVisit([enrolled], {
    childId: enrolled.childId, caretaker: enrolled.primaryCaretaker, action: "in", date,
  }, now);
  assert.equal(recorded[0].attendanceRecords.length, 1);
});
