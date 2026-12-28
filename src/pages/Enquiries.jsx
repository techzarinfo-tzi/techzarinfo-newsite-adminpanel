import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { deleteContact, listContacts } from "../api.js";
import { downloadCsv, formatDate } from "../format.js";
import { btnGhost, card, input } from "../ui.js";
import { useAction, useApi } from "../useApi.js";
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

// The website's enquiry forms, read and deleted here; they're created by visitors, so there's
// nothing to add or edit. Keyed by type so another form can be added as one more entry.
const ENQUIRY_TYPES = {
  contact: {
    title: "Contact Enquiries",
    description: "Messages sent through the website's Contact Us form and pop-up.",
    noun: "enquiry",
    plural: "enquiries",
    list: listContacts,
    remove: deleteContact,
    filter: { field: "service", label: "All services" },
    fields: [
      { key: "name", label: "Name" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
      { key: "country", label: "Country" },
      { key: "service", label: "Service" },
      { key: "message", label: "Message", long: true },
    ],
    columns: ["name", "email", "phone", "service"],
    csv: "contact-enquiries",
  },
};

const labelOf = (config, key) => config.fields.find((f) => f.key === key)?.label ?? key;

// Extra fields a form sent beyond the fixed ones (company, fleet size, page...), stored by the
// backend as `details` (field name -> text, in the order sent)
const detailsOf = (r) => (r.details && typeof r.details === "object" ? Object.entries(r.details) : []);
// "fleetSize" / "fleet_size" -> "Fleet size" (as the backend labels them in the email)
const detailLabel = (key) => {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
// Long values (or ones with line breaks) get the full-width boxed style, like the message
const isLong = (value) => String(value).length > 80 || String(value).includes("\n");

export default function Enquiries({ type }) {
  const config = ENQUIRY_TYPES[type];
  const { data, error, loading, setData } = useApi(config.list, type);
  const rows = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  // Search, filter and page live in the URL, so Back and reload keep them
  const [params, setParams] = useSearchParams();
  const search = params.get("search") || "";
  const option = params.get("filter") || "";
  const from = params.get("from") || "";
  const to = params.get("to") || "";
  const set = (next) => {
    const p = new URLSearchParams(params);
    Object.entries({ page: "", ...next }).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    setParams(p, { replace: true });
  };

  const options = useMemo(() => {
    if (!config.filter) return [];
    return [...new Set(rows.map((r) => r[config.filter.field]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  }, [rows, config.filter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const start = from ? new Date(`${from}T00:00:00`) : null;
    const end = to ? new Date(`${to}T23:59:59.999`) : null;
    return rows.filter((r) => {
      if (option && r[config.filter.field] !== option) return false;
      const created = r.createdAt ? new Date(r.createdAt) : null;
      if (start && (!created || created < start)) return false;
      if (end && (!created || created > end)) return false;
      return (
        !q ||
        config.fields.some((f) => String(r[f.key] ?? "").toLowerCase().includes(q)) ||
        detailsOf(r).some(([, value]) => String(value).toLowerCase().includes(q))
      );
    });
  }, [rows, search, option, from, to, config]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get("page")) || 1), pages);
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const isFiltered = !!(search || option || from || to);

  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const del = useAction();

  const confirmDelete = async () => {
    try {
      await del.run(() => config.remove(deleting._id));
    } catch {
      return;
    }
    setData((list) => list.filter((r) => r._id !== deleting._id));
    if (viewing?._id === deleting._id) setViewing(null);
    setDeleting(null);
  };

  // One column per fixed field, then one per extra field found in the exported rows
  const exportCsv = () => {
    const extraKeys = [...new Set(filtered.flatMap((r) => detailsOf(r).map(([key]) => key)))];
    downloadCsv(
      `${config.csv}-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        ...config.fields.map((f) => ({ label: f.label, value: (r) => r[f.key] })),
        ...extraKeys.map((key) => ({ label: detailLabel(key), value: (r) => r.details?.[key] ?? "" })),
        { label: "Received", value: (r) => formatDate(r.createdAt) },
      ],
      filtered
    );
  };

  const empty = !data && loading ? "Loading…" : data && filtered.length === 0 ? (isFiltered ? `No ${config.plural} match your filters.` : "Nothing here yet.") : "";

  return (
    <section>
      <PageHeader title={config.title} description={config.description}>
        {data && <CountBadge count={filtered.length} noun={config.noun} plural={config.plural} filtered={isFiltered} />}
        <button type="button" className={btnGhost} onClick={exportCsv} disabled={!filtered.length}>
          Export CSV
        </button>
      </PageHeader>

      <div className="mb-5 flex flex-col gap-2 lg:flex-row">
        <SearchInput value={search} onChange={(v) => set({ search: v })} placeholder="Search name, email, phone, message, details…" />
        {config.filter && (
          <select className={`${input} lg:max-w-60`} value={option} onChange={(e) => set({ filter: e.target.value })} aria-label="Filter">
            <option value="">{config.filter.label}</option>
            {options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        )}
        <div className="flex items-center gap-2">
          <input type="date" className={`${input} lg:w-40`} value={from} max={to || undefined} onChange={(e) => set({ from: e.target.value })} aria-label="From date" />
          <span className="text-sm text-muted">to</span>
          <input type="date" className={`${input} lg:w-40`} value={to} min={from || undefined} onChange={(e) => set({ to: e.target.value })} aria-label="To date" />
        </div>
        {isFiltered && (
          <button type="button" className={btnGhost} onClick={() => set({ search: "", filter: "", from: "", to: "" })}>
            Clear
          </button>
        )}
      </div>

      <ErrorBox className="mb-5">{error}</ErrorBox>

      <Table head={[...config.columns.map((c) => labelOf(config, c)), "Received", ""]} empty={empty}>
        {visible.map((r) => (
          <tr key={r._id} className="align-top transition-colors hover:bg-sky-tint/70">
            {config.columns.map((c, i) => (
              <td key={c} className={`max-w-56 px-5 py-4 text-sm ${i === 0 ? "font-semibold text-navy" : "text-navy/80"}`}>
                {c === "email" && r.email ? (
                  <a href={`mailto:${r.email}`} className="break-all text-brand hover:underline">
                    {r.email}
                  </a>
                ) : (
                  <span className="line-clamp-2 break-words">{r[c] || "—"}</span>
                )}
              </td>
            ))}
            <td className="px-5 py-4 text-sm whitespace-nowrap text-muted">{formatDate(r.createdAt)}</td>
            <td className="px-5 py-3 text-right whitespace-nowrap">
              <button type="button" className={rowEdit} onClick={() => setViewing(r)}>
                View
              </button>
              <button type="button" className={rowDelete} onClick={() => { del.setError(""); setDeleting(r); }}>
                Delete
              </button>
            </td>
          </tr>
        ))}
      </Table>

      <Pagination page={page} pages={pages} onPage={(p) => set({ page: p > 1 ? String(p) : "" })} />

      <Modal open={!!viewing} onClose={() => setViewing(null)} title={viewing?.name || "Details"} wide>
        {viewing && (
          <>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {config.fields.map((f) => (
                <div key={f.key} className={f.long ? "sm:col-span-2" : ""}>
                  <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{f.label}</dt>
                  <dd className={`mt-1 text-navy ${f.long ? `${card} max-h-80 overflow-y-auto p-4 whitespace-pre-wrap` : "font-semibold break-words"}`}>
                    {viewing[f.key] || "—"}
                  </dd>
                </div>
              ))}
              <div>
                <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Received</dt>
                <dd className="mt-1 font-semibold">{formatDate(viewing.createdAt)}</dd>
              </div>
            </dl>

            {/* Whatever else the form sent (company, fleet size, page...), in the order it was sent */}
            {detailsOf(viewing).length > 0 && (
              <div className="mt-6 border-t border-navy/10 pt-5">
                <h3 className="text-sm font-semibold text-navy">Additional details</h3>
                <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {detailsOf(viewing).map(([key, value]) => (
                    <div key={key} className={isLong(value) ? "sm:col-span-2" : ""}>
                      <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{detailLabel(key)}</dt>
                      <dd
                        className={`mt-1 text-navy ${isLong(value) ? `${card} max-h-80 overflow-y-auto p-4 whitespace-pre-wrap` : "font-semibold break-words"}`}
                      >
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              {viewing.email && (
                <a className={btnGhost} href={`mailto:${viewing.email}`}>
                  Reply by email
                </a>
              )}
              <button type="button" className={`${btnGhost} text-red-700`} onClick={() => { del.setError(""); setDeleting(viewing); }}>
                Delete
              </button>
            </div>
          </>
        )}
      </Modal>

      <ConfirmDelete
        target={deleting}
        label={deleting ? `${deleting.name}'s ${config.noun}` : ""}
        busy={del.busy}
        error={del.error}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </section>
  );
}
