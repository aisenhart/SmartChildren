import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../helpers/api";

export default function useCaretakerChildren(listRoute) {
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const refreshChildren = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    setResult(null);
    if (!listRoute) return;
    let active = true;
    apiRequest("/api/caretaker/children")
      .then((children) => {
        if (active) setResult({ listRoute, revision, children });
      })
      .catch((error) => {
        if (active) setResult({ listRoute, revision, error: error.message || "Unable to load children." });
      });
    window.addEventListener("focus", refreshChildren);
    return () => {
      active = false;
      window.removeEventListener("focus", refreshChildren);
    };
  }, [listRoute, revision, refreshChildren]);

  const current = result && result.listRoute === listRoute && result.revision === revision ? result : null;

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

  const addAuthorizedCaretaker = useCallback(async (firstName, lastName, caretaker) => {
    await apiRequest(
      `/api/caretaker/children/${encodeURIComponent(firstName)}/${encodeURIComponent(lastName)}/caretakers`,
      { method: "POST", body: { caretaker } },
    );
    return apiRequest(`/api/caretaker/children/${encodeURIComponent(firstName)}/${encodeURIComponent(lastName)}`);
  }, []);

  const removeAuthorizedCaretaker = useCallback(async (firstName, lastName, caretaker) => {
    await apiRequest(
      `/api/caretaker/children/${encodeURIComponent(firstName)}/${encodeURIComponent(lastName)}/caretakers/${encodeURIComponent(caretaker.firstName)}/${encodeURIComponent(caretaker.lastName)}`,
      { method: "DELETE" },
    );
    return apiRequest(`/api/caretaker/children/${encodeURIComponent(firstName)}/${encodeURIComponent(lastName)}`);
  }, []);

  return {
    children: current?.children ?? [],
    isLoading: !current,
    error: current?.error,
    refreshChildren,
    searchChild,
    getChild,
    createChildEnrollmentRequest,
    requestChildRemoval,
    addAuthorizedCaretaker,
    removeAuthorizedCaretaker,
  };
}
