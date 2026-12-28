import { useMemo, useState } from "react";
import { createCareer, deleteCareer, listCareers, updateCareer } from "../api.js";
import { SITE_URL, decodeHtml, encodeHtml, formatDate, htmlToText } from "../format.js";
import { btnGhost, btnPrimary, input } from "../ui.js";
import { useAction, useApi } from "../useApi.js";
import {
  ConfirmDelete,
  CountBadge,
  ErrorBox,
  Field,
  HtmlPreview,
  Modal,
  PageHeader,
  SearchInput,
  SuccessBox,
  Table,
  rowDelete,
  rowEdit,
} from "../components/Common.jsx";
import RichEditor from "../components/RichEditor.jsx";

export default function Careers() {
  const { data, error, loading, reload, setData } = useApi(listCareers, "careers");
  const careers = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return careers.filter((c) => !q || c.title?.toLowerCase().includes(q) || htmlToText(decodeHtml(c.message)).toLowerCase().includes(q));
  }, [careers, search]);

  // `editing` is null (closed), {} (new) or a career
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const del = useAction();

  const confirmDelete = async () => {
    try {
      await del.run(() => deleteCareer(deleting._id));
    } catch {
      return;
    }
    setData((list) => list.filter((c) => c._id !== deleting._id));
    setNotice("Job opening deleted.");
    setDeleting(null);
  };

  const onSaved = (isNew) => {
    setEditing(null);
    setNotice(isNew ? "Job opening published." : "Job opening updated.");
    reload();
  };

  const empty = !data && loading ? "Loading…" : data && filtered.length === 0 ? (search ? "No job openings match your search." : "No job openings yet.") : "";

  return (
    <section>
      <PageHeader title="Job Openings" description={`Positions listed on the website's Careers page.`}>
        {data && <CountBadge count={filtered.length} noun="opening" filtered={!!search} />}
        <a href={`${SITE_URL}/careers`} target="_blank" rel="noopener noreferrer" className={btnGhost}>
          Careers page ↗
        </a>
        <button type="button" className={btnPrimary} onClick={() => { setNotice(""); setEditing({}); }}>
          + New opening
        </button>
      </PageHeader>

      <SuccessBox className="mb-5">{notice}</SuccessBox>
      <div className="mb-5">
        <SearchInput value={search} onChange={setSearch} placeholder="Search job title or description…" />
      </div>
      <ErrorBox className="mb-5">{error}</ErrorBox>

      <Table head={["Job title", "Description", "Posted", "Updated", ""]} empty={empty}>
        {filtered.map((c) => (
          <tr key={c._id} className="align-top transition-colors hover:bg-sky-tint/70">
            <td className="px-5 py-4">
              <button type="button" onClick={() => setViewing(c)} className="text-left font-semibold text-navy hover:text-brand hover:underline">
                {c.title}
              </button>
            </td>
            <td className="max-w-md px-5 py-4 text-sm text-navy/70">
              <span className="line-clamp-2">{htmlToText(decodeHtml(c.message)) || "—"}</span>
            </td>
            <td className="px-5 py-4 text-sm whitespace-nowrap text-muted">{formatDate(c.createdAt)}</td>
            <td className="px-5 py-4 text-sm whitespace-nowrap text-muted">{formatDate(c.updatedAt)}</td>
            <td className="px-5 py-3 text-right whitespace-nowrap">
              <button type="button" className={rowEdit} onClick={() => { setNotice(""); setEditing(c); }}>
                Edit
              </button>
              <button type="button" className={rowDelete} onClick={() => { del.setError(""); setDeleting(c); }}>
                Delete
              </button>
            </td>
          </tr>
        ))}
      </Table>

      <Modal open={!!viewing} onClose={() => setViewing(null)} title={viewing?.title} wide>
        {viewing && (
          <>
            <p className="mb-3 text-sm text-muted">Posted {formatDate(viewing.createdAt)}</p>
            <HtmlPreview html={decodeHtml(viewing.message)} />
            <div className="mt-5 flex justify-end">
              <button type="button" className={btnGhost} onClick={() => { setEditing(viewing); setViewing(null); }}>
                Edit
              </button>
            </div>
          </>
        )}
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?._id ? "Edit job opening" : "New job opening"} wide>
        {editing && <CareerForm key={editing._id || "new"} career={editing} onCancel={() => setEditing(null)} onSaved={onSaved} />}
      </Modal>

      <ConfirmDelete
        target={deleting}
        label={deleting?.title}
        busy={del.busy}
        error={del.error}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </section>
  );
}

function CareerForm({ career, onCancel, onSaved }) {
  const isNew = !career._id;
  const [title, setTitle] = useState(career.title || "");
  const [message, setMessage] = useState(decodeHtml(career.message));
  const [experience, setExperience] = useState(career.experience || "");
  const [workMode, setWorkMode] = useState(career.workMode || "");
  const [employmentType, setEmploymentType] = useState(career.employmentType || "");
  const save = useAction();

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!htmlToText(message)) return save.setError("The job description is empty.");
    const fields = {
      title: title.trim(),
      message: encodeHtml(message),
      experience: experience.trim(),
      workMode: workMode.trim(),
      employmentType: employmentType.trim(),
    };
    try {
      await save.run(() => (isNew ? createCareer(fields) : updateCareer(career._id, fields)));
    } catch {
      return;
    }
    onSaved(isNew);
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Job title" htmlFor="career-title" hint="At least 6 characters.">
        <input id="career-title" className={input} required minLength={6} maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      {/* Optional tags shown on the job card on the website; type freely or pick a suggestion */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Experience" htmlFor="career-experience" hint="Optional, e.g. 1-3 yrs">
          <input id="career-experience" className={input} maxLength={40} list="career-experience-options" value={experience} onChange={(e) => setExperience(e.target.value)} />
        </Field>
        <Field label="Work mode" htmlFor="career-work-mode" hint="Optional">
          <input id="career-work-mode" className={input} maxLength={40} list="career-work-mode-options" value={workMode} onChange={(e) => setWorkMode(e.target.value)} />
        </Field>
        <Field label="Employment type" htmlFor="career-employment-type" hint="Optional">
          <input id="career-employment-type" className={input} maxLength={40} list="career-employment-type-options" value={employmentType} onChange={(e) => setEmploymentType(e.target.value)} />
        </Field>
        <datalist id="career-experience-options">
          {["Fresher", "0-1 yrs", "1-3 yrs", "2-4 yrs", "3+ yrs", "5+ yrs"].map((v) => <option key={v} value={v} />)}
        </datalist>
        <datalist id="career-work-mode-options">
          {["On-site", "Remote", "Hybrid"].map((v) => <option key={v} value={v} />)}
        </datalist>
        <datalist id="career-employment-type-options">
          {["Full Time", "Part Time", "Contract", "Internship"].map((v) => <option key={v} value={v} />)}
        </datalist>
      </div>
      <p className="-mt-2 text-xs text-muted">
        The website card shows the job title, the first lines of the description as a summary, and these tags.
      </p>
      <Field label="Description" htmlFor="career-message">
        <RichEditor id="career-message" value={message} onChange={setMessage} minHeight={260} />
      </Field>
      <ErrorBox>{save.error}</ErrorBox>
      <div className="flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onCancel} disabled={save.busy}>
          Cancel
        </button>
        <button type="submit" className={btnPrimary} disabled={save.busy}>
          {save.busy ? "Saving…" : isNew ? "Publish" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
