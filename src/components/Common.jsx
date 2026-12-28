import { useEffect, useRef } from "react";
import { btnDark, btnGhost, card, errorBox, input } from "../ui.js";

export function PageHeader({ title, description, children }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-muted">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function CountBadge({ count, noun, plural = `${noun}s`, filtered }) {
  return (
    <span className="rounded-full bg-sky-soft px-4 py-1.5 text-sm font-semibold whitespace-nowrap text-brand">
      {count.toLocaleString()} {count === 1 ? noun : plural}
      {filtered && " found"}
    </span>
  );
}

export function ErrorBox({ children, className = "" }) {
  if (!children) return null;
  return (
    <p className={`${errorBox} ${className}`} role="alert">
      {children}
    </p>
  );
}

export function SuccessBox({ children, className = "" }) {
  if (!children) return null;
  return (
    <p className={`rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ${className}`} role="status">
      {children}
    </p>
  );
}

const SearchIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    className="pointer-events-none absolute top-1/2 left-4 h-4.5 w-4.5 -translate-y-1/2 text-muted"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);

// Filters as you type (the lists are loaded in full)
export function SearchInput({ value, onChange, placeholder }) {
  return (
    <div className="relative w-full">
      <SearchIcon />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${input} pl-11`}
      />
    </div>
  );
}

export function Pagination({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <nav className="mt-6 flex items-center justify-center gap-4" aria-label="Pages">
      <button type="button" className={btnGhost} disabled={page <= 1} onClick={() => onPage(page - 1)}>
        ← Previous
      </button>
      <span className="text-sm text-muted">
        Page <strong className="text-navy">{page}</strong> of {pages}
      </span>
      <button type="button" className={btnGhost} disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next →
      </button>
    </nav>
  );
}

// Table shell with a phone fallback handled by each page
export function Table({ head, children, empty, dim }) {
  return (
    <div className={`${card} overflow-x-auto transition-opacity ${dim ? "opacity-60" : ""}`}>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-sky-line bg-sky-tint text-xs font-semibold tracking-wide text-muted uppercase">
            {head.map((h) => (
              <th key={h} className={`px-5 py-3.5 whitespace-nowrap ${h === "" ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-sky-line/70">
          {children}
          {empty && (
            <tr>
              <td colSpan={head.length} className="px-5 py-14 text-center text-muted">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

// Small text button used in table rows
export const rowAction = "rounded-full px-3 py-1.5 text-sm font-semibold transition-colors";
export const rowEdit = `${rowAction} text-brand hover:bg-sky-soft`;
export const rowDelete = `${rowAction} text-red-700 hover:bg-red-50`;

// Native <dialog>: closes on Escape and the backdrop, traps focus
export function Modal({ open, onClose, title, children, wide }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`m-auto w-[calc(100%-2rem)] ${wide ? "max-w-3xl" : "max-w-md"} rounded-2xl border border-sky-line bg-white p-0 text-navy shadow-2xl shadow-navy/20 backdrop:bg-navy/40 backdrop:backdrop-blur-sm`}
    >
      {open && (
        <div className="p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 className="text-xl font-bold">{title}</h2>
            <button type="button" onClick={onClose} className="-m-1 rounded-full p-2 text-muted hover:bg-sky-soft hover:text-navy" aria-label="Close">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function ConfirmDelete({ target, label, onCancel, onConfirm, busy, error }) {
  return (
    <Modal open={!!target} onClose={onCancel} title="Delete permanently?">
      <p className="text-muted">
        <strong className="text-navy">{label}</strong> will be deleted. This can't be undone.
      </p>
      <ErrorBox className="mt-4">{error}</ErrorBox>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          className={`${btnDark} bg-red-700 hover:bg-red-800`}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? "Deleting…" : "Delete"}
        </button>
      </div>
    </Modal>
  );
}

export function Field({ label, htmlFor, hint, children, className = "" }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-navy">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

// Renders stored HTML in a sandboxed frame (no scripts), sized to its content
export function HtmlPreview({ html, className = "" }) {
  const ref = useRef(null);
  const doc = `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>
    body{font-family:"Plus Jakarta Sans Variable",Arial,sans-serif;color:#002148;font-size:15px;line-height:1.65;margin:0;padding:4px;overflow-wrap:anywhere}
    img{max-width:100%;height:auto}a{color:#0b57b7}table{border-collapse:collapse}td,th{border:1px solid #d3e3f8;padding:4px 8px}
  </style></head><body>${html || ""}</body></html>`;

  const fit = () => {
    const frame = ref.current;
    const body = frame?.contentDocument?.body;
    if (body) frame.style.height = `${Math.min(body.scrollHeight + 16, 2400)}px`;
  };

  return (
    <iframe
      ref={ref}
      title="Preview"
      sandbox="allow-same-origin allow-popups"
      srcDoc={doc}
      onLoad={fit}
      className={`block min-h-24 w-full rounded-xl border border-sky-line bg-white ${className}`}
    />
  );
}
