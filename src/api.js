// In development, Vite forwards /api to VITE_API_URL (see vite.config.js); a production build
// calls the backend directly.
const API_URL = import.meta.env.DEV
  ? "/api"
  : (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const TOKEN_KEY = "adminToken";

// The backend hands out "Bearer/<token>" and accepts it back as-is.
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export class AuthError extends Error {}

// Uploaded blog images are stored by file name and served from /uploads
export const uploadUrl = (file) =>
  !file ? "" : /^https?:\/\//.test(file) ? file : `${API_URL}/uploads/${encodeURIComponent(file)}`;

// The current backend answers 401 for a missing/expired token; the older deployed one answers
// 400 "Token Wrong!" / "Bad request!", so both mean "sign in again".
const isAuthFailure = (res, data) =>
  res.status === 401 ||
  (res.status === 400 && getToken() && /^(token wrong!?|bad request!?)$/i.test(data.message || ""));

async function request(path, options = {}) {
  const token = getToken();
  const isForm = options.body instanceof FormData;
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body && !isForm ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: token } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error("Can't reach the server. Check that the backend is running.");
  }

  const data = await res.json().catch(() => ({}));
  if (isAuthFailure(res, data)) {
    clearToken();
    throw new AuthError(data.message || "Please sign in again");
  }
  if (!res.ok || data.status === 0) {
    throw new Error(data.errors?.[0]?.msg || data.message || "Something went wrong");
  }
  return data;
}

const json = (body) => ({ method: "POST", body: JSON.stringify(body) });

// Builds multipart form data, leaving out undefined values
const form = (fields) => {
  const fd = new FormData();
  Object.entries(fields).forEach(([key, value]) => value !== undefined && value !== null && fd.append(key, value));
  return { method: "POST", body: fd };
};

const id = (value) => encodeURIComponent(value);

/* ---------- Auth ---------- */

export async function login(email, password) {
  const { data } = await request("/store-login", json({ email, password }));
  setToken(data);
}

// Creates an admin account (needs a signed-in admin once the first account exists)
// [{ _id, name, email, createdAt, isYou }], newest first
export const listAdmins = () => request("/admin-users").then((r) => r.data);
// Not allowed for your own account or the last admin (the backend answers with a message)
export const deleteAdmin = (adminId) => request(`/admin-users/${id(adminId)}/delete`, { method: "POST" });
export const createAdmin = ({ name, email, password }) =>
  request("/store-register", json({ name, email, password }));

export const forgotPassword = (email) => request("/forgot-password", json({ email }));

export const resetPassword = (token, password) =>
  request(`/reset-password/${id(token)}`, json({ password }));

/* ---------- Dashboard ---------- */

// { usersCount, blogsCount, careersCount, contactCount, chatCount, applicationsCount, culturePhotosCount }
export function getDashboard() {
  return request("/dashboard");
}

/* ---------- Enquiries ---------- */

export const listContacts = () => request("/get-contact");
export const deleteContact = (contactId) => request(`/delete-contact/${id(contactId)}`);

/* ---------- Blog posts ---------- */

export const listPosts = () => request("/get-post");
export const getPost = (postId) => request(`/get-blog/${id(postId)}`);
export const deletePost = (postId) => request(`/delete-post/${id(postId)}`);
// fields: meta_title, meta_description, keywords, title, slug, schema, message, type, image (File)
export const createPost = (fields) => request("/store-post", form(fields));
export const updatePost = (postId, fields) => request(`/edit-post/${id(postId)}`, form(fields));

/* ---------- Notifications (website and admin activity) ---------- */

// { items: [{ _id, type, title, description, link, actor, createdAt, read }], hasMore, unread }
export function listNotifications({ limit = 20, before = "", unreadOnly = false } = {}) {
  const params = new URLSearchParams({ limit });
  if (before) params.set("before", before);
  if (unreadOnly) params.set("unread", "1");
  return request(`/notifications?${params}`).then((r) => r.data);
}
export const markNotificationRead = (notificationId) => request(`/notifications/${id(notificationId)}/read`, { method: "POST" });
export const markAllNotificationsRead = () => request("/notifications/read-all", { method: "POST" });

/* ---------- ERP cost estimate requests (the ERP page's estimator) ---------- */

// [{ _id, industry, modules[], features[], name, email, phoneCode, phone, country, page, status, createdAt }]
export const listErpEstimates = () => request("/erp-estimates").then((r) => r.data);
export const setErpEstimateStatus = (estimateId, status) =>
  request(`/erp-estimates/${id(estimateId)}/status`, json({ status })).then((r) => r.data);
export const deleteErpEstimate = (estimateId) => request(`/erp-estimates/${id(estimateId)}/delete`, { method: "POST" });

/* ---------- Culture photos (the website's Culture page) ---------- */

// Every photo, drafts included
export const listCulturePhotos = () => request("/get-culture-all");
export const deleteCulturePhoto = (photoId) => request(`/delete-culture/${id(photoId)}`);
// fields: title, published ("true" | "false"), image (File; required when creating)
export const createCulturePhoto = (fields) => request("/store-culture", form(fields));
// Several photos under one title (album): fields { album, title?, published }, files: File[]
export const createCulturePhotos = (fields, files) => {
  const req = form(fields);
  files.forEach((file) => req.body.append("images", file));
  return request("/store-culture-batch", req);
};
export const updateCulturePhoto = (photoId, fields) => request(`/edit-culture/${id(photoId)}`, form(fields));

/* ---------- Careers ---------- */

export const listCareers = () => request("/get-careers");
export const getCareer = (careerId) => request(`/get-careers/${id(careerId)}`);
export const deleteCareer = (careerId) => request(`/delete-career/${id(careerId)}`);
export const createCareer = (fields) => request("/store-careers", form(fields));
export const updateCareer = (careerId, fields) => request(`/edit-careers/${id(careerId)}`, form(fields));

/* ---------- Chat conversations ---------- */

export function listConversations({ page = 1, limit = 20, search = "", visitorId = "" } = {}) {
  const params = new URLSearchParams({ page, limit });
  if (search) params.set("search", search);
  if (visitorId) params.set("visitorId", visitorId);
  return request(`/chat-conversations?${params}`).then((r) => r.data);
}

export function getConversation(conversationId) {
  return request(`/chat-conversations/${id(conversationId)}`).then((r) => r.data);
}

/* ---------- Job applications ---------- */

export const listApplications = () => request("/job-applications").then((r) => r.data);
export const getApplication = (applicationId) => request(`/job-applications/${id(applicationId)}`).then((r) => r.data);
export const setApplicationStatus = (applicationId, status) =>
  request(`/job-applications/${id(applicationId)}/status`, json({ status })).then((r) => r.data);
export const deleteApplication = (applicationId) =>
  request(`/job-applications/${id(applicationId)}/delete`, { method: "POST" });
// { unread, latest: [{ _id, fullName, position, createdAt }] }
export const getApplicationNotifications = () => request("/job-applications/notifications").then((r) => r.data);
export const markApplicationsRead = () => request("/job-applications/mark-read", { method: "POST" });

// Résumés are private, so they're fetched with the admin's token and saved from a blob URL
export async function downloadResume(application) {
  const token = getToken();
  let res;
  try {
    res = await fetch(`${API_URL}/job-applications/${id(application._id)}/resume`, {
      headers: token ? { Authorization: token } : {},
    });
  } catch {
    throw new Error("Can't reach the server. Check that the backend is running.");
  }
  if (res.status === 401) {
    clearToken();
    throw new AuthError("Please sign in again");
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || "Couldn't download the resume");
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = application.resume?.originalName || "resume";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
