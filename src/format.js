export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : "—";

// Short label for a visitor's anonymous ID (a UUID); older chats have none
export const visitorLabel = (visitorId) => (visitorId ? `#${visitorId.slice(0, 8)}` : "—");

// Assistant answer outcomes saved by the chatbot (answered needs no label)
export const STATUS_LABELS = {
  refused: "Declined",
  cut_off: "Cut off",
  failed: "Failed",
  stopped: "Visitor closed chat",
};

// Blog and career bodies are stored as JSON-encoded HTML strings ("\"<p>…</p>\""), which is
// what the website decodes. Older/plain values are used as they are.
export const decodeHtml = (stored) => {
  if (typeof stored !== "string") return "";
  const text = stored.trim();
  if (text.startsWith('"') && text.endsWith('"')) {
    try {
      const value = JSON.parse(text);
      if (typeof value === "string") return value;
    } catch {
      /* not JSON: use as is */
    }
  }
  return stored;
};

export const encodeHtml = (html) => JSON.stringify(html);

// Removes what could run code when HTML is put into the live editor: inline event handlers
// (onerror=…) and javascript: URLs. (<script> tags never run when set through innerHTML.)
export const stripActiveContent = (html) => {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  doc.body.querySelectorAll("*").forEach((el) => {
    [...el.attributes].forEach(({ name, value }) => {
      if (/^on/i.test(name) || (/^(href|src|action|formaction|xlink:href)$/i.test(name) && /^\s*javascript:/i.test(value))) {
        el.removeAttribute(name);
      }
    });
  });
  return doc.body.innerHTML;
};

// Plain-text preview of an HTML body
export const htmlToText = (html) => {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
};

export const slugify = (text) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Downloads rows as a CSV file (opens in Excel)
export function downloadCsv(filename, columns, rows) {
  const cell = (value) => {
    let text = value == null ? "" : String(value);
    // Stop spreadsheet apps from running a cell as a formula
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const lines = [columns.map((c) => cell(c.label)), ...rows.map((r) => columns.map((c) => cell(c.value(r))))];
  const blob = new Blob(["﻿" + lines.map((l) => l.join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const SITE_URL = (import.meta.env.VITE_SITE_URL || "https://www.techzarinfo.com").replace(/\/$/, "");

// A blog post's category; some stored categories end in a stray line break
export const postType = (post) => (post.type || "").trim();
