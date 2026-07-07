// Thin wrapper around every endpoint exposed by the FastAPI backend.
// Route paths are copied verbatim from router.py in both `user` and `tasks`,
// including the existing "upadate_task" spelling — don't "fix" it here or
// calls will 404 against the real backend.

const TOKEN_KEY = "dispatch_token";

const Auth = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  setToken: (t) => localStorage.setItem(TOKEN_KEY, t),
  clearToken: () => localStorage.removeItem(TOKEN_KEY),
};

async function apiFetch(path, { method = "GET", body, auth = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    const token = Auth.getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkErr) {
    throw new Error(
      "Can't reach the API. Is uvicorn running, and is CORS enabled? See README."
    );
  }

  if (res.status === 204) return null;

  let data = null;
  try {
    data = await res.json();
  } catch (_) {
    /* empty body */
  }

  if (!res.ok) {
    const detail = (data && data.detail) || res.statusText || "Request failed";
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }

  return data;
}

const API = {
  // ---- src/user/router.py ----
  register: (body) =>
    apiFetch("/users/register", { method: "POST", body }),

  login: (body) =>
    apiFetch("/users/login", { method: "POST", body }),

  me: () =>
    apiFetch("/users/is_authenticated", { method: "GET", auth: true }),

  // ---- src/tasks/router.py ----
  createTask: (body) =>
    apiFetch("/tasks/create", { method: "POST", body, auth: true }),

  getAllTasks: () =>
    apiFetch("/tasks/get_all", { method: "GET", auth: true }),

  getOneTask: (id) =>
    apiFetch(`/tasks/get_one_task/${id}`, { method: "GET", auth: true }),

  updateTask: (id, body) =>
    apiFetch(`/tasks/upadate_task/${id}`, { method: "PUT", body, auth: true }),

  deleteTask: (id) =>
    apiFetch(`/tasks/delete_task/${id}`, { method: "DELETE", auth: true }),
};
