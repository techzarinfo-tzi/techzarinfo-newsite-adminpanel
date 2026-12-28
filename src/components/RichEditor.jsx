import { useEffect, useRef, useState } from "react";
import { input } from "../ui.js";
import { stripActiveContent } from "../format.js";

// A small WYSIWYG editor for blog and career bodies, with an "HTML" mode for editing the
// markup directly. `value`/`onChange` are HTML strings.
const TOOLS = [
  { cmd: "formatBlock", arg: "P", label: "P", title: "Paragraph" },
  { cmd: "formatBlock", arg: "H2", label: "H2", title: "Heading 2" },
  { cmd: "formatBlock", arg: "H3", label: "H3", title: "Heading 3" },
  { cmd: "bold", label: "B", title: "Bold", className: "font-bold" },
  { cmd: "italic", label: "I", title: "Italic", className: "italic" },
  { cmd: "underline", label: "U", title: "Underline", className: "underline" },
  { cmd: "insertUnorderedList", label: "• List", title: "Bulleted list" },
  { cmd: "insertOrderedList", label: "1. List", title: "Numbered list" },
  { cmd: "link", label: "Link", title: "Add link" },
  { cmd: "unlink", label: "Unlink", title: "Remove link" },
  { cmd: "removeFormat", label: "Clear", title: "Clear formatting" },
];

export default function RichEditor({ id, value, onChange, minHeight = 320 }) {
  const ref = useRef(null);
  const [source, setSource] = useState(false);

  // Only push outside changes into the editor, so typing doesn't move the caret
  useEffect(() => {
    const el = ref.current;
    if (el && !source && el.innerHTML !== value) el.innerHTML = stripActiveContent(value);
  }, [value, source]);

  const exec = (tool) => {
    ref.current?.focus();
    if (tool.cmd === "link") {
      const url = window.prompt("Link URL (https://…)");
      if (!url) return;
      document.execCommand("createLink", false, url);
    } else {
      document.execCommand(tool.cmd, false, tool.arg);
    }
    onChange(ref.current.innerHTML);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-sky-line bg-white focus-within:border-brand/60 focus-within:ring-4 focus-within:ring-brand/15">
      <div className="flex flex-wrap items-center gap-1 border-b border-sky-line bg-sky-tint px-2 py-1.5" role="toolbar">
        {TOOLS.map((t) => (
          <button
            key={t.label}
            type="button"
            title={t.title}
            disabled={source}
            // Keep the selection in the editor
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec(t)}
            className={`rounded-lg px-2.5 py-1 text-sm text-navy hover:bg-sky-soft disabled:opacity-40 ${t.className || "font-semibold"}`}
          >
            {t.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setSource((s) => !s)}
          className={`ml-auto rounded-lg px-2.5 py-1 font-mono text-xs font-semibold ${source ? "bg-navy text-white" : "text-navy hover:bg-sky-soft"}`}
          aria-pressed={source}
        >
          &lt;/&gt; HTML
        </button>
      </div>

      {source ? (
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          style={{ minHeight }}
          className={`${input} block rounded-none border-0 font-mono text-xs leading-relaxed focus:ring-0`}
        />
      ) : (
        <div
          id={id}
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          onInput={(e) => onChange(e.currentTarget.innerHTML)}
          style={{ minHeight }}
          className="prose-editor max-h-[70vh] overflow-y-auto px-4 py-3 text-[15px] leading-relaxed text-navy outline-none"
        />
      )}
    </div>
  );
}
