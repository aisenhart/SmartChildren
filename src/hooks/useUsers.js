import { useEffect, useState } from "react";
import { apiRequest } from "../helpers/api";

export default function useUsers() {
  const [users, setUsers] = useState([]);
  const [storageError, setStorageError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  async function refreshUsers() {
    setIsLoading(true);
    try {
      const result = await apiRequest("/api/admin/accounts/search");
      const loadedUsers = (result ?? []).map((user) => ({
        ...user,
        address: user.mailingAddress || "",
      }));
      setUsers(loadedUsers);
      setStorageError("");
      return loadedUsers;
    } catch (error) {
      setStorageError(error.message || "Unable to load users.");
      throw error;
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    refreshUsers().catch(() => {});
  }, []);

  async function updateUser(firstName, lastName, changes) {
    const user = users.find((item) => item.firstName === firstName && item.lastName === lastName);
    if (!user) throw new Error("User account was not found.");

    await apiRequest(`/api/admin/accounts/${encodeURIComponent(user.username)}/profile`, {
      method: "PATCH",
      body: {
        phone: changes.phone ?? user.phone,
        mailingAddress: changes.address ?? user.mailingAddress ?? user.address ?? "",
      },
    });
    setUsers((current) => current.map((item) => item.username === user.username
      ? {
        ...item,
        phone: changes.phone ?? item.phone,
        address: changes.address ?? item.address,
        mailingAddress: changes.address ?? item.mailingAddress,
      }
      : item));
  }

  async function removeUser(firstName, lastName) {
    const user = users.find((item) => item.firstName === firstName && item.lastName === lastName);
    if (!user) throw new Error("User account was not found.");
    if (user.role === "Administrator") throw new Error("Administrator accounts cannot be removed.");

    await apiRequest(`/api/admin/accounts/${encodeURIComponent(user.username)}/archive`, { method: "PATCH" });
    setUsers((current) => current.map((item) => item.username === user.username
      ? { ...item, isArchived: true }
      : item));
  }

  return { users, updateUser, storageError, isLoading, refreshUsers, removeUser };
}
