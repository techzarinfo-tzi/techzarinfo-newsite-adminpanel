import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthError, getApplicationNotifications, markApplicationsRead } from "./api.js";

// How often the panel asks the backend about new job applications
export const POLL_MS = 15000;

// Fired on window: "job-applications:new" when new applications arrive (the Applications page
// reloads its list), "job-applications:seen" when an admin opens one (the bell refreshes).
export const NEW_EVENT = "job-applications:new";
export const SEEN_EVENT = "job-applications:seen";

// Unread job applications (ones no admin has opened yet) for the Job Applications sidebar badge
// and that page's live reload. (The bell, toasts and tab title use useNotifications.js.) Polls every POLL_MS while the tab is visible, and right away when it becomes visible
// again. Applications that arrive while the panel is open are returned in `arrivals`, for a toast;
// the ones already waiting at sign-in only show in the count, not as a burst of toasts.
export function useApplicationNotifications() {
  const navigate = useNavigate();
  const [state, setState] = useState({ unread: 0, latest: [] });
  const [arrivals, setArrivals] = useState([]);
  const known = useRef(null); // ids seen so far; null until the first load

  const refresh = useCallback(async () => {
    let data;
    try {
      data = await getApplicationNotifications();
    } catch (err) {
      if (err instanceof AuthError) navigate("/login", { replace: true });
      return; // a failed poll keeps the last state; the next one tries again
    }
    const latest = data?.latest ?? [];
    if (known.current) {
      const fresh = latest.filter((a) => !known.current.has(a._id));
      if (fresh.length) {
        setArrivals((list) => [...fresh, ...list].slice(0, 3));
        window.dispatchEvent(new CustomEvent(NEW_EVENT));
      }
    } else {
      known.current = new Set();
    }
    latest.forEach((a) => known.current.add(a._id));
    setState({ unread: data?.unread ?? 0, latest });
  }, [navigate]);

  useEffect(() => {
    // The first check runs after mount, outside the effect body
    const first = setTimeout(refresh, 0);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(SEEN_EVENT, refresh);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(SEEN_EVENT, refresh);
    };
  }, [refresh]);

  // (The browser tab's unread count now comes from useNotifications, which covers all activity.)

  const markAllRead = useCallback(async () => {
    try {
      await markApplicationsRead();
    } catch (err) {
      if (err instanceof AuthError) navigate("/login", { replace: true });
      return;
    }
    setState({ unread: 0, latest: [] });
    window.dispatchEvent(new CustomEvent(NEW_EVENT));
  }, [navigate]);

  const dismissArrival = useCallback((appId) => setArrivals((list) => list.filter((a) => a._id !== appId)), []);

  return { ...state, arrivals, dismissArrival, markAllRead, refresh };
}
