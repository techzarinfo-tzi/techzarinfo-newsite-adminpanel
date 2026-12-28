import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { clearToken } from "../api.js";
import { useApplicationNotifications } from "../useApplicationNotifications.js";
import { useNotifications } from "../useNotifications.js";
import { ArrivalToasts, NotificationBell } from "./Notifications.jsx";

const NAV_ITEMS = [
  {
    to: "/",
    label: "Dashboard",
    end: true,
    icon: (
      <>
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </>
    ),
  },
  {
    to: "/notifications",
    label: "Notifications",
    // Shows the admin's unread notifications
    badge: "notifications",
    icon: (
      <>
        <path d="M6 8a6 6 0 1112 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 003.4 0" />
      </>
    ),
  },
  {
    to: "/conversations",
    label: "Chat Conversations",
    icon: (
      <>
        <path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" />
        <path d="M8.5 12h.01M12 12h.01M15.5 12h.01" />
      </>
    ),
  },
  {
    to: "/enquiries",
    label: "Contact Enquiries",
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 7l9 6 9-6" />
      </>
    ),
  },
  {
    to: "/erp-estimates",
    label: "ERP Estimates",
    icon: (
      <>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2" />
      </>
    ),
  },
  {
    to: "/posts",
    label: "Blog Posts",
    icon: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
      </>
    ),
  },
  {
    to: "/culture",
    label: "Culture Photos",
    icon: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="9" cy="10" r="2" />
        <path d="M21 16l-5-5-9 9" />
      </>
    ),
  },
  {
    to: "/careers",
    label: "Job Openings",
    icon: (
      <>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2M3 13h18" />
      </>
    ),
  },
  {
    to: "/job-applications",
    label: "Job Applications",
    // Shows the count of applications no admin has opened yet
    badge: "applications",
    icon: (
      <>
        <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
        <path d="M14 3v5h5" />
        <circle cx="12" cy="12.5" r="2" />
        <path d="M8.5 18a3.5 3.5 0 017 0" />
      </>
    ),
  },
  {
    to: "/users",
    label: "Admin Users",
    icon: (
      <>
        <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
        <path d="M9 12l2 2 4-4" />
      </>
    ),
  },
];

const Icon = ({ children }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-5 w-5 shrink-0"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const navLink = ({ isActive }) =>
  `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
    isActive
      ? "bg-linear-to-br from-brand to-navy text-white shadow-md shadow-brand/25"
      : "text-brand-hover hover:bg-sky-soft hover:text-navy"
  }`;

export default function Layout() {
  const navigate = useNavigate();
  // Phones and tablets: the sidebar slides in over the page
  const [menuOpen, setMenuOpen] = useState(false);
  // All activity (bell, toasts, tab title, Notifications page) and, separately, job applications
  // no admin has opened yet (the Job Applications badge, as before)
  const notifications = useNotifications();
  const applications = useApplicationNotifications();
  const badges = { notifications: notifications.unread, applications: applications.unread };
  const bell = (
    <NotificationBell
      unread={notifications.unread}
      items={notifications.items}
      onMarkRead={notifications.markRead}
      onMarkAllRead={notifications.markAllRead}
    />
  );

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const logout = () => {
    clearToken();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-linear-to-b from-sky-soft/60 via-sky-tint to-sky-tint">
      {menuOpen && (
        <div
          className="fixed inset-0 z-30 bg-navy/40 backdrop-blur-sm lg:hidden"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        id="sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-sky-line bg-white transition-transform duration-200 lg:translate-x-0 ${
          menuOpen ? "translate-x-0 shadow-2xl shadow-navy/20" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-sky-line/70 px-5 py-5">
          <div>
            <img src="/logo.svg" alt="Techzarinfo" width="206" height="41" className="h-8 w-auto" />
            <span className="mt-2 inline-block rounded-full bg-sky-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
              Admin Panel
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            className="rounded-full p-2 text-navy hover:bg-sky-soft lg:hidden"
            aria-label="Close menu"
          >
            <Icon>
              <path d="M6 6l12 12M18 6L6 18" />
            </Icon>
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1.5 overflow-y-auto p-4" aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={navLink}
              onClick={() => setMenuOpen(false)}
            >
              <Icon>{item.icon}</Icon>
              {item.label}
              {item.badge && badges[item.badge] > 0 && (
                <span className="ml-auto rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white" aria-label={`${badges[item.badge]} new`}>
                  {badges[item.badge] > 99 ? "99+" : badges[item.badge]}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-sky-line/70 p-4">
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-navy transition-colors hover:bg-red-50 hover:text-red-700"
          >
            <Icon>
              <path d="M15 17l5-5-5-5M20 12H9M12 20H6a2 2 0 01-2-2V6a2 2 0 012-2h6" />
            </Icon>
            Log out
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-sky-line/80 bg-white/75 px-4 py-3 backdrop-blur-xl backdrop-saturate-150 lg:hidden">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="rounded-full p-2 text-navy hover:bg-sky-soft"
            aria-label="Open menu"
            aria-controls="sidebar"
            aria-expanded={menuOpen}
          >
            <Icon>
              <path d="M4 6h16M4 12h16M4 18h16" />
            </Icon>
          </button>
          <img src="/logo.svg" alt="Techzarinfo" width="206" height="41" className="h-6 w-auto" />
          <div className="ml-auto">{bell}</div>
        </header>

        {/* Desktop: the bell sits top right, above the page */}
        <div className="mx-auto hidden max-w-6xl justify-end px-10 pt-6 lg:flex">{bell}</div>

        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-10 lg:pt-2">
          <Outlet context={{ notifications }} />
        </main>
      </div>

      <ArrivalToasts arrivals={notifications.arrivals} onDismiss={notifications.dismissArrival} onMarkRead={notifications.markRead} />
    </div>
  );
}
