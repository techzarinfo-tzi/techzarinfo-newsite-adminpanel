import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { deleteApplication, downloadResume, getApplication, listApplications, setApplicationStatus } from "../api.js";
import { downloadCsv, formatDate } from "../format.js";
import { btnGhost, btnPrimary, input } from "../ui.js";
import { useAction, useApi } from "../useApi.js";
import { NEW_EVENT, POLL_MS, SEEN_EVENT } from "../useApplicationNotifications.js";
import {
  ConfirmDelete,
  CountBadge,
  ErrorBox,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Table,
  rowDelete,
  rowEdit,
} from "../components/Common.jsx";

const PAGE_SIZE = 20;

// Must match APPLICATION_STATUSES in the backend (models/JobApplication.js)
const STATUSES = [
  { value: "new", label: "New", className: "bg-sky-soft text-brand" },
  { value: "reviewing", label: "Reviewing", className: "bg-amber-100 text-amber-800" },
  { value: "shortlisted", label: "Shortlisted", className: "bg-violet-100 text-violet-800" },
  { value: "interview", label: "Interview", className: "bg-indigo-100 text-indigo-800" },
  { value: "hired", label: "Hired", className: "bg-emerald-100 text-emerald-800" },
  { value: "rejected", label: "Rejected", className: "bg-red-100 text-red-800" },
];
const statusOf = (value) => STATUSES.find((s) => s.value === value) ?? STATUSES[0];

const formatSize = (bytes) =>
  !bytes ? "" : bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

