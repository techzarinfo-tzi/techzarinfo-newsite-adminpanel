import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { createPost, getPost, listPosts, updatePost, uploadUrl } from "../api.js";
import { SITE_URL, decodeHtml, encodeHtml, htmlToText, postType, slugify } from "../format.js";
import { btnGhost, btnPrimary, card, input } from "../ui.js";
import { useAction, useApi } from "../useApi.js";
import { ErrorBox, Field } from "../components/Common.jsx";
import RichEditor from "../components/RichEditor.jsx";

const EMPTY = { title: "", slug: "", type: "", meta_title: "", meta_description: "", keywords: "", schema: "", message: "" };
const IMAGE_TYPES = "image/jpeg,image/png,image/webp,image/gif";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// Create (/posts/new) and edit (/posts/:id) a blog post
export default function PostForm() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();

  const existing = useApi(() => (isNew ? Promise.resolve(null) : getPost(id)), id || "new");
  // Category suggestions come from the posts already published
  const all = useApi(listPosts, "posts");
  const types = useMemo(
    () => [...new Set((Array.isArray(all.data) ? all.data : []).map(postType).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [all.data]
  );

  const [values, setValues] = useState(EMPTY);
  const [loadedId, setLoadedId] = useState(null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [image, setImage] = useState(null);
  const [imageError, setImageError] = useState("");
  const save = useAction();

  // Fill the form once the post has loaded
  if (!isNew && existing.data && loadedId !== id) {
    const p = existing.data;
    setLoadedId(id);
    setValues({
      title: p.title || "",
      slug: p.slug || "",
      type: postType(p),
      meta_title: p.meta_title || "",
      meta_description: p.meta_description || "",
      keywords: p.keywords || "",
      schema: p.schema || "",
      message: decodeHtml(p.message),
    });
  }

  const preview = useMemo(() => (image ? URL.createObjectURL(image) : ""), [image]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const change = (key) => (e) => {
    const value = e.target.value;
    setValues((v) => ({
      ...v,
      [key]: value,
      // The slug follows the title until it's edited by hand
      ...(key === "title" && !slugTouched ? { slug: slugify(value) } : {}),
    }));
    if (key === "slug") setSlugTouched(true);
  };

  const pickImage = (e) => {
    const file = e.target.files?.[0];
    setImageError("");
    if (!file) return setImage(null);
    if (!IMAGE_TYPES.split(",").includes(file.type)) {
      e.target.value = "";
      return setImageError("Only JPG, PNG, WEBP or GIF images are allowed.");
    }
    if (file.size > MAX_IMAGE_BYTES) {
      e.target.value = "";
      return setImageError("Image must be 5 MB or smaller.");
    }
    setImage(file);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (isNew && !image) return setImageError("A featured image is required.");
    if (!htmlToText(values.message) && !/<img/i.test(values.message)) return save.setError("The post body is empty.");

    const fields = { ...values, message: encodeHtml(values.message), image: image || undefined };
    try {
      await save.run(() => (isNew ? createPost(fields) : updatePost(id, fields)));
    } catch {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    navigate("/posts", { state: { saved: isNew ? "Post published." : "Post updated." } });
  };

  if (!isNew && !existing.data) {
    return (
      <section>
        <BackLink />
        {existing.error ? <ErrorBox>{existing.error}</ErrorBox> : <p className="text-muted">Loading…</p>}
      </section>
    );
  }

  const currentImage = preview || (!isNew && uploadUrl(existing.data?.image));

  return (
    <section>
      <BackLink />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">{isNew ? "New blog post" : "Edit blog post"}</h1>
        {!isNew && (
          <a href={`${SITE_URL}/blogs/${existing.data.slug}`} target="_blank" rel="noopener noreferrer" className={btnGhost}>
            View on website ↗
          </a>
        )}
      </div>

      <ErrorBox className="mb-5">{save.error}</ErrorBox>

      <form onSubmit={onSubmit} className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <div className={`${card} flex flex-col gap-4 p-5`}>
            <Field label="Title" htmlFor="title" hint="At least 6 characters. Saved in lowercase, as all existing posts are.">
              <input id="title" className={input} required minLength={6} maxLength={300} value={values.title} onChange={change("title")} />
            </Field>
            <Field label="Slug" htmlFor="slug" hint={`URL: ${SITE_URL}/blogs/${values.slug || "…"}`}>
              <input
                id="slug"
                className={`${input} font-mono text-sm`}
                required
                maxLength={200}
                pattern="[^\s/?#]+"
                title="No spaces, / ? or #"
                value={values.slug}
                onChange={change("slug")}
              />
            </Field>
          </div>

          <div className={`${card} p-5`}>
            <Field label="Body" htmlFor="message">
              <RichEditor id="message" value={values.message} onChange={(html) => setValues((v) => ({ ...v, message: html }))} minHeight={420} />
            </Field>
          </div>

          <div className={`${card} flex flex-col gap-4 p-5`}>
            <h2 className="font-bold text-navy">SEO</h2>
            <Field label="Meta title" htmlFor="meta_title">
              <input id="meta_title" className={input} required maxLength={300} value={values.meta_title} onChange={change("meta_title")} />
            </Field>
            <Field label="Meta description" htmlFor="meta_description" hint={`${values.meta_description.length} characters (search engines show about 155)`}>
              <textarea id="meta_description" className={input} rows={3} required maxLength={1000} value={values.meta_description} onChange={change("meta_description")} />
            </Field>
            <Field label="Keywords" htmlFor="keywords" hint="Comma-separated. Must be unique to this post.">
              <textarea id="keywords" className={input} rows={2} required maxLength={1000} value={values.keywords} onChange={change("keywords")} />
            </Field>
            <Field label="Schema (JSON-LD)" htmlFor="schema" hint={'Optional. The full <script type="application/ld+json"> block.'}>
              <textarea id="schema" className={`${input} font-mono text-xs`} rows={8} maxLength={50000} spellCheck={false} value={values.schema} onChange={change("schema")} />
            </Field>
          </div>
        </div>

        <aside className="flex flex-col gap-5 xl:sticky xl:top-6 xl:self-start">
          <div className={`${card} flex flex-col gap-4 p-5`}>
            <Field label="Category" htmlFor="type" hint="Pick one or type a new one.">
              <input id="type" className={input} list="post-types" required maxLength={100} value={values.type} onChange={change("type")} />
              <datalist id="post-types">
                {types.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </Field>

            <Field label="Featured image" htmlFor="image" hint={isNew ? "JPG, PNG, WEBP or GIF, up to 5 MB." : "Leave empty to keep the current image."}>
              {currentImage && <img src={currentImage} alt="" className="mb-2 aspect-video w-full rounded-xl border border-sky-line object-cover" />}
              <input
                id="image"
                type="file"
                accept={IMAGE_TYPES}
                onChange={pickImage}
                className="block w-full text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-sky-soft file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand hover:file:bg-sky-mid"
              />
              <ErrorBox className="mt-2">{imageError}</ErrorBox>
            </Field>
          </div>

          <div className="flex gap-2">
            <button type="submit" className={`${btnPrimary} flex-1`} disabled={save.busy}>
              {save.busy ? "Saving…" : isNew ? "Publish post" : "Save changes"}
            </button>
            <Link to="/posts" className={btnGhost}>
              Cancel
            </Link>
          </div>
        </aside>
      </form>
    </section>
  );
}

function BackLink() {
  return (
    <Link to="/posts" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-hover hover:text-navy">
      ← All blog posts
    </Link>
  );
}
