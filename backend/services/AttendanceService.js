import { getStaffChildren } from '../repositories/DBInterfaceChildren.js';
import { getChildAttendance, listVisits, readFacilityDate, saveVisit } from '../repositories/DBInterfaceAttendance.js';
import { mapChildRows } from './ChildEnrollmentService.js';
import { normalizeName } from './childName.js';

function invalid(message) {
  return Object.assign(new Error(message), { status: 400 });
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function staffDirectory() {
  const today = await readFacilityDate();
  const [rows, currentVisits] = await Promise.all([getStaffChildren(), listVisits({ date: today })]);
  const byChild = new Map();
  for (const row of rows) {
    const key = JSON.stringify([row.FirstName, row.LastName]);
    if (!byChild.has(key)) byChild.set(key, []);
    byChild.get(key).push(row);
  }
  const children = new Map();
  for (const [key, records] of byChild) {
    children.set(key, { ...mapChildRows(records), childId: key });
  }
  for (const { child, visit } of currentVisits) {
    children.get(child.childId)?.attendanceRecords.push(visit);
  }
  return { today, children: [...children.values()] };
}

export async function pastVisits({ date = '', name = '' }) {
  if (typeof name !== 'string' || name.length > 101) throw invalid('Enter a valid child name.');
  if (date !== '' && !validDate(date)) throw invalid('Choose a valid attendance date.');
  const query = name.trim();
  if (!date && !query) throw invalid('Choose a date or enter a child name.');
  if (date && date >= await readFacilityDate()) throw invalid('Choose an attendance date before today.');
  return listVisits({ date, name: query, past: true });
}

export function staffChildAttendance(firstName, lastName) {
  return getChildAttendance(normalizeName(firstName, 'Child first name'), normalizeName(lastName, 'Child last name'));
}

export function recordAttendance(first, last, body = {}) {
  const firstName = normalizeName(first, 'Child first name');
  const lastName = normalizeName(last, 'Child last name');
  const action = body?.action;
  if (!['in', 'out'].includes(action)) throw invalid('Choose check-in or checkout.');
  if (!validDate(body.date)) throw invalid('Choose a valid attendance date.');
  const expectedDropoff = body.expectedDropoff;
  if (!(expectedDropoff === null && action === 'in') &&
      (typeof expectedDropoff !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(expectedDropoff))) {
    throw invalid('Refresh the roster to select the current visit.');
  }
  const caretaker = {
    firstName: normalizeName(body.caretaker?.firstName, 'Caretaker first name'),
    lastName: normalizeName(body.caretaker?.lastName, 'Caretaker last name'),
  };
  return saveVisit({ firstName, lastName, caretaker, action, date: body.date, expectedDropoff });
}
