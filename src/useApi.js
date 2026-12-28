import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthError } from "./api.js";

// Loads data with `fetcher` (re-run when `key` changes or reload() is called). A signed-out
// session goes back to the login page.
export function useApi(fetcher, key = "") {
  const navigate = useNavigate();
  const [state, setState] = useState({ key: null, data: null, error: "" });
  const [version, setVersion] = useState(0);
  const loadKey = `${key}|${version}`;

  useEffect(() => {
    let cancelled = false;
    fetcher()
      .then((data) => !cancelled && setState({ key: loadKey, data, error: "" }))
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AuthError) navigate("/login", { replace: true });
        else setState((prev) => ({ ...prev, key: loadKey, error: err.message }));
      });
    return () => {
      cancelled = true;
    };
    // fetcher is recreated every render; `loadKey` decides when to reload
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadKey, navigate]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((update) => setState((prev) => ({ ...prev, data: update(prev.data) })), []);

  return { data: state.data, error: state.error, loading: state.key !== loadKey, reload, setData };
}

// Wraps an action (save, delete…) with busy/error state; AuthError goes to the login page
export function useAction() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = useCallback(
    async (action) => {
      setBusy(true);
      setError("");
      try {
        return await action();
      } catch (err) {
        if (err instanceof AuthError) navigate("/login", { replace: true });
        else setError(err.message);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [navigate]
  );

  return { busy, error, setError, run };
}
