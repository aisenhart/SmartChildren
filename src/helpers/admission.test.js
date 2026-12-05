import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { validName, validateAdmission } from "./admission.js";

const source = JSON.parse(readFileSync(new URL("../../database/seed-data.json", import.meta.url), "utf8"));
const draft = { firstName: "Avery", lastName: "Lane", dateOfBirth: "2022-10-01" };
const asOf = new Date(2026, 11, 2);
const primary = { firstName: "Riley", lastName: "Lane", email: "riley@example.com", phone: "5645552345", address: "250 Lake St, Seattle WA 98103" };

test("every primary caretaker can submit with their original Sheet mailing address", () => {
  const primaryNames = new Set(source.links.filter((link) => link[4]).map(([, , first, last]) => JSON.stringify([first, last])));
  let checked = 0;
  for (const [firstName, lastName, phone, address] of source.caretakers) {
    if (!primaryNames.has(JSON.stringify([firstName, lastName]))) continue;
    const account = { firstName, lastName, phone, address, email: "parent@example.com" };
    const { request, errors } = validateAdmission(draft, account, asOf);
    assert.deepEqual(errors, {}, firstName + " " + lastName);
    assert.equal(request.primaryCaretaker.mailingAddress, address);
    checked++;
  }
  assert.equal(checked, primaryNames.size);
  assert.ok(checked > 0);
});

test("optional secondary profiles are validated, normalized and submitted without UI keys", () => {
  const contact = { key: 1, firstName: " Jean ", lastName: "O'Neil", phone: primary.phone, email: primary.email, mailingAddress: primary.address };
  const submission = validateAdmission({ ...draft, additionalCaretakers: [contact] }, primary, asOf);
  assert.deepEqual(submission.errors, {});
  assert.deepEqual(submission.request.additionalCaretakers, [{ firstName: "Jean", lastName: "O'Neil", phone: "5645552345", email: "riley@example.com", mailingAddress: "250 Lake St, Seattle WA 98103" }]);
  const duplicate = validateAdmission({ ...draft, additionalCaretakers: [contact, contact] }, primary, asOf);
  assert.ok(duplicate.errors["additionalCaretakers.1.firstName"]);
  assert.deepEqual(validateAdmission(draft, primary, asOf).request.additionalCaretakers, []);
});

test("admission accepts valid dates of birth at any age", () => {
  for (const dateOfBirth of ["2026-12-01", "2020-10-01", "1900-01-01"]) {
    assert.equal(validateAdmission({ ...draft, dateOfBirth }, primary, asOf).errors.dateOfBirth, undefined);
  }
  assert.equal(validateAdmission({ ...draft, dateOfBirth: "2025-02-30" }, primary, asOf).errors.dateOfBirth,
    "Enter a valid date of birth.");
});

test("name validation follows the server's character and length limits", () => {
  for (const name of [" Jean ", "Ji-Won", "O'Neil", "Zoë"]) assert.equal(validName(name), true, name);
  for (const name of ["A", "J.", "M’Kay", "A".repeat(51), "Jo9"]) assert.equal(validName(name), false, name);
});
