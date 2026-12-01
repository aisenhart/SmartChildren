import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../helpers/api";

export default function useCaretakerChildren() {
  const [children, setChildren] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshChildren = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await apiRequest("/api/caretaker/children");
      setChildren(result ?? []);
      setError("");
      return result ?? [];
    } catch (requestError) {
      setError(requestError.message || "Unable to load children.");
      throw requestError;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshChildren().catch(() => {});
  }, [refreshChildren]);

  const searchChild = useCallback(async (firstName = "", lastName = "") => {
    const params = new URLSearchParams();
    if (firstName) params.set("firstName", firstName);
    if (lastName) params.set("lastName", lastName);
    return apiRequest(`/api/caretaker/children${params.size ? `?${params}` : ""}`);
  }, []);

  const getChild = useCallback(async (firstName, lastName) => {
    return apiRequest(`/api/caretaker/children/${encodeURIComponent(firstName)}/${encodeURIComponent(lastName)}`);
  }, []);

  const createChildEnrollmentRequest = useCallback(async (requestData) => {
    return apiRequest("/api/caretaker/children/enrollment-requests", {
      method: "POST",
      body: requestData,
    });
  }, []);

  const requestChildRemoval = useCallback(async (firstName, lastName, reason = "") => {
    return apiRequest(
      `/api/caretaker/children/${encodeURIComponent(firstName)}/${encodeURIComponent(lastName)}/removal-requests`,
      { method: "POST", body: { reason } },
    );
  }, []);

  return {
    children,
    isLoading,
    error,
    refreshChildren,
    searchChild,
    getChild,
    createChildEnrollmentRequest,
    requestChildRemoval,
  };
}
