import { validateUserContact } from "./userContact.js";
import { localDate } from "./attendance.js";

export function validName(value = "") {
  return /^[\p{L}\p{M} .’'-]+$/u.test(value.trim()) && (value.match(/\p{L}/gu) || []).length >= 2;
}

const normalizeText = (value) => String(value ?? "").trim().toLowerCase();

function dateValue(value = "") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && localDate(date) === value ? value : "";
}

export function validateAdmission(input, account, now = new Date()) {
  const errors = {};
  for (const field of ["firstName", "lastName"]) {
    if (!validName(input[field])) errors[field] = "Enter a name with at least two letters.";
  }
  const birthday = dateValue(input.dateOfBirth);
  const today = localDate(now);
  const age = birthday ? Number(today.slice(0, 4)) - Number(birthday.slice(0, 4)) - (today.slice(5) < birthday.slice(5) ? 1 : 0) : -1;
  if (!birthday) errors.dateOfBirth = "Enter a valid date of birth.";
  else if (age < 2 || age >= 6) errors.dateOfBirth = "Children must be two through five years old at admission.";

  function caretaker(person, prefix) {
    for (const field of ["firstName", "lastName"]) {
      if (!validName(person[field])) errors[`${prefix}.${field}`] = "Enter a name with at least two letters.";
    }
    const contact = validateUserContact({ email: person.email, phone: person.phone, address: person.mailingAddress ?? person.address }, "Caretaker");
    for (const [field, error] of Object.entries(contact.errors)) {
      errors[`${prefix}.${["email", "phone"].includes(field) ? field : "mailingAddress"}`] = error;
    }
    return {
      ...(person.id ? { id: person.id } : {}),
      ...(person.username ? { username: person.username } : {}),
      firstName: person.firstName?.trim() || "", lastName: person.lastName?.trim() || "",
      email: contact.changes.email, phone: contact.changes.phone || "", mailingAddress: contact.changes.address || "",
    };
  }

  const primaryCaretaker = caretaker(account || {}, "primaryCaretaker");
  const seen = [primaryCaretaker];
  const additionalCaretakers = (input.additionalCaretakers || []).map((person, index) => {
    const prefix = `additionalCaretakers.${index}`;
    const cleaned = caretaker(person, prefix);
    if (seen.some((other) => normalizeText(other.email) === normalizeText(cleaned.email) ||
      (normalizeText(other.firstName) === normalizeText(cleaned.firstName) && normalizeText(other.lastName) === normalizeText(cleaned.lastName)))) {
      errors[`${prefix}.firstName`] = "This caretaker is already listed. Each caretaker must be different.";
    }
    seen.push(cleaned);
    return cleaned;
  });
  return { errors, request: {
    firstName: input.firstName?.trim() || "", lastName: input.lastName?.trim() || "", dateOfBirth: birthday,
    primaryCaretaker, additionalCaretakers, requestCreatedBy: primaryCaretaker,
    requestDate: today, type: "New", status: "Pending",
  } };
}
