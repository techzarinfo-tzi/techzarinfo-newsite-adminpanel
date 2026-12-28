import { useEffect, useMemo, useState } from "react";
import { createCulturePhotos, deleteCulturePhoto, listCulturePhotos, updateCulturePhoto, uploadUrl } from "../api.js";
import { SITE_URL, formatDate } from "../format.js";
import { btnGhost, btnPrimary, card, input } from "../ui.js";
import { useAction, useApi } from "../useApi.js";
import { ConfirmDelete, CountBadge, ErrorBox, Field, Modal, PageHeader, SearchInput, SuccessBox, rowDelete, rowEdit } from "../components/Common.jsx";

const IMAGE_TYPES = "image/jpeg,image/png,image/webp,image/gif";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
// Same as the backend's batch limit (middleware/upload.js MAX_BATCH_FILES)
const MAX_FILES = 20;

// The titles of the website's own Culture photos (the frontend's public/culture folders, see its
// lib/culture.js). Offered with the titles already used here, so new photos can join them.
const SITE_TITLES = [
  "Awards & Recognition",
  "Office Inauguration",
  "Festival Celebration",
  "Birthday Celebrations",
  "When TZI Team Gathers Out",
];

const titleKey = (t) => t.trim().toLowerCase().replace(/\s+/g, " ");

