import { validName } from "./admission.js";
import { validateUserContact } from "./userContact.js";

export function createAccountRequest(input) {
  const firstName = (input.firstName || "").trim();
  const lastName = (input.lastName || "").trim();
  if (!validName(firstName) || !validName(lastName)) {
    throw new Error("Enter first and last names with at least two alphabetic characters each.");
  }
  if (!["Caretaker", "Staff"].includes(input.requestedRole)) {
    throw new Error("Select Caretaker or Staff.");
  }

  const { changes, errors } = validateUserContact({
    email: input.email,
    phone: input.phone,
    address: input.mailingAddress,
  }, input.requestedRole);
  if (Object.keys(errors).length) {
    throw new Error(Object.values(errors).join(" "));
  }

  return {
    requestId: crypto.randomUUID(),
    firstName,
    lastName,
    email: changes.email,
    phone: changes.phone,
    mailingAddress: changes.address || "",
    requestedRole: input.requestedRole,
    requestDate: new Date().toLocaleDateString("en-US", {
      month: "2-digit", day: "2-digit", year: "numeric",
    }).replaceAll("/", "-"),
    type: "New",
    status: "Pending",
  };
}
