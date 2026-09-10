const phonePattern = /^(?:[1-9]\d{2}|\([1-9]\d{2}\))[ .-]?\d{3}[ .-]?\d{4}$/;
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;

export function formatPhoneNumber(value = "") {
  if (!phonePattern.test(value.trim())) return value;
  return value.replace(/\D/g, "").replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3");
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
    changes.address = address.trim();
    if (!changes.address) {
      errors.address = "Enter a mailing address.";
    } else if (changes.address.length > 250) {
      errors.address = "Mailing address must be 250 characters or fewer.";
    }
  }

  return { changes, errors };
}