// Photos on the website's Culture page (/culture), grouped there under their title (the photo's
// "album"; one heading each, together with the site's own photos of that title), newest first.
// Photos without a title aren't shown on the site. Drafts stay here until published.
export default function Culture() {
  const { data, error, loading, reload, setData } = useApi(listCulturePhotos, "culture");
  const photos = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState("all"); // all | published | draft
  const [titleFilter, setTitleFilter] = useState(""); // "" = all titles, "-" = no title
  const [notice, setNotice] = useState("");

  // Every title: the site's, then any other already used here (first spelling wins)
  const titles = useMemo(() => {
    const seen = new Map();
    for (const t of [...SITE_TITLES, ...photos.map((p) => (p.album || "").trim()).filter(Boolean)]) {
      if (!seen.has(titleKey(t))) seen.set(titleKey(t), t);
    }
    return [...seen.values()];
  }, [photos]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return photos.filter((p) => {
      if (show !== "all" && (show === "published") !== !!p.published) return false;
      if (titleFilter === "-" && (p.album || "").trim()) return false;
      if (titleFilter && titleFilter !== "-" && titleKey(p.album || "") !== titleKey(titleFilter)) return false;
      return !q || `${p.title ?? ""} ${p.album ?? ""}`.toLowerCase().includes(q);
    });
  }, [photos, search, show, titleFilter]);

  // `editing` is null (closed), {} (new) or a photo
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const del = useAction();
  const toggle = useAction();

  const confirmDelete = async () => {
    try {
      await del.run(() => deleteCulturePhoto(deleting._id));
    } catch {
      return;
    }
    setData((list) => list.filter((p) => p._id !== deleting._id));
    setNotice("Photo deleted.");
    setDeleting(null);
  };

  // Publish / unpublish straight from the grid (the title is left as it is)
  const setPublished = async (photo, published) => {
    try {
      await toggle.run(() => updateCulturePhoto(photo._id, { title: photo.title, published: String(published) }));
    } catch {
      return;
    }
    setData((list) => list.map((p) => (p._id === photo._id ? { ...p, published } : p)));
    setNotice(published ? "Photo published to the Culture page." : "Photo moved to drafts.");
  };

  const onSaved = (message) => {
    setEditing(null);
    setNotice(message);
    reload();
  };

  const isFiltered = !!(search || show !== "all" || titleFilter);
  const empty =
    !data && loading ? "Loading…" : data && filtered.length === 0 ? (isFiltered ? "No photos match your filters." : "No photos yet. Add the first ones.") : "";

  return (
    <section>
      <PageHeader title="Culture Photos" description="Photos shown on the website's Culture page, under their titles.">
        {data && <CountBadge count={filtered.length} noun="photo" filtered={isFiltered} />}
        <a href={`${SITE_URL}/culture`} target="_blank" rel="noopener noreferrer" className={btnGhost}>
          View page ↗
        </a>
        <button type="button" className={btnPrimary} onClick={() => setEditing({})}>
          + Add photos
        </button>
      </PageHeader>

      <SuccessBox className="mb-5">{notice}</SuccessBox>

      <div className="mb-5 flex flex-col gap-2 sm:flex-row">
        <SearchInput value={search} onChange={setSearch} placeholder="Search titles and descriptions…" />
        <select className={`${input} sm:max-w-64`} value={titleFilter} onChange={(e) => setTitleFilter(e.target.value)} aria-label="Title">
          <option value="">All titles</option>
          {titles.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
          <option value="-">No title (not shown)</option>
        </select>
        <select className={`${input} sm:max-w-48`} value={show} onChange={(e) => setShow(e.target.value)} aria-label="Status">
          <option value="all">All photos</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
        </select>
      </div>

      <ErrorBox className="mb-5">{error || toggle.error}</ErrorBox>

      {empty ? (
        <p className={`${card} px-5 py-10 text-center text-muted`}>{empty}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((p) => (
            <li key={p._id} className={`${card} flex flex-col overflow-hidden`}>
              <div className="relative">
                <img src={uploadUrl(p.image)} alt="" loading="lazy" className={`aspect-[4/5] w-full bg-sky-tint object-cover ${p.published ? "" : "opacity-60"}`} />
                <span
                  className={`absolute top-3 left-3 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    p.published ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {p.published ? "Published" : "Draft"}
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-1 p-4">
                {p.album ? (
                  <p className="font-semibold text-navy">{p.album}</p>
                ) : (
                  <p className="text-sm font-semibold text-amber-700">No title – not shown on the website</p>
                )}
                <p className="line-clamp-2 text-sm text-navy/70">{p.title}</p>
                <p className="text-xs text-muted">Added {formatDate(p.createdAt)}</p>
                <div className="mt-auto flex flex-wrap items-center gap-1 pt-3">
                  <button type="button" className={rowEdit} onClick={() => setEditing(p)}>
                    Edit
                  </button>
                  <button type="button" className={rowEdit} disabled={toggle.busy} onClick={() => setPublished(p, !p.published)}>
                    {p.published ? "Unpublish" : "Publish"}
                  </button>
                  <button type="button" className={`${rowDelete} ml-auto`} onClick={() => { del.setError(""); setDeleting(p); }}>
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?._id ? "Edit photo" : "Add photos"} wide={!editing?._id}>
        {editing && (
          <PhotoForm key={editing._id || "new"} photo={editing} titles={titles} onSaved={onSaved} onCancel={() => setEditing(null)} />
        )}
      </Modal>

      <ConfirmDelete
        target={deleting}
        label={deleting?.album ? `${deleting.album}: ${deleting.title}` : deleting?.title}
        busy={del.busy}
        error={del.error}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </section>
  );
}

// The title a photo goes under: pick an existing one, or create a new one. A new title that matches
// an existing one (ignoring case and spacing) uses the existing title, so it never splits in two.
function TitlePicker({ titles, mode, setMode, existing, setExisting, created, setCreated }) {
  const match = created.trim() && titles.find((t) => titleKey(t) === titleKey(created));
  return (
    <fieldset>
      <legend className="mb-1.5 block text-sm font-semibold text-navy">Title</legend>
      <p className="mb-3 text-xs text-muted">The heading the photos appear under on the Culture page.</p>
      <div className="mb-3 flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-sm font-semibold text-navy">
          <input type="radio" name="title-mode" className="size-4 accent-brand" checked={mode === "existing"} onChange={() => setMode("existing")} />
          Select an existing title
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold text-navy">
          <input type="radio" name="title-mode" className="size-4 accent-brand" checked={mode === "new"} onChange={() => setMode("new")} />
          Create a new title
        </label>
      </div>
      {mode === "existing" ? (
        <select
          className={input}
          value={existing}
          onChange={(e) => setExisting(e.target.value)}
          required
          aria-label="Existing title"
        >
          <option value="">Select a title…</option>
          {titles.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      ) : (
        <>
          <input
            className={input}
            value={created}
            onChange={(e) => setCreated(e.target.value)}
            maxLength={100}
            placeholder="e.g. Diwali Celebration 2025"
            required
            aria-label="New title"
          />
          {match && <p className="mt-1.5 text-xs text-muted">“{match}” already exists, so the photos will be added under it.</p>}
        </>
      )}
    </fieldset>
  );
}

const imageProblem = (file) => {
  if (!IMAGE_TYPES.split(",").includes(file.type)) return `${file.name}: only JPG, PNG, WEBP or GIF images are allowed.`;
  if (file.size > MAX_IMAGE_BYTES) return `${file.name}: must be 5 MB or smaller.`;
  return "";
};

function PhotoForm({ photo, titles, onSaved, onCancel }) {
  const isNew = !photo._id;
  const currentTitle = (photo.album || "").trim();
  const [mode, setMode] = useState(isNew && !titles.length ? "new" : "existing");
  const [existing, setExisting] = useState(currentTitle ? titles.find((t) => titleKey(t) === titleKey(currentTitle)) || currentTitle : "");
  const [created, setCreated] = useState("");
  const [description, setDescription] = useState(photo.title || "");
  const [published, setPublished] = useState(isNew ? true : !!photo.published);
  // New: several images; edit: an optional replacement for the one image
  const [files, setFiles] = useState([]);
  const [fileError, setFileError] = useState("");
  const save = useAction();

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const chosenTitle = (() => {
    if (mode === "existing") return existing;
    const typed = created.trim().replace(/\s+/g, " ");
    return titles.find((t) => titleKey(t) === titleKey(typed)) || typed;
  })();

  const pickFiles = (e) => {
    const picked = [...(e.target.files || [])];
    e.target.value = "";
    if (!picked.length) return;
    const problems = picked.map(imageProblem).filter(Boolean);
    const ok = picked.filter((f) => !imageProblem(f));
    if (!isNew) {
      setFileError(problems[0] || "");
      if (ok[0]) setFiles([ok[0]]);
      return;
    }
    const next = [...files, ...ok];
    const over = next.length > MAX_FILES;
    setFiles(next.slice(0, MAX_FILES));
    setFileError([...problems, over ? `Up to ${MAX_FILES} photos at a time; the extra ones were left out.` : ""].filter(Boolean).join(" "));
  };

  const removeFile = (i) => setFiles((list) => list.filter((_, j) => j !== i));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!chosenTitle) return;
    if (isNew && !files.length) return setFileError("Choose at least one photo to upload.");
    try {
      if (isNew) {
        await save.run(() =>
          createCulturePhotos({ album: chosenTitle, title: description.trim() || undefined, published: String(published) }, files)
        );
      } else {
        await save.run(() =>
          updateCulturePhoto(photo._id, { title: description, album: chosenTitle, published: String(published), image: files[0] })
        );
      }
    } catch {
      return;
    }
    const count = `${files.length} ${files.length === 1 ? "photo" : "photos"}`;
    onSaved(
      isNew
        ? published
          ? `${count} published under “${chosenTitle}”.`
          : `${count} saved as drafts under “${chosenTitle}”.`
        : "Photo updated."
    );
  };

  const currentImage = !isNew && (previews[0] || uploadUrl(photo.image));

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <ErrorBox>{save.error}</ErrorBox>

      <TitlePicker
        titles={titles}
        mode={mode}
        setMode={setMode}
        existing={existing}
        setExisting={setExisting}
        created={created}
        setCreated={setCreated}
      />

      {isNew ? (
        <Field label="Photos" htmlFor="culture-images" hint={`JPG, PNG, WEBP or GIF, up to 5 MB each, ${MAX_FILES} at a time. Portrait photos suit the gallery best.`}>
          <input
            id="culture-images"
            type="file"
            multiple
            accept={IMAGE_TYPES}
            onChange={pickFiles}
            className="block w-full text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-sky-soft file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand hover:file:bg-sky-mid"
          />
          {files.length > 0 && (
            <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {files.map((f, i) => (
                <li key={`${f.name}-${f.size}-${f.lastModified}`} className="relative">
                  <img src={previews[i]} alt="" className="aspect-square w-full rounded-lg border border-sky-line object-cover" />
                  <button
                    type="button"
                    onClick={() => removeFile(i)}
                    className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-white/90 text-sm font-bold text-navy shadow hover:bg-white"
                    aria-label={`Remove ${f.name}`}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ErrorBox className="mt-2">{fileError}</ErrorBox>
        </Field>
      ) : (
        <Field label="Photo" htmlFor="culture-image" hint="Leave empty to keep the current photo.">
          {currentImage && <img src={currentImage} alt="" className="mb-2 max-h-64 w-full rounded-xl border border-sky-line bg-sky-tint object-contain" />}
          <input
            id="culture-image"
            type="file"
            accept={IMAGE_TYPES}
            onChange={pickFiles}
            className="block w-full text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-sky-soft file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand hover:file:bg-sky-mid"
          />
          <ErrorBox className="mt-2">{fileError}</ErrorBox>
        </Field>
      )}

      <Field
        label={isNew ? "Description (optional)" : "Description"}
        htmlFor="culture-description"
        hint={isNew ? "Describes the photos for screen readers (alt text). Leave empty to use the title." : "Describes the photo for screen readers (alt text)."}
      >
        <input
          id="culture-description"
          className={input}
          required={!isNew}
          maxLength={200}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>

      <label className="flex items-center gap-2.5 text-sm font-semibold text-navy">
        <input type="checkbox" className="size-4 accent-brand" checked={published} onChange={(e) => setPublished(e.target.checked)} />
        Published on the Culture page
      </label>

      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onCancel} disabled={save.busy}>
          Cancel
        </button>
        <button type="submit" className={btnPrimary} disabled={save.busy}>
          {save.busy
            ? isNew
              ? `Uploading ${files.length} ${files.length === 1 ? "photo" : "photos"}…`
              : "Saving…"
            : isNew
              ? `${published ? "Publish" : "Save"} ${files.length || ""} ${files.length === 1 ? "photo" : "photos"}`.replace(/\s+/g, " ")
              : "Save changes"}
        </button>
      </div>
    </form>
  );
}
