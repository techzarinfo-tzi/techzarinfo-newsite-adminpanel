import { useCallback, useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { listNotifications } from "../api.js";
import { btnGhost, btnPrimary, card } from "../ui.js";
import { useAction } from "../useApi.js";
import { CHANGED_EVENT, POLL_MS, useOpenNotification } from "../useNotifications.js";
import { ErrorBox, PageHeader } from "../components/Common.jsx";
import { NotificationRow } from "../components/Notifications.jsx";

const PAGE_SIZE = 20;

// Every notification, newest first: All or Unread, loaded 20 at a time. Stays live: new activity
// appears at the top without a refresh (the panel's notifications check, plus a check of its own
// while this page is open), and reading one anywhere updates it here.
export default function Notifications() {
  // The panel-wide notifications state (Layout's useNotifications), shared with the bell
  const { markRead, markAllRead, unread } = useOutletContext().notifications;
  const [filter, setFilter] = useState("all"); // all | unread
  const [state, setState] = useState({ items: [], hasMore: false, loaded: false });
  const [error, setError] = useState("");
  const more = useAction();

  // Reloads the first page (as many items as are already shown, so "Load more" isn't lost)
  const reload = useCallback(
    async (count = PAGE_SIZE) => {
      try {
        const data = await listNotifications({ limit: Math.min(50, Math.max(PAGE_SIZE, count)), unreadOnly: filter === "unread" });
        setState({ items: data.items, hasMore: data.hasMore, loaded: true });
        setError("");
      } catch (err) {
        setError(err.message);
      }
    },
    [filter]
  );

  useEffect(() => {
    const first = setTimeout(() => reload(), 0);
    return () => clearTimeout(first);
  }, [reload]);

  // Live: on any change and on the regular check while visible
  const shown = useRef(PAGE_SIZE);
  useEffect(() => {
    shown.current = state.items.length;
  }, [state.items.length]);
  useEffect(() => {
    const onChange = () => reload(shown.current);
    const timer = setInterval(() => document.visibilityState === "visible" && onChange(), POLL_MS);
    window.addEventListener(CHANGED_EVENT, onChange);
    return () => {
      clearInterval(timer);
      window.removeEventListener(CHANGED_EVENT, onChange);
    };
  }, [reload]);

  const loadMore = async () => {
    const last = state.items[state.items.length - 1];
    try {
      const data = await more.run(() => listNotifications({ limit: PAGE_SIZE, before: last?._id, unreadOnly: filter === "unread" }));
      setState((s) => ({ ...s, items: [...s.items, ...data.items.filter((n) => !s.items.some((m) => m._id === n._id))], hasMore: data.hasMore }));
    } catch {
      // shown by more.error
    }
  };

  const open = useOpenNotification((notificationId) => {
    setState((s) => ({ ...s, items: s.items.map((n) => (n._id === notificationId ? { ...n, read: true } : n)) }));
    markRead(notificationId);
  });

  const filters = [
    ["all", "All"],
    ["unread", `Unread${unread ? ` (${unread > 99 ? "99+" : unread})` : ""}`],
  ];

  return (
    <section>
      <PageHeader title="Notifications" description="New activity on the website and changes made in the admin panel.">
        <button type="button" className={btnPrimary} onClick={markAllRead} disabled={!unread}>
          Mark all as read
        </button>
      </PageHeader>

      <div className="mb-5 inline-flex rounded-full border border-sky-line bg-white p-1" role="tablist" aria-label="Show">
        {filters.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
              filter === value ? "bg-navy text-white" : "text-navy hover:bg-sky-soft"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <ErrorBox className="mb-5">{error || more.error}</ErrorBox>

      <div className={`${card} overflow-hidden`}>
        {!state.loaded ? (
          <p className="px-5 py-10 text-center text-muted">Loading…</p>
        ) : state.items.length === 0 ? (
          <p className="px-5 py-10 text-center text-muted">{filter === "unread" ? "You're all caught up." : "No notifications yet."}</p>
        ) : (
          <ul className="divide-y divide-sky-line/60">
            {state.items.map((n) => (
              <li key={n._id}>
                <NotificationRow notification={n} onOpen={open} />
              </li>
            ))}
          </ul>
        )}
      </div>

      {state.hasMore && (
        <div className="mt-5 flex justify-center">
          <button type="button" className={btnGhost} onClick={loadMore} disabled={more.busy}>
            {more.busy ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </section>
  );
}
