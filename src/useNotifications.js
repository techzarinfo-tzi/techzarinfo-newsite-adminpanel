import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthError, listNotifications, markAllNotificationsRead, markNotificationRead } from "./api.js";

// How often the panel checks for new activity while the tab is visible
export const POLL_MS = 15000;
const BELL_SIZE = 8; // latest notifications listed under the bell

// Fired on window whenever notifications change (new ones arrived, some were read), so every
// view of them (the bell, the Notifications page) stays in step without a page refresh.
export const CHANGED_EVENT = "notifications:changed";
const announce = () => window.dispatchEvent(new CustomEvent(CHANGED_EVENT));

// The admin's notifications for the bell, the sidebar badge, toasts and the tab title. Polls
// every POLL_MS while the tab is visible, and right away when it becomes visible again or when
// another view changes them. Notifications that arrive while the panel is open come back in
// `arrivals` (for a toast); those already waiting at sign-in only count towards `unread`.
export function useNotifications() {
  const navigate = useNavigate();
  const [state, setState] = useState({ unread: 0, items: [] });
  const [arrivals, setArrivals] = useState([]);
  const known = useRef(null); // ids seen so far; null until the first load

  const onError = useCallback(
    (err) => {
      if (err instanceof AuthError) navigate("/login", { replace: true });
    },
    [navigate]
  );

  const refresh = useCallback(async () => {
    let data;
    try {
      data = await listNotifications({ limit: BELL_SIZE });
    } catch (err) {
      onError(err);
      return; // a failed check keeps the last state; the next one tries again
    }
    const items = data?.items ?? [];
    if (known.current) {
      const fresh = items.filter((n) => !n.read && !known.current.has(n._id));
      if (fresh.length) setArrivals((list) => [...fresh, ...list].slice(0, 3));
    } else {
      known.current = new Set();
    }
    items.forEach((n) => known.current.add(n._id));
    setState({ unread: data?.unread ?? 0, items });
  }, [onError]);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(CHANGED_EVENT, refresh);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(CHANGED_EVENT, refresh);
    };
  }, [refresh]);

  // "(3) Admin" in the browser tab while there are unread notifications
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\+?\)\s*/, "");
    document.title = state.unread ? `(${state.unread > 99 ? "99+" : state.unread}) ${base}` : base;
  }, [state.unread]);

  // Marks one as read (shown as read at once; the next check confirms it)
  const markRead = useCallback(
    async (notificationId) => {
      setState((s) => {
        const target = s.items.find((n) => n._id === notificationId);
        if (target?.read) return s;
        return {
          unread: Math.max(0, s.unread - 1),
          items: s.items.map((n) => (n._id === notificationId ? { ...n, read: true } : n)),
        };
      });
      setArrivals((list) => list.filter((n) => n._id !== notificationId));
      try {
        await markNotificationRead(notificationId);
      } catch (err) {
        onError(err);
      }
      announce();
    },
    [onError]
  );

  const markAllRead = useCallback(async () => {
    try {
      await markAllNotificationsRead();
    } catch (err) {
      onError(err);
      return;
    }
    setState((s) => ({ unread: 0, items: s.items.map((n) => ({ ...n, read: true })) }));
    setArrivals([]);
    announce();
  }, [onError]);

  const dismissArrival = useCallback((notificationId) => setArrivals((list) => list.filter((n) => n._id !== notificationId)), []);

  return { ...state, arrivals, dismissArrival, markRead, markAllRead, refresh };
}

export { announce as announceNotificationsChanged };

// Marks as read, then opens the notification's page (if it has one)
export function useOpenNotification(markRead, after) {
  const navigate = useNavigate();
  return (n) => {
    if (!n.read) markRead(n._id);
    after?.();
    if (n.link) navigate(n.link);
  };
}