function StatusPill({ status }) {
  const s = statusOf(status);
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${s.className}`}>{s.label}</span>;
}

export default function JobApplications() {
  const { data, error, loading, reload, setData } = useApi(listApplications, "applications");
  const rows = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  // New applications appear without a refresh: the list is re-read every POLL_MS while the tab is
  // visible, and right away when the notification bell spots a new one.
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && reload(), POLL_MS);
    window.addEventListener(NEW_EVENT, reload);
    return () => {
      clearInterval(timer);
      window.removeEventListener(NEW_EVENT, reload);
    };
  }, [reload]);

  // Search, filters, page and the open application live in the URL, so Back, reload and the
  // bell's links all work
  const [params, setParams] = useSearchParams();
  const search = params.get("search") || "";
  const status = params.get("status") || "";
  const position = params.get("position") || "";
  const viewId = params.get("view") || "";
  const set = useCallback(
    (next, { keepPage } = {}) => {
      setParams(
        (current) => {
          const p = new URLSearchParams(current);
          Object.entries(keepPage ? next : { page: "", ...next }).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
          return p;
        },
        { replace: true }
      );
    },
    [setParams]
  );

  const positions = useMemo(() => [...new Set(rows.map((r) => r.position).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (status && r.status !== status) return false;
      if (position && r.position !== position) return false;
      return !q || [r.fullName, r.email, r.phone, r.position].some((v) => String(v ?? "").toLowerCase().includes(q));
    });
  }, [rows, search, status, position]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get("page")) || 1), pages);
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const isFiltered = !!(search || status || position);

  // Replaces one application in the list with the server's copy
  const putRow = useCallback((app) => setData((list) => (Array.isArray(list) ? list.map((r) => (r._id === app._id ? app : r)) : list)), [setData]);

  // The open application, loaded from the server (which marks it as seen)
  const [viewing, setViewing] = useState(null);
  const [viewError, setViewError] = useState("");
  useEffect(() => {
    if (!viewId) return;
    let cancelled = false;
    getApplication(viewId)
      .then((app) => {
        if (cancelled) return;
        setViewing(app);
        setViewError("");
        putRow(app);
        window.dispatchEvent(new CustomEvent(SEEN_EVENT));
      })
      .catch((err) => !cancelled && setViewError(err.message));
    return () => {
      cancelled = true;
    };
  }, [viewId, putRow]);

  const openView = (app) => {
    setViewing(app);
    setViewError("");
    set({ view: app._id }, { keepPage: true });
  };
  const closeView = () => {
    setViewing(null);
    setViewError("");
    set({ view: "" }, { keepPage: true });
  };

  const statusAction = useAction();
  const changeStatus = async (app, value) => {
    let updated;
    try {
      updated = await statusAction.run(() => setApplicationStatus(app._id, value));
    } catch {
      return;
    }
    putRow(updated);
    if (viewing?._id === updated._id) setViewing(updated);
  };

  const download = useAction();
  const getResume = (app) => download.run(() => downloadResume(app)).catch(() => {});

  const [deleting, setDeleting] = useState(null);
  const del = useAction();
  const confirmDelete = async () => {
    try {
      await del.run(() => deleteApplication(deleting._id));
    } catch {
      return;
    }
    setData((list) => list.filter((r) => r._id !== deleting._id));
    if (viewing?._id === deleting._id) closeView();
    setDeleting(null);
    window.dispatchEvent(new CustomEvent(SEEN_EVENT));
  };

  const exportCsv = () =>
    downloadCsv(
      `job-applications-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: "Full name", value: (r) => r.fullName },
        { label: "Email", value: (r) => r.email },
        { label: "Phone", value: (r) => r.phone },
        { label: "Position", value: (r) => r.position },
        { label: "Status", value: (r) => statusOf(r.status).label },
        { label: "Resume file", value: (r) => r.resume?.originalName },
        { label: "Applied", value: (r) => formatDate(r.createdAt) },
      ],
      filtered
    );

  const empty =
    !data && loading ? "Loading…" : data && filtered.length === 0 ? (isFiltered ? "No applications match your filters." : "No applications yet.") : "";

  return (
    <section>
      <PageHeader title="Job Applications" description="Applications sent through the Join Our Team form on the website's Careers page.">
        {data && <CountBadge count={filtered.length} noun="application" filtered={isFiltered} />}
        <button type="button" className={btnGhost} onClick={exportCsv} disabled={!filtered.length}>
          Export CSV
        </button>
      </PageHeader>

      <div className="mb-5 flex flex-col gap-2 lg:flex-row">
        <SearchInput value={search} onChange={(v) => set({ search: v })} placeholder="Search name, email, phone, position…" />
        <select className={`${input} lg:max-w-48`} value={status} onChange={(e) => set({ status: e.target.value })} aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <select className={`${input} lg:max-w-60`} value={position} onChange={(e) => set({ position: e.target.value })} aria-label="Filter by position">
          <option value="">All positions</option>
          {positions.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        {isFiltered && (
          <button type="button" className={btnGhost} onClick={() => set({ search: "", status: "", position: "" })}>
            Clear
          </button>
        )}
      </div>

      <ErrorBox className="mb-5">{error || download.error || statusAction.error}</ErrorBox>

      <Table head={["Applicant", "Position", "Phone", "Status", "Applied", ""]} empty={empty}>
        {visible.map((r) => (
          <tr key={r._id} className={`align-top transition-colors hover:bg-sky-tint/70 ${r.viewedAt ? "" : "bg-sky-tint/60"}`}>
            <td className="max-w-64 px-5 py-4">
              <span className="flex items-center gap-2">
                {!r.viewedAt && <span className="h-2 w-2 shrink-0 rounded-full bg-brand" title="New" aria-label="New" />}
                <button type="button" onClick={() => openView(r)} className="text-left font-semibold text-navy hover:text-brand hover:underline">
                  {r.fullName}
                </button>
              </span>
              <a href={`mailto:${r.email}`} className="mt-0.5 block text-sm break-all text-brand hover:underline">
                {r.email}
              </a>
            </td>
            <td className="max-w-56 px-5 py-4 text-sm text-navy/80">
              <span className="line-clamp-2">{r.position}</span>
            </td>
            <td className="px-5 py-4 text-sm whitespace-nowrap text-navy/80">{r.phone}</td>
            <td className="px-5 py-4">
              <StatusPill status={r.status} />
            </td>
            <td className="px-5 py-4 text-sm whitespace-nowrap text-muted">{formatDate(r.createdAt)}</td>
            <td className="px-5 py-3 text-right whitespace-nowrap">
              <button type="button" className={rowEdit} onClick={() => openView(r)}>
                View
              </button>
              <button type="button" className={rowEdit} onClick={() => getResume(r)} disabled={download.busy}>
                Resume
              </button>
              <button type="button" className={rowDelete} onClick={() => { del.setError(""); setDeleting(r); }}>
                Delete
              </button>
            </td>
          </tr>
        ))}
      </Table>

      <Pagination page={page} pages={pages} onPage={(p) => set({ page: p > 1 ? String(p) : "" }, { keepPage: true })} />

      <Modal open={!!viewId} onClose={closeView} title={viewing?.fullName || "Application"} wide>
        <ErrorBox className="mb-4">{viewError || statusAction.error || download.error}</ErrorBox>
        {viewing && viewing._id === viewId && (
          <>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Detail label="Full name">{viewing.fullName}</Detail>
              <Detail label="Position applied for">{viewing.position}</Detail>
              <Detail label="Email">
                <a href={`mailto:${viewing.email}`} className="break-all text-brand hover:underline">
                  {viewing.email}
                </a>
              </Detail>
              <Detail label="Phone">
                <a href={`tel:${viewing.phone.replace(/[^\d+]/g, "")}`} className="text-brand hover:underline">
                  {viewing.phone}
                </a>
              </Detail>
              <Detail label="Applied">{formatDate(viewing.createdAt)}</Detail>
              <Detail label="Last updated">{formatDate(viewing.updatedAt)}</Detail>
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Resume</dt>
                <dd className="mt-1 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-line bg-sky-tint p-4">
                  <span className="min-w-0">
                    <span className="block font-semibold break-all text-navy">{viewing.resume?.originalName}</span>
                    <span className="text-sm text-muted">{formatSize(viewing.resume?.size)}</span>
                  </span>
                  <button type="button" className={btnPrimary} onClick={() => getResume(viewing)} disabled={download.busy}>
                    {download.busy ? "Downloading…" : "Download resume"}
                  </button>
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt>
                  <label htmlFor="application-status" className="text-xs font-semibold tracking-wide text-muted uppercase">
                    Status
                  </label>
                </dt>
                <dd className="mt-1 flex flex-wrap items-center gap-3">
                  <select
                    id="application-status"
                    className={`${input} sm:max-w-60`}
                    value={viewing.status}
                    disabled={statusAction.busy}
                    onChange={(e) => changeStatus(viewing, e.target.value)}
                  >
                    {STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  {statusAction.busy ? <span className="text-sm text-muted">Saving…</span> : <StatusPill status={viewing.status} />}
                </dd>
              </div>
            </dl>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <a className={btnGhost} href={`mailto:${viewing.email}?subject=${encodeURIComponent(`Your application for ${viewing.position}`)}`}>
                Reply by email
              </a>
              <button type="button" className={`${btnGhost} text-red-700`} onClick={() => { del.setError(""); setDeleting(viewing); }}>
                Delete
              </button>
            </div>
          </>
        )}
        {(!viewing || viewing._id !== viewId) && !viewError && <p className="text-muted">Loading…</p>}
      </Modal>

      <ConfirmDelete
        target={deleting}
        label={deleting ? `${deleting.fullName}'s application and resume` : ""}
        busy={del.busy}
        error={del.error}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </section>
  );
}

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-1 font-semibold break-words text-navy">{children || "—"}</dd>
    </div>
  );
}
