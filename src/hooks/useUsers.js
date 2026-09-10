import { useState } from "react";
import { sampleUsers } from "../data/sampleUsers";
import { generateUserCredentials } from "../helpers/generateCredentials";
import { validateUserContact } from "../helpers/userContact";

export default function useUsers() {
  // Load saved users when the administrator opens the app
  const [users, setUsers] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("smart-children-users-v1"));
      if (Array.isArray(saved)) {
        // Keep saved accounts and archive status, with current sample names.
        return saved.map((savedUser) => {
          const user = sampleUsers.find((item) => item.username === savedUser.username);
          if (user) {
            return {
              ...user,
              email: savedUser.email,
              phone: savedUser.phone,
              address: savedUser.address,
              isArchived: savedUser.isArchived ?? false,
            };
          }
          return savedUser;
        });
      }
      return sampleUsers;
    } catch {
      return sampleUsers;
    }
  });
  const [storageError, setStorageError] = useState("");

  // Replace the edited user, then save the list in the browser
  function updateUser(firstName, lastName, changes) {
    const updatedUsers = users.map((user) => {
      if (user.firstName === firstName && user.lastName === lastName) {
        return { ...user, ...changes };
      }
      return user;
    });

    setUsers(updatedUsers);

    try {
      localStorage.setItem("smart-children-users-v1", JSON.stringify(updatedUsers));
      setStorageError("");
    } catch {
      setStorageError("Browser storage is unavailable. Changes will not survive leaving this session.");
    }
  }

  // Add a new user
  function addUser(request) {
    const { changes, errors } = validateUserContact({
      email: request.email ?? "",
      phone: request.phone ?? "",
      address: request.mailingAddress ?? "",
    }, request.requestedRole);
    if (Object.keys(errors).length) {
      throw new Error(Object.values(errors).join(" "));
    }

    const { username } = generateUserCredentials(
      request.firstName,
      request.lastName,
      users
    );

    const newUser = {
      id: request.requestId,
      username,
      firstName: request.firstName,
      lastName: request.lastName,
      email: changes.email,
      phone: changes.phone ?? "",
      address: changes.address ?? "",
      role: request.requestedRole,
      isArchived: false,
      createdAt: new Date().toISOString(),
    };

    const updatedUsers = [...users, newUser];
    setUsers(updatedUsers);

    try {
      localStorage.setItem("smart-children-users-v1", JSON.stringify(updatedUsers));
      setStorageError("");
    } catch {
      setStorageError("Browser storage is unavailable.");
    }
  }

  // Remove matching user by first and last name
  function removeUser(firstName, lastName) {
    // Check every account that the name-based update would affect.
    const matchingUsers = users.filter(
      (user) => user.firstName === firstName && user.lastName === lastName
    );

    if (matchingUsers.some((user) => user.role === "Administrator")) {
      throw new Error("Administrator accounts cannot be removed.");
    }

    // Check if user is a Primary Caretaker before removing
    if (matchingUsers.some((user) => user.isPrimaryCaretaker)) {
      throw new Error (
        "Cannot remove a primary caretaker. Please remove the child associated with this caretaker first."
      );
    }
    // Soft delete
    updateUser(firstName, lastName, { isArchived: true });
  }

  return { users, updateUser, storageError, addUser, removeUser };
}
