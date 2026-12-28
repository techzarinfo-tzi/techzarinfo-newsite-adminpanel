import { useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { deletePost, listPosts, uploadUrl } from "../api.js";
import { SITE_URL, formatDate, postType } from "../format.js";
import { btnPrimary, input } from "../ui.js";
import { useAction, useApi } from "../useApi.js";
import {
  ConfirmDelete,
  CountBadge,
  ErrorBox,
  PageHeader,
  Pagination,
  SearchInput,
  SuccessBox,
  Table,
  rowDelete,
  rowEdit,
} from "../components/Common.jsx";

const PAGE_SIZE = 20;

export default function Posts() {
  const location = useLocation();
  const { data, error, loading, setData } = useApi(listPosts, "posts");
  const posts = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const [params, setParams] = useSearchParams();
  const search = params.get("search") || "";
  const type = params.get("type") || "";
  const set = (next) => {
    const p = new URLSearchParams(params);
    Object.entries({ page: "", ...next }).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    setParams(p, { replace: true });
  };

  const types = useMemo(() => [...new Set(posts.map(postType).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [posts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter(
      (p) =>
        (!type || postType(p) === type) &&
        (!q || [p.title, p.slug, p.meta_title, p.keywords].some((v) => String(v ?? "").toLowerCase().includes(q)))
    );
  }, [posts, search, type]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(params.get("page")) || 1), pages);
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const isFiltered = !!(search || type);

  const [deleting, setDeleting] = useState(null);
  const del = useAction();
  const confirmDelete = async () => {
    try {
      await del.run(() => deletePost(deleting._id));
    } catch {
      return;
    }
    setData((list) => list.filter((p) => p._id !== deleting._id));
    setDeleting(null);
  };

  const empty = !data && loading ? "Loading…" : data && filtered.length === 0 ? (isFiltered ? "No posts match your filters." : "No blog posts yet.") : "";

  return (
    <section>
      <PageHeader title="Blog Posts" description="Articles published on the website's blog.">
        {data && <CountBadge count={filtered.length} noun="post" filtered={isFiltered} />}
        <Link to="/posts/new" className={btnPrimary}>
          + New post
        </Link>
      </PageHeader>

      <SuccessBox className="mb-5">{location.state?.saved}</SuccessBox>

      <div className="mb-5 flex flex-col gap-2 sm:flex-row">
        <SearchInput value={search} onChange={(v) => set({ search: v })} placeholder="Search title, slug, keywords…" />
        <select className={`${input} sm:max-w-64`} value={type} onChange={(e) => set({ type: e.target.value })} aria-label="Category">
          <option value="">All categories</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <ErrorBox className="mb-5">{error}</ErrorBox>

      <Table head={["Post", "Category", "Published", "Updated", ""]} empty={empty}>
        {visible.map((p) => (
          <tr key={p._id} className="align-top transition-colors hover:bg-sky-tint/70">
            <td className="px-5 py-3">
              <div className="flex min-w-72 items-start gap-3">
                <img
                  src={uploadUrl(p.image)}
                  alt=""
                  loading="lazy"
                  className="h-12 w-20 shrink-0 rounded-lg border border-sky-line bg-sky-tint object-cover"
                />
                <div className="min-w-0">
                  <Link to={`/posts/${p._id}`} className="line-clamp-2 font-semibold text-navy capitalize hover:text-brand hover:underline">
                    {p.title}
                  </Link>
                  <a
                    href={`${SITE_URL}/blogs/${p.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-0.5 block truncate text-xs text-muted hover:text-brand"
                  >
                    /blogs/{p.slug} ↗
                  </a>
                </div>
              </div>
            </td>
            <td className="px-5 py-4 text-sm whitespace-nowrap">
              {postType(p) ? <span className="rounded-full bg-sky-soft px-2.5 py-0.5 font-semibold text-brand">{postType(p)}</span> : <span className="text-muted">—</span>}
            </td>
            <td className="px-5 py-4 text-sm whitespace-nowrap text-muted">{formatDate(p.createdAt)}</td>
            <td className="px-5 py-4 text-sm whitespace-nowrap text-muted">{formatDate(p.updatedAt)}</td>
            <td className="px-5 py-3 text-right whitespace-nowrap">
              <Link to={`/posts/${p._id}`} className={rowEdit}>
                Edit
              </Link>
              <button type="button" className={rowDelete} onClick={() => { del.setError(""); setDeleting(p); }}>
                Delete
              </button>
            </td>
          </tr>
        ))}
      </Table>

      <Pagination page={page} pages={pages} onPage={(p) => set({ search, type, page: p > 1 ? String(p) : "" })} />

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
