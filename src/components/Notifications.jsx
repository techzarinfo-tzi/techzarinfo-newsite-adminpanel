import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "../format.js";
import { useOpenNotification } from "../useNotifications.js";

const BellIcon = ({ className = "h-5 w-5" }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M6 8a6 6 0 1112 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 003.4 0" />
  </svg>
);

const badgeText = (n) => (n > 99 ? "99+" : String(n));

// One look per notification type: an icon and its tint. Unknown types fall back to the bell.
const TYPES = {
  contact: { tint: "bg-sky-soft text-brand", icon: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></> },
  job_application: { tint: "bg-emerald-50 text-emerald-700", icon: <><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5" /></> },
  application_status: { tint: "bg-emerald-50 text-emerald-700", icon: <><path d="M9 12l2 2 4-4" /><circle cx="12" cy="12" r="9" /></> },
  chat: { tint: "bg-violet-50 text-violet-700", icon: <><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" /></> },
  admin_user: { tint: "bg-amber-50 text-amber-700", icon: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /></> },
  post: { tint: "bg-sky-soft text-brand", icon: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" /></> },
  career: { tint: "bg-orange-50 text-orange-700", icon: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2" /></> },
  erp_estimate: { tint: "bg-teal-50 text-teal-700", icon: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2" /></> },
  culture: { tint: "bg-pink-50 text-pink-700", icon: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></> },
};

export function TypeIcon({ type, className = "h-9 w-9" }) {
  const look = TYPES[type];
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full ${look?.tint ?? "bg-sky-soft text-brand"} ${className}`}>
      {look ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-[1.1rem] w-[1.1rem]" aria-hidden="true">
          {look.icon}
        </svg>
      ) : (
        <BellIcon className="h-[1.1rem] w-[1.1rem]" />
      )}
    </span>
  );
}

// A notification as a row (the bell and the Notifications page): icon, title, description and
// date/time; unread ones are tinted with a dot. Clicking marks it read and opens its link.
export function NotificationRow({ notification: n, onOpen, compact = false }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={`flex w-full gap-3 text-left transition-colors hover:bg-sky-tint focus-visible:bg-sky-tint focus-visible:outline-none ${compact ? "px-4 py-3" : "px-5 py-4"} ${
        n.read ? "" : "bg-sky-soft/40"
      }`}
    >
      <TypeIcon type={n.type} />
      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-2">
          <span className={`block text-sm text-navy ${n.read ? "font-medium" : "font-bold"}`}>{n.title}</span>
          {!n.read && <span className="mt-1.5 ml-auto h-2 w-2 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
        </span>
        {n.description && <span className={`mt-0.5 block text-sm text-navy/75 ${compact ? "line-clamp-2" : ""}`}>{n.description}</span>}
        <span className="mt-1 block text-xs text-muted">{formatDate(n.createdAt)}</span>
      </span>
    </button>
  );
}

// Header bell: the unread count and the latest notifications
export function NotificationBell({ unread, items, onMarkRead, onMarkAllRead }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const openItem = useOpenNotification(onMarkRead, () => setOpen(false));

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !wrapRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={unread ? `Notifications: ${unread} unread` : "Notifications"}
        className="relative rounded-full border border-sky-line bg-white p-2.5 text-navy shadow-sm transition-colors hover:border-brand/40 hover:bg-sky-tint"
      >
        <BellIcon />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white ring-2 ring-white">
            {badgeText(unread)}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-sky-line bg-white shadow-xl shadow-navy/15">
          <div className="flex items-center justify-between gap-2 border-b border-sky-line/70 px-4 py-3">
            <p className="font-semibold text-navy">
              Notifications
              {unread > 0 && <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{badgeText(unread)}</span>}
            </p>
            {unread > 0 && (
              <button type="button" onClick={onMarkAllRead} className="text-xs font-semibold text-brand hover:underline">
                Mark all as read
              </button>
            )}
          </div>
          {items.length ? (
            <ul className="max-h-[26rem] divide-y divide-sky-line/60 overflow-y-auto">
              {items.map((n) => (
                <li key={n._id}>
                  <NotificationRow notification={n} onOpen={openItem} compact />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-muted">No notifications yet.</p>
          )}
          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-sky-line/70 px-4 py-3 text-center text-sm font-semibold text-brand hover:bg-sky-tint"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}

// A toast for each notification arriving while the panel is open
function Toast({ notification: n, onDismiss, onOpen }) {
  const notificationId = n._id;
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(notificationId), 10000);
    return () => clearTimeout(timer);
  }, [notificationId, onDismiss]);

  return (
    <div role="status" className="pointer-events-auto flex w-[min(22rem,calc(100vw-2rem))] gap-3 rounded-2xl border border-sky-line bg-white p-4 shadow-xl shadow-navy/15">
      <TypeIcon type={n.type} className="h-10 w-10" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-navy">{n.title}</p>
        {n.description && <p className="mt-0.5 line-clamp-2 text-sm text-navy/80">{n.description}</p>}
        {n.link && (
          <button type="button" onClick={() => onOpen(n)} className="mt-2 inline-block text-sm font-semibold text-brand hover:underline">
            View →
          </button>
        )}
      </div>
      <button type="button" onClick={() => onDismiss(notificationId)} className="-m-1 self-start rounded-full p-1.5 text-muted hover:bg-sky-soft hover:text-navy" aria-label="Dismiss">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}

export function ArrivalToasts({ arrivals, onDismiss, onMarkRead }) {
  const openItem = useOpenNotification(onMarkRead);
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-3" aria-live="polite">
      {arrivals.map((n) => (
        <Toast key={n._id} notification={n} onDismiss={onDismiss} onOpen={openItem} />
      ))}
    </div>
  );
}
