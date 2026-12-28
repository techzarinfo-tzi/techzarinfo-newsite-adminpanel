import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { deleteErpEstimate, listErpEstimates, setErpEstimateStatus } from "../api.js";
import { downloadCsv, formatDate } from "../format.js";
import { btnGhost, input } from "../ui.js";
import { useAction, useApi } from "../useApi.js";
import {
  ConfirmDelete,
  CountBadge,
  ErrorBox,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  SuccessBox,
  Table,
  rowDelete,
  rowEdit,
} from "../components/Common.jsx";

const PAGE_SIZE = 20;

// Follow-up stages, as the backend allows (models/ErpEstimate.js)
const STATUSES = [
  { value: "new", label: "New", className: "bg-sky-soft text-brand" },
  { value: "contacted", label: "Contacted", className: "bg-amber-50 text-amber-800" },
  { value: "quoted", label: "Quoted", className: "bg-violet-50 text-violet-800" },
  { value: "closed", label: "Closed", className: "bg-emerald-50 text-emerald-800" },
];
const statusOf = (value) => STATUSES.find((s) => s.value === value) ?? STATUSES[0];

function StatusBadge({ value }) {
  const s = statusOf(value);
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${s.className}`}>{s.label}</span>;
}

const phoneOf = (e) => [e.phoneCode, e.phone].filter(Boolean).join(" ");

// Requests from the ERP page's "What Would Your ERP Cost for Your Business?" estimator: the
// visitor's answers (industry, modules, features) and contact details. Search, filters and page
// live in the URL; ?view=<id> opens a request (the notifications link there).
export default function ErpEstimates() {
  const { data, error, loading, setData } = useApi(listErpEstimates, "erp-estimates");
  const rows = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const [params, setParams] = useSearchParams();
  const search = params.get("search") || "";
  const industry = params.get("industry") || "";
  const status = params.get("status") || "";
  const viewId = params.get("view") || "";
  const set = (next) => {
    const p = new URLSearchParams(params);
    Object.entries({ page: "", ...next }).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    setParams(p, { replace: true });
  };
  const setView = (id) => {
    const p = new URLSearchParams(params);
    if (id) p.set("view", id);
    else p.delete("view");
    setParams(p, { replace: true });
  };

  const industries = useMemo(() => [...new Set(rows.map((r) => r.industry).filter(Boolean))].sort(), [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!industry || r.industry === industry) &&
        (!status || (r.status || "new") === status) &&
        (!q || [r.name, r.email, r.phone, r.country].some((v) => String(v ?? "").toLowerCase().includes(q)))
    );
  }, [rows, search, industry, status]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get("page")) || 1), pages);
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const isFiltered = !!(search || industry || status);
  const viewing = rows.find((r) => r._id === viewId) || null;

  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(null);
  const del = useAction();
  const statusAction = useAction();

  const confirmDelete = async () => {
    try {
      await del.run(() => deleteErpEstimate(deleting._id));
    } catch {
      return;
    }
    setData((list) => list.filter((r) => r._id !== deleting._id));
    if (viewId === deleting._id) setView("");
    setNotice("Request deleted.");
    setDeleting(null);
  };

  const changeStatus = async (estimate, value) => {
    let updated;
    try {
      updated = await statusAction.run(() => setErpEstimateStatus(estimate._id, value));
    } catch {
      return;
    }
    setData((list) => list.map((r) => (r._id === estimate._id ? { ...r, status: updated?.status ?? value } : r)));
    setNotice(`Marked as ${statusOf(value).label.toLowerCase()}.`);
  };

  const exportCsv = () =>
    downloadCsv(
      "erp-estimate-requests.csv",
      [
        { label: "Received", value: (r) => formatDate(r.createdAt) },
        { label: "Name", value: (r) => r.name },
        { label: "Email", value: (r) => r.email },
        { label: "Phone", value: phoneOf },
        { label: "Country", value: (r) => r.country },
        { label: "Industry", value: (r) => r.industry },
        { label: "Modules", value: (r) => (r.modules || []).join("; ") },
        { label: "Features", value: (r) => (r.features || []).join("; ") },
        { label: "Status", value: (r) => statusOf(r.status).label },
      ],
      filtered
    );

  const empty = !data && loading ? "Loading…" : data && filtered.length === 0 ? (isFiltered ? "No requests match your filters." : "No ERP estimate requests yet.") : "";

  return (
    <section>
      <PageHeader title="ERP Estimates" description={`Requests from the ERP page's "What Would Your ERP Cost for Your Business?" estimator.`}>
        {data && <CountBadge count={filtered.length} noun="request" filtered={isFiltered} />}
        <button type="button" className={btnGhost} onClick={exportCsv} disabled={!filtered.length}>
          Export CSV
        </button>
      </PageHeader>

      <SuccessBox className="mb-5">{notice}</SuccessBox>

      <div className="mb-5 flex flex-col gap-2 sm:flex-row">
        <SearchInput value={search} onChange={(v) => set({ search: v })} placeholder="Search name, email, phone, country…" />
        <select className={`${input} sm:max-w-56`} value={industry} onChange={(e) => set({ industry: e.target.value })} aria-label="Industry">
          <option value="">All industries</option>
          {industries.map((i) => (
            <option key={i} value={i}>
              {i}
            </option>
          ))}
        </select>
        <select className={`${input} sm:max-w-44`} value={status} onChange={(e) => set({ status: e.target.value })} aria-label="Status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <ErrorBox className="mb-5">{error || statusAction.error}</ErrorBox>

      <Table head={["Contact", "Industry", "Modules / Features", "Status", "Received", ""]} empty={empty}>
        {visible.map((r) => (
          <tr key={r._id} className="align-top transition-colors hover:bg-sky-tint/70">
            <td className="px-5 py-3">
              <button type="button" onClick={() => setView(r._id)} className="text-left font-semibold text-navy hover:text-brand hover:underline">
                {r.name}
              </button>
              <p className="text-xs text-muted">{r.email}</p>
              <p className="text-xs text-muted">
                {phoneOf(r)} · {r.country}
              </p>
            </td>
            <td className="px-5 py-4 text-sm whitespace-nowrap text-navy">{r.industry}</td>
            <td className="px-5 py-4 text-sm text-muted">
              {(r.modules || []).length} module{(r.modules || []).length === 1 ? "" : "s"}, {(r.features || []).length} feature
              {(r.features || []).length === 1 ? "" : "s"}
            </td>
            <td className="px-5 py-4">
              <StatusBadge value={r.status} />
            </td>
            <td className="px-5 py-4 text-sm whitespace-nowrap text-muted">{formatDate(r.createdAt)}</td>
            <td className="px-5 py-3 text-right whitespace-nowrap">
              <button type="button" className={rowEdit} onClick={() => setView(r._id)}>
                View
              </button>
              <button type="button" className={rowDelete} onClick={() => { del.setError(""); setDeleting(r); }}>
                Delete
              </button>
            </td>
          </tr>
        ))}
      </Table>

      <Pagination page={page} pages={pages} onPage={(p) => set({ search, industry, status, page: p > 1 ? String(p) : "" })} />

      <Modal open={!!viewing} onClose={() => setView("")} title="ERP estimate request" wide>
        {viewing && (
          <div className="flex flex-col gap-5">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              {[
                ["Name", viewing.name],
                ["Email", <a key="e" href={`mailto:${viewing.email}`} className="text-brand hover:underline">{viewing.email}</a>],
                ["Phone", <a key="p" href={`tel:${(viewing.phoneCode || "") + viewing.phone}`} className="text-brand hover:underline">{phoneOf(viewing)}</a>],
                ["Country", viewing.country],
                ["Industry", viewing.industry],
                ["Received", formatDate(viewing.createdAt)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</dt>
                  <dd className="mt-0.5 text-navy">{value}</dd>
                </div>
              ))}
            </dl>

            {[
              ["Modules to connect", viewing.modules],
              ["Features wanted", viewing.features],
            ].map(([label, list]) => (
              <div key={label}>
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {(list || []).map((item) => (
                    <li key={item} className="rounded-full bg-sky-soft px-3 py-1 text-sm font-medium text-brand">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            <div className="flex flex-col gap-3 border-t border-sky-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex items-center gap-3 text-sm font-semibold text-navy">
                Status
                <select
                  className={`${input} w-44 py-2`}
                  value={viewing.status || "new"}
                  disabled={statusAction.busy}
                  onChange={(e) => changeStatus(viewing, e.target.value)}
                >
                  {STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              {viewing.page && <p className="text-xs text-muted">Sent from {viewing.page}</p>}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDelete
        target={deleting}
        label={deleting ? `${deleting.name}'s request` : ""}
        busy={del.busy}
        error={del.error}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </section>
  );
}
