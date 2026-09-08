import { useState } from "react";
import { sampleUsers } from "../data/sampleUsers";

export default function useUsers() {
  // Load saved users when the administrator opens the app
  const [users, setUsers] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("smart-children-users-v1"));
      if (Array.isArray(saved)) {
        // Use current sample names and the saved contact info 
        return sampleUsers.map((user) => {
          const savedUser = saved.find((item) => item.username === user.username);
          if (savedUser) {
            return {
              ...user,
              email: savedUser.email,
              phone: savedUser.phone,
              address: savedUser.address,
            };
          }
          return user;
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

  return { users, updateUser, storageError };
}
