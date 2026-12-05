import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { formatPhoneNumber, parseMailingAddress, usStateCodes, validateUserContact } from "../../helpers/userContact";
import styles from "./Users.module.css";

const addressFields = [
  { name: "street", label: "Street address or PO Box", autoComplete: "address-line1" },
  { name: "unit", label: "Apartment, suite, etc. (optional)", autoComplete: "address-line2" },
  { name: "city", label: "City", autoComplete: "address-level2" },
  { name: "state", label: "State", autoComplete: "address-level1" },
  { name: "zip", label: "ZIP code", autoComplete: "postal-code" },
];

export default function EditUserPage({ users, updateUser }) {
  const { username } = useParams();
  const user = users.find((item) => item.username === username);

  if (!user || user.isArchived) {
    return (
      <div className={styles.page}>
        <h1>User not found</h1>
        <Link to="/admin/users">Back to users</Link>
      </div>
    );
  }

  // Reset form if the selected user change
  return <EditUserForm key={user.username} user={user} updateUser={updateUser} />;
}

function EditUserForm({ user, updateUser }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState(user.email ?? "");
  const [phone, setPhone] = useState(() => formatPhoneNumber(user.phone ?? ""));
  const [address, setAddress] = useState(() => parseMailingAddress(user.address ?? ""));
  const [touched, setTouched] = useState({});
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const profilePath = `/admin/users/${encodeURIComponent(user.username)}`;
  const canEditPhone = user.role !== "Administrator";
  const canEditAddress = user.role === "Caretaker";
  const { changes, errors: validationErrors } = validateUserContact({ email, phone, address }, user.role);
  const originalAddress = parseMailingAddress(user.address ?? "");
  const emailChanged = email.trim() !== user.email;
  const phoneChanged = canEditPhone && phone !== formatPhoneNumber(user.phone ?? "");
  const addressChanged = canEditAddress && addressFields.some(({ name }) => address[name] !== originalAddress[name]);
  const errors = Object.fromEntries(Object.entries(validationErrors).filter(([field]) =>
    field === "email" ? emailChanged : field === "phone" ? phoneChanged : addressChanged));
  const emailError = touched.email && errors.email;
  const phoneError = touched.phone && errors.phone;

  function markTouched(field) {
    setTouched((current) => ({ ...current, [field]: true }));
  }

  function updateAddress(event) {
    const { name, value } = event.target;
    setAddress((current) => ({ ...current, [name]: value }));
  }

  async function saveChanges(event) {
    event.preventDefault();
    setTouched({ email: true, phone: true, street: true, unit: true, city: true, state: true, zip: true });
    const firstInvalidField = Object.keys(errors)[0];
    if (firstInvalidField) {
      event.currentTarget.elements.namedItem(firstInvalidField).focus();
      return;
    }

    setIsSaving(true);
    setSaveError("");
    try {
      const fields = {};
      if (emailChanged) fields.email = changes.email;
      if (phoneChanged) fields.phone = changes.phone;
      if (addressChanged) fields.mailingAddress = changes.address;
      if (Object.keys(fields).length) await updateUser(user.username, fields);
      navigate(profilePath, { replace: true, state: { saved: true } });
    } catch (error) {
      setSaveError(error.message || "Unable to save profile changes.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className={`${styles.page} ${styles.profilePage}`}>
      <Link to={profilePath}>Back to profile</Link>
      <h1>Edit {user.username}</h1>

      <form className={`${styles.panel} ${styles.form}`} onSubmit={saveChanges} noValidate>
        <div className={styles.field}>
          <label htmlFor="user-email">Email</label>
          <input
            id="user-email"
            name="email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            required
            maxLength={254}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "email-error" : undefined}
            value={email}
            onBlur={() => markTouched("email")}
          />
          {emailError && <p id="email-error" className={styles.fieldError} role="alert">{emailError}</p>}
        </div>

        {canEditPhone && (
          <div className={styles.field}>
            <label htmlFor="user-phone">Phone</label>
            <input
              id="user-phone"
              name="phone"
              type="tel"
              autoComplete="tel-national"
              placeholder="469-555-0102"
              required
              aria-invalid={Boolean(phoneError)}
              aria-describedby={`phone-hint${phoneError ? " phone-error" : ""}`}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              onBlur={() => {
                setPhone(formatPhoneNumber(phone));
                markTouched("phone");
              }}
            />
            <p id="phone-hint" className={styles.fieldHint}>10 digits. Dashes, spaces, dots, and parentheses are accepted.</p>
            {phoneError && <p id="phone-error" className={styles.fieldError} role="alert">{phoneError}</p>}
          </div>
        )}

        {canEditAddress && (
          <fieldset className={styles.addressFields}>
            <legend>Mailing address</legend>
            {addressFields.map(({ name, label, autoComplete }) => {
              const error = touched[name] && errors[name];
              const fieldProps = {
                id: `user-${name}`,
                name,
                autoComplete,
                required: name !== "unit",
                "aria-invalid": Boolean(error),
                "aria-describedby": error ? `${name}-error` : undefined,
                value: address[name],
                onChange: updateAddress,
                onBlur: () => markTouched(name),
              };

              return (
                <div className={styles.field} key={name}>
                  <label htmlFor={fieldProps.id}>{label}</label>
                  {name === "state" ? (
                    <select {...fieldProps}>
                      <option value="">Select a state</option>
                      {usStateCodes.map((code) => <option key={code} value={code}>{code}</option>)}
                    </select>
                  ) : (
                    <input {...fieldProps} placeholder={name === "zip" ? "75201 or 75201-1234" : undefined} />
                  )}
                  {error && <p id={`${name}-error`} className={styles.fieldError} role="alert">{error}</p>}
                </div>
              );
            })}
          </fieldset>
        )}

          {saveError && <p className={styles.fieldError} role="alert">{saveError}</p>}
        <div className={styles.actions}>
            <button className={styles.saveButton} type="submit" disabled={isSaving}>
              {isSaving ? "Saving..." : "Save changes"}
            </button>
          <Link to={profilePath}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}
