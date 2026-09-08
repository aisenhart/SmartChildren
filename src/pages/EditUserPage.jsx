import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import styles from "./Users.module.css";

export default function EditUserPage({ users, updateUser }) {
  const { firstName, lastName } = useParams();
  const user = users.find((item) => item.firstName === firstName && item.lastName === lastName);

  if (!user) {
    return (
      <div className={styles.page}>
        <h1>User not found</h1>
        <Link to="/admin/users">Back to users</Link>
      </div>
    );
  }

  // Reset form if the selected user change
  return <EditUserForm key={`${firstName} ${lastName}`} user={user} users={users} updateUser={updateUser} />;
}

function EditUserForm({ user, users, updateUser }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone);
  const [address, setAddress] = useState(user.address);
  const [error, setError] = useState("");
  const profilePath = `/admin/users/${encodeURIComponent(user.firstName)}/${encodeURIComponent(user.lastName)}`;
  const canEditPhone = user.role !== "Administrator";
  const canEditAddress = user.role === "Caretaker";

  function saveChanges(event) {
    event.preventDefault();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter an email address");
      return;
    }


    // 10 digits, with the first digit between 1 and 9
    if (canEditPhone && !/^[1-9]\d{9}$/.test(cleanPhone)) {
      setError("Phone must contain exactly 10 digits");
      return;
    }

    if (canEditAddress && !address.trim()) {
      setError("Enter a mailing address.");
      return;
    }

    // Update only the contact fields permitted for this role
    const changes = { email: cleanEmail };
    if (canEditPhone) {
      changes.phone = cleanPhone;
    }
    if (canEditAddress) {
      changes.address = address.trim();
    }

    updateUser(user.firstName, user.lastName, changes);
    navigate(profilePath, { replace: true, state: { saved: true } });
  }

  return (
    <div className={styles.page}>
      <Link to={profilePath}>Back to profile</Link>
      <h1>Edit {user.username}</h1>
      <p>Only contact information can be changed.</p>

      <form className={`${styles.panel} ${styles.form}`} onSubmit={saveChanges} noValidate>
        {error && <p className={styles.error} role="alert">{error}</p>}

        <label>
          Email
          <input
            type="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        {canEditPhone && (
          <label>
            Phone (10 digits)
            <input
              type="tel"
              required
              maxLength={10}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
        )}

        {canEditAddress && (
          <label>
            Mailing address
            <input
              required
              maxLength={250}
              value={address}
              onChange={(event) => setAddress(event.target.value)}
            />
          </label>
        )}

        <div className={styles.actions}>
          <button className={styles.saveButton} type="submit">Save changes</button>
          <Link to={profilePath}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}
