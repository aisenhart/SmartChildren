import { useState } from "react";
import styles from "./ChangePasswordModal.module.css";

export default function ChangePasswordModal({ isOpen, isRequired = false, onClose, onChangePassword }) {
  const [currentPasswordInput, setCurrentPasswordInput] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [successMessage, setSuccessMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  // Password rule: Min 6 characters, at least 1 uppercase, 1 lowercase, 1 number
  function isValidPassword(password) {
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{6,}$/;
    return passwordRegex.test(password);
  }

  // Single field validator
  function validateField(fieldName, value) {
    let errorMsg = "";

    if (fieldName === "currentPassword") {
      if (!value) errorMsg = "Current password is required.";
    }

    if (fieldName === "newPassword") {
      if (!value) {
        errorMsg = "New password is required.";
      } else if (!isValidPassword(value)) {
        errorMsg = "Password must be at least 6 characters long and contain at least one uppercase letter, one lowercase letter, and one number.";
      }
    }

    if (fieldName === "confirmPassword") {
      if (!value) {
        errorMsg = "Please confirm your new password.";
      } else if (newPassword && value !== newPassword) {
        errorMsg = "New passwords do not match.";
      }
    }

    setErrors((prev) => ({ ...prev, [fieldName]: errorMsg }));
  }

  function handleBlur(fieldName, value) {
    setTouched((prev) => ({ ...prev, [fieldName]: true }));
    validateField(fieldName, value);
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setTouched({
      currentPassword: true,
      newPassword: true,
      confirmPassword: true,
    });

    const newErrors = {};

    if (!currentPasswordInput) {
      newErrors.currentPassword = "Current password is required.";
    }

    if (!newPassword) {
      newErrors.newPassword = "New password is required.";
    } else if (!isValidPassword(newPassword)) {
      newErrors.newPassword = "Password must be at least 6 characters long and contain at least one uppercase letter, one lowercase letter, and one number.";
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = "Please confirm your new password.";
    } else if (newPassword !== confirmPassword) {
      newErrors.confirmPassword = "New passwords do not match.";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    setFormError("");
    try {
      const success = await onChangePassword(currentPasswordInput, newPassword);
      if (!success) {
        setErrors({ currentPassword: "Current password is incorrect." });
        return;
      }

      if (isRequired) return;
      setErrors({});
      setSuccessMessage("Password changed successfully!");
      setTimeout(() => {
        setSuccessMessage("");
        setCurrentPasswordInput("");
        setNewPassword("");
        setConfirmPassword("");
        setTouched({});
        onClose();
      }, 1200);
    } catch (error) {
      if (error.status === 401) {
        setErrors({ currentPassword: error.message || "Current password is incorrect." });
      } else {
        setFormError(error.message || "Unable to change password. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleClose() {
    if (isRequired || isSubmitting) return;
    setErrors({});
    setTouched({});
    setSuccessMessage("");
    setFormError("");
    setCurrentPasswordInput("");
    setNewPassword("");
    setConfirmPassword("");
    onClose();
  }

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modalContent}>
        <h2 className={styles.modalHeader}>Change Password</h2>

        {successMessage && <p className={styles.successMessage}>{successMessage}</p>}
        {formError && <p className={styles.fieldError} role="alert">{formError}</p>}

        <form onSubmit={handleSubmit} noValidate>
          <div className={styles.fieldGroup}>
            <label htmlFor="currentPassword">Current Password</label>
            <input
              id="currentPassword"
              type="password"
              value={currentPasswordInput}
              onChange={(e) => {
                setCurrentPasswordInput(e.target.value);
                if (touched.currentPassword) validateField("currentPassword", e.target.value);
              }}
              onBlur={(e) => handleBlur("currentPassword", e.target.value)}
              disabled={Boolean(successMessage) || isSubmitting}
              className={touched.currentPassword && errors.currentPassword ? styles.inputError : ""}
            />
            {touched.currentPassword && errors.currentPassword && (
              <span className={styles.fieldError}>{errors.currentPassword}</span>
            )}
          </div>

          {/* New Password */}
          <div className={styles.fieldGroup}>
            <label htmlFor="newPassword">New Password</label>
            <input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (touched.newPassword) validateField("newPassword", e.target.value);
                if (touched.confirmPassword && confirmPassword) {
                  validateField("confirmPassword", confirmPassword);
                }
              }}
              onBlur={(e) => handleBlur("newPassword", e.target.value)}
              disabled={Boolean(successMessage) || isSubmitting}
              className={touched.newPassword && errors.newPassword ? styles.inputError : ""}
            />
            {touched.newPassword && errors.newPassword && (
              <span className={styles.fieldError}>{errors.newPassword}</span>
            )}
          </div>

          {/* Confirm Password */}
          <div className={styles.fieldGroup}>
            <label htmlFor="confirmPassword">Confirm New Password</label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (touched.confirmPassword) validateField("confirmPassword", e.target.value);
              }}
              onBlur={(e) => handleBlur("confirmPassword", e.target.value)}
              disabled={Boolean(successMessage) || isSubmitting}
              className={touched.confirmPassword && errors.confirmPassword ? styles.inputError : ""}
            />
            {touched.confirmPassword && errors.confirmPassword && (
              <span className={styles.fieldError}>{errors.confirmPassword}</span>
            )}
          </div>

          <div className={styles.modalActions}>
            {!isRequired && (
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={handleClose}
                disabled={isSubmitting || Boolean(successMessage)}
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className={styles.primaryBtn}
              disabled={Boolean(successMessage) || isSubmitting}
            >
              {isSubmitting ? "Saving..." : isRequired ? "Continue" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}