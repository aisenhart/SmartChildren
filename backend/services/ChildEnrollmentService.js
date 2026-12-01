import * as children from '../repositories/DBInterfaceChildren.js';

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeName(value, field) {
  const name = cleanText(value);
  const letters = (name.match(/\p{L}/gu) || []).length;
  if (name.length > 50 || letters < 2 || !/^[\p{L}\p{M}' -]+$/u.test(name)) {
    throw httpError(400, `${field} must contain at least two letters and use only letters, spaces, apostrophes, or hyphens`);
  }
  return name;
}

function normalizeNameFilter(value, field) {
  if (value !== undefined && value !== null && typeof value !== 'string') {
    throw httpError(400, `${field} must be a string`);
  }
  const name = cleanText(value);
  if (name.length > 50 || (name && !/^[\p{L}\p{M}' -]+$/u.test(name))) {
    throw httpError(400, `${field} must contain only letters, spaces, apostrophes, or hyphens`);
  }
  return name;
}

function normalizeDateOfBirth(value) {
  const date = cleanText(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw httpError(400, 'A valid date of birth is required');
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw httpError(400, 'A valid date of birth is required');
  }
  const today = new Date();
  let age = today.getUTCFullYear() - parsed.getUTCFullYear();
  if (today.getUTCMonth() < parsed.getUTCMonth() ||
      (today.getUTCMonth() === parsed.getUTCMonth() && today.getUTCDate() < parsed.getUTCDate())) age -= 1;
  if (age < 2 || age >= 6) throw httpError(400, 'Children must be two through five years old at admission');
  return date;
}

function mapChildRows(rows) {
  if (!rows.length) return null;
  const first = rows[0];
  const caretakers = rows
    .filter((row) => row.CaretakerFirstName && row.Email)
    .map((row) => ({
      firstName: row.CaretakerFirstName,
      lastName: row.CaretakerLastName,
      username: row.CaretakerUsername,
      email: row.Email,
      phone: row.Phone,
      mailingAddress: row.MailingAddress,
      isPrimaryCaretaker: !!row.IsPrimaryCaretaker,
    }));
  const primaryCaretaker = caretakers.find((caretaker) => caretaker.isPrimaryCaretaker) || null;
  return {
    childId: `${first.FirstName}-${first.LastName}`,
    firstName: first.FirstName,
    lastName: first.LastName,
    dateOfBirth: first.DateOfBirth,
    isArchived: !!first.IsArchived,
    primaryCaretaker,
    primaryCaretakerId: primaryCaretaker?.username || '',
    additionalCaretakers: caretakers.filter((caretaker) => !caretaker.isPrimaryCaretaker),
    attendanceRecords: [],
    paymentInfo: { dueOn: '', amountDue: 0, paidOn: '', amountPaid: 0, balanceToBePaid: 0, paymentHistory: [] },
  };
}

export async function searchChild(actorUsername, firstNameInput = '', lastNameInput = '') {
  const firstName = normalizeNameFilter(firstNameInput, 'First name');
  const lastName = normalizeNameFilter(lastNameInput, 'Last name');
  const caretaker = await children.getActiveCaretakerProfile(actorUsername);
  if (!caretaker) {
    throw httpError(403, 'An active caretaker account is required');
  }
  const rows = await children.getAllChildren(caretaker.FirstName, caretaker.LastName, firstName, lastName);
  const byChild = new Map();
  for (const row of rows) {
    const key = `${row.FirstName}\0${row.LastName}`;
    if (!byChild.has(key)) byChild.set(key, []);
    byChild.get(key).push(row);
  }
  return [...byChild.values()].map(mapChildRows);
}

export async function getChild(actorUsername, childFirstNameInput, childLastNameInput) {
  const firstName = normalizeName(childFirstNameInput, 'First name');
  const lastName = normalizeName(childLastNameInput, 'Last name');
  const rows = await children.getChild(firstName, lastName);
  if (!rows.length) throw httpError(404, 'Active child was not found');
  if (!await children.hasPrimaryCaretakerAccess(actorUsername, firstName, lastName)) {
    throw httpError(403, 'Only the primary caretaker can view this child');
  }
  return mapChildRows(rows);
}

export async function searchAvailableChildCaretakers(actorUsername, childFirstNameInput, childLastNameInput, queryInput) {
  const firstName = normalizeName(childFirstNameInput, 'First name');
  const lastName = normalizeName(childLastNameInput, 'Last name');
  const query = cleanText(queryInput);
  if (query.length < 2 || query.length > 100) {
    throw httpError(400, 'Search with at least two characters');
  }
  if (!await children.hasPrimaryCaretakerAccess(actorUsername, firstName, lastName)) {
    const rows = await children.getChild(firstName, lastName);
    throw httpError(rows.length ? 403 : 404, rows.length
      ? 'Only the primary caretaker can manage secondary caretakers'
      : 'Active child was not found');
  }
  const rows = await children.searchAvailableChildCaretakers(actorUsername, firstName, lastName, query);
  return rows.map((row) => ({
    username: row.Username,
    firstName: row.FirstName,
    lastName: row.LastName,
    email: row.Email,
    phone: row.Phone,
  }));
}

export async function addAuthorizedCaretaker(actorUsername, childFirstNameInput, childLastNameInput, caretakerInput) {
  const firstName = normalizeName(childFirstNameInput, 'First name');
  const lastName = normalizeName(childLastNameInput, 'Last name');
  if (!caretakerInput || typeof caretakerInput !== 'object' || Array.isArray(caretakerInput)) {
    throw httpError(400, 'Caretaker profile is required');
  }
  const caretaker = {
    firstName: normalizeName(caretakerInput.firstName, 'Caretaker first name'),
    lastName: normalizeName(caretakerInput.lastName, 'Caretaker last name'),
  };
  return children.addChildCaretakerMapping(actorUsername, firstName, lastName, caretaker);
}

export async function removeAuthorizedCaretaker(actorUsername, childFirstNameInput, childLastNameInput, caretakerFirstNameInput, caretakerLastNameInput) {
  const firstName = normalizeName(childFirstNameInput, 'First name');
  const lastName = normalizeName(childLastNameInput, 'Last name');
  const caretakerFirstName = normalizeName(caretakerFirstNameInput, 'Caretaker first name');
  const caretakerLastName = normalizeName(caretakerLastNameInput, 'Caretaker last name');
  await children.removeChildCaretakerMapping(actorUsername, firstName, lastName, caretakerFirstName, caretakerLastName);
}

export async function createChildEnrollmentRequest(requestData, actorUsername) {
  if (!requestData || typeof requestData !== 'object' || Array.isArray(requestData)) {
    throw httpError(400, 'Child enrollment details are required');
  }
  const firstName = normalizeName(requestData.firstName, 'Child first name');
  const lastName = normalizeName(requestData.lastName, 'Child last name');
  const dateOfBirth = normalizeDateOfBirth(requestData.dateOfBirth);
  const primary = await children.getActiveCaretakerProfile(actorUsername);
  if (!primary) throw httpError(403, 'An active caretaker account is required');

  try {
    const request = await children.addChildEnrollmentRequest({
      firstName,
      lastName,
      dateOfBirth,
      primaryCaretaker: { firstName: primary.FirstName, lastName: primary.LastName },
    });
    return {
      requestId: JSON.stringify([firstName, lastName, request.createdOn]),
    };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw httpError(409, 'A request already exists for this child');
    throw error;
  }
}

export async function requestChildRemoval(actorUsername, childFirstNameInput, childLastNameInput) {
  const firstName = normalizeName(childFirstNameInput, 'First name');
  const lastName = normalizeName(childLastNameInput, 'Last name');
  if (!await children.hasPrimaryCaretakerAccess(actorUsername, firstName, lastName)) {
    const rows = await children.getChild(firstName, lastName);
    throw httpError(rows.length ? 403 : 404, rows.length
      ? 'Only the primary caretaker can request child removal'
      : 'Active child was not found');
  }
  const request = await children.addChildRemovalRequest({ actorUsername, firstName, lastName });
  return { requestId: JSON.stringify([firstName, lastName, request.createdOn]) };
}

export async function getChildRequestsQueue() {
  const rows = await children.getChildRequestsQueue();
  const requests = new Map();
  for (const row of rows) {
    const requestId = JSON.stringify([row.ChildFirstName, row.ChildLastName, row.CreatedOn]);
    if (!requests.has(requestId)) {
      const primaryCaretaker = {
        firstName: row.PrimaryFirstName,
        lastName: row.PrimaryLastName,
        email: row.Email,
        phone: row.Phone,
        mailingAddress: row.MailingAddress,
      };
      requests.set(requestId, {
        requestId,
        firstName: row.ChildFirstName,
        lastName: row.ChildLastName,
        dateOfBirth: row.DateOfBirth,
        requestDate: row.CreatedOn,
        type: row.RequestType,
        status: row.Status,
        primaryCaretaker,
        requestCreatedBy: primaryCaretaker,
        additionalCaretakers: [],
      });
    }
  }
  return [...requests.values()];
}

export async function processChildEnrollment(requestIdInput, statusInput) {
  const requestId = cleanText(String(requestIdInput ?? ''));
  let requestIdentity;
  try {
    requestIdentity = JSON.parse(requestId);
  } catch {
    throw httpError(400, 'A valid child request ID is required');
  }
  if (!Array.isArray(requestIdentity) || requestIdentity.length !== 3 ||
      typeof requestIdentity[0] !== 'string' || typeof requestIdentity[1] !== 'string' ||
      typeof requestIdentity[2] !== 'string' ||
      !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(requestIdentity[2])) {
    throw httpError(400, 'A valid child request ID is required');
  }
  const request = {
    firstName: normalizeName(requestIdentity[0], 'Child first name'),
    lastName: normalizeName(requestIdentity[1], 'Child last name'),
    createdOn: requestIdentity[2],
  };
  const status = cleanText(statusInput);
  if (!['Approved', 'Rejected'].includes(status)) throw httpError(400, 'Request status must be Approved or Rejected');
  const result = await children.processChildEnrollmentRequest(request, status);
  return { requestId, status: result.status };
}
