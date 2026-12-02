import { localDate } from "./attendance.js";

export const nameMessage = "Use 2 or more letters and up to 50 characters. Spaces, apostrophes and hyphens are allowed.";

export function validName(value = "") {
  const name = typeof value === "string" ? value.trim() : "";
  return name.length <= 50 && /^[\p{L}\p{M}' -]+$/u.test(name) && (name.match(/\p{L}/gu) || []).length >= 2;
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
    if (!validName(input[field])) errors[field] = nameMessage;
  }
  const birthday = dateValue(input.dateOfBirth);
  const today = localDate(now);
  const age = birthday ? Number(today.slice(0, 4)) - Number(birthday.slice(0, 4)) - (today.slice(5) < birthday.slice(5) ? 1 : 0) : -1;
  if (!birthday) errors.dateOfBirth = "Enter a valid date of birth.";
  else if (age < 2 || age >= 6) errors.dateOfBirth = "Children must be two through five years old at admission.";

  function caretaker(person, prefix) {
    for (const field of ["firstName", "lastName"]) {
      if (!validName(person[field])) errors[`${prefix}.${field}`] = nameMessage;
    }
    const email = (person.email || "").trim();
    const phone = (person.phone || "").trim();
    const mailingAddress = (person.mailingAddress || person.address || "").trim();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors[`${prefix}.email`] = "Enter a valid email address.";
    if (!/^(?:[1-9]\d{2}|\([1-9]\d{2}\))[ .-]?\d{3}[ .-]?\d{4}$/.test(phone)) errors[`${prefix}.phone`] = "Enter a 10-digit phone number.";
    if (!mailingAddress || mailingAddress.length > 255 || !/[\p{L}]/u.test(mailingAddress) || !/\d/.test(mailingAddress) || !/^[\p{L}\p{M}\d .,#'/-]+$/u.test(mailingAddress)) {
      errors[`${prefix}.mailingAddress`] = "Enter a mailing address with a street number and name, up to 255 characters.";
    }
    return {
      ...(person.id ? { id: person.id } : {}),
      ...(person.username ? { username: person.username } : {}),
      firstName: person.firstName?.trim() || "", lastName: person.lastName?.trim() || "",
      email, phone: phone.replace(/\D/g, ""), mailingAddress,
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
