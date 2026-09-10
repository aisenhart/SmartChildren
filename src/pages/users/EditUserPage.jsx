import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { formatPhoneNumber, validateUserContact } from "../../helpers/userContact";
import styles from "./Users.module.css";

export default function EditUserPage({ users, updateUser }) {
  const { firstName, lastName } = useParams();
  const user = users.find((item) => item.firstName === firstName && item.lastName === lastName);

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
  const [address, setAddress] = useState(user.address ?? "");
  const [touched, setTouched] = useState({});
  const profilePath = `/admin/users/${encodeURIComponent(user.firstName)}/${encodeURIComponent(user.lastName)}`;
  const canEditPhone = user.role !== "Administrator";
  const canEditAddress = user.role === "Caretaker";
  const { changes, errors } = validateUserContact({ email, phone, address }, user.role);
  const emailError = touched.email && errors.email;
  const phoneError = touched.phone && errors.phone;
  const addressError = touched.address && errors.address;

  function markTouched(field) {
    setTouched((current) => ({ ...current, [field]: true }));
  }

  function saveChanges(event) {
    event.preventDefault();
    setTouched({ email: true, phone: true, address: true });
    const firstInvalidField = Object.keys(errors)[0];
    if (firstInvalidField) {
      event.currentTarget.elements.namedItem(firstInvalidField).focus();
      return;
    }

    updateUser(user.firstName, user.lastName, changes);
    navigate(profilePath, { replace: true, state: { saved: true } });
  }

  return (
    <div className={`${styles.page} ${styles.profilePage}`}>
      <Link to={profilePath}>Back to profile</Link>
      <h1>Edit {user.username}</h1>
      <p>Only contact information can be changed. All fields shown are required.</p>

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
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "email-error" : undefined}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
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
          <div className={styles.field}>
            <label htmlFor="user-address">Mailing address</label>
            <input
              id="user-address"
              name="address"
              autoComplete="street-address"
              required
              aria-invalid={Boolean(addressError)}
              aria-describedby={addressError ? "address-error" : undefined}
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              onBlur={() => markTouched("address")}
            />
            {addressError && <p id="address-error" className={styles.fieldError} role="alert">{addressError}</p>}
          </div>
        )}

        <div className={styles.actions}>
          <button className={styles.saveButton} type="submit">Save changes</button>
          <Link to={profilePath}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}
