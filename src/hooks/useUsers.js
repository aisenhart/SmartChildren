import { useEffect, useState } from "react";
import { apiRequest } from "../helpers/api";

export default function useUsers() {
  const [users, setUsers] = useState([]);
  const [storageError, setStorageError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  async function refreshUsers() {
    setIsLoading(true);
    try {
      const result = await apiRequest("/api/admin/accounts");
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

  async function updateUser(username, changes) {
    await apiRequest(`/api/admin/accounts/${encodeURIComponent(username)}/profile`, {
      method: "PATCH", body: changes,
    });
    setUsers((current) => current.map((item) => item.username === username
      ? { ...item, ...changes, address: changes.mailingAddress ?? item.address }
      : item));
  }

  async function requestRemoval(username) {
    await apiRequest(`/api/admin/accounts/${encodeURIComponent(username)}/removal-requests`, { method: "POST" });
  }

  return { users, updateUser, storageError, isLoading, refreshUsers, requestRemoval };
}
