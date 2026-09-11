const phonePattern = /^(?:[1-9]\d{2}|\([1-9]\d{2}\))[ .-]?\d{3}[ .-]?\d{4}$/;
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
export const usStateCodes = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC AS GU MP PR VI UM FM MH PW AA AE AP".split(" ");

export function formatPhoneNumber(value = "") {
  if (!phonePattern.test(value.trim())) return value;
  return value.replace(/\D/g, "").replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3");
}

export function parseMailingAddress(value = "") {
  const parts = value.split(",").map((part) => part.trim());
  const stateAndZip = parts.at(-1).match(/^([a-z]{2})\s+(.+)$/i);
  // Keep unrecognized saved addresses visible so they can be corrected.
  if (parts.length < 3 || !stateAndZip) {
    return { street: value.trim(), unit: "", city: "", state: "", zip: "" };
  }
  return {
    street: parts[0],
    unit: parts.slice(1, -2).join(", "),
    city: parts.at(-2),
    state: stateAndZip[1].toUpperCase(),
    zip: stateAndZip[2],
  };
}

export function validateUserContact({ email = "", phone = "", address = "" }, role) {
  const errors = {};
  const changes = { email: email.trim() };
  const [localPart, domain = ""] = changes.email.split("@");

  if (!changes.email) {
    errors.email = "Enter an email address.";
  } else if (changes.email.length > 254) {
    errors.email = "Email must be 254 characters or fewer.";
  } else if (
    !emailPattern.test(changes.email) || localPart.length > 64 ||
    localPart.startsWith(".") || localPart.endsWith(".") || localPart.includes("..") ||
    domain.split(".").some((label) => label.length > 63)
  ) {
    errors.email = "Enter a valid email address, such as name@example.com.";
  }

  if (role !== "Administrator") {
    const trimmedPhone = phone.trim();
    if (!trimmedPhone) {
      errors.phone = "Enter a phone number.";
    } else if (/^\(?0/.test(trimmedPhone)) {
      errors.phone = "Phone number cannot start with 0.";
    } else if (!phonePattern.test(trimmedPhone)) {
      errors.phone = "Enter 10 digits, such as 469-555-0102. Leave out country codes and extensions.";
    } else {
      changes.phone = trimmedPhone.replace(/\D/g, "");
    }
  }

  if (role === "Caretaker") {
    const fields = typeof address === "string" ? parseMailingAddress(address) : address;
    const street = (fields.street ?? "").trim();
    const unit = (fields.unit ?? "").trim();
    const city = (fields.city ?? "").trim();
    const state = (fields.state ?? "").trim().toUpperCase();
    const zip = (fields.zip ?? "").trim();

    // Format checks only; confirming delivery requires an address service.
    if (!/\d/.test(street) || !/\p{L}/u.test(street)) {
      errors.street = "Enter a street number and street name, or a PO Box number.";
    } else if (street.includes(",")) {
      errors.street = "Enter only the street or PO Box here. Use the other fields for the rest of the address.";
    }
    if (!/\p{L}/u.test(city) || !/^[\p{L}\p{M}\d .'-]+$/u.test(city)) {
      errors.city = "Enter a city name.";
    }
    if (!usStateCodes.includes(state)) {
      errors.state = "Select a state.";
    }
    if (!/^\d{5}(?:-\d{4})?$/.test(zip)) {
      errors.zip = "Enter a 5-digit ZIP code or ZIP+4, such as 75201 or 75201-1234.";
    }

    changes.address = [street, unit, city, `${state} ${zip}`].filter(Boolean).join(", ");
    if (changes.address.length > 250) {
      errors.street = "The full mailing address must be 250 characters or fewer.";
    }
  }

  return { changes, errors };
}
