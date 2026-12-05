import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "../helpers/api";

export default function useRequestQueue(path, routeKey) {
  const [state, setState] = useState(null);
  const activeRoute = useRef(null);
  const version = useRef(0);
  const refresh = useCallback(async () => {
    if (activeRoute.current?.path !== path || activeRoute.current.routeKey !== routeKey) return;
    const current = ++version.current;
    setState({ path, routeKey, loading: true });
    try {
      const requests = await apiRequest(path);
      if (version.current === current) setState({ path, routeKey, requests });
    } catch (error) {
      if (version.current === current) setState({ path, routeKey, error: error.message || "Unable to load requests." });
    }
  }, [path, routeKey]);

  useEffect(() => {
    if (!routeKey) return;
    activeRoute.current = { path, routeKey };
    refresh();
    return () => {
      activeRoute.current = null;
      version.current++;
    };
  }, [path, routeKey, refresh]);

  const current = state?.path === path && state.routeKey === routeKey ? state : null;
  return { requests: current?.requests || [], isLoading: !current || !!current.loading, error: current?.error, onRetry: refresh };
}
