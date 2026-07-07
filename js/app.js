// ---------- element refs ----------
const el = (id) => document.getElementById(id);

const viewAuth = el("view-auth");
const viewDashboard = el("view-dashboard");
const userChip = el("user-chip");
const userChipName = el("user-chip-name");

const tabBtns = document.querySelectorAll(".tab-btn");
const loginForm = el("login-form");
const registerForm = el("register-form");
const loginError = el("login-error");
const registerError = el("register-error");

const taskForm = el("task-form");
const taskError = el("task-error");
const taskSubmitBtn = el("task-submit-btn");
const taskCancelBtn = el("task-cancel-btn");
const taskBoard = el("task-board");
const boardEmpty = el("board-empty");

let currentUser = null;
let editingTaskId = null;

// ---------- boot ----------
el("api-base-display").textContent = API_BASE_URL;
checkConnection();
boot();

async function boot() {
  if (Auth.getToken()) {
    try {
      currentUser = await API.me();
      showDashboard();
      return;
    } catch (_) {
      Auth.clearToken();
    }
  }
  showAuth();
}

async function checkConnection() {
  const dot = el("conn-dot");
  const text = el("conn-text");
  try {
    const res = await fetch(`${API_BASE_URL}/`);
    if (!res.ok) throw new Error();
    dot.classList.add("dot-ok");
    text.textContent = "api online";
  } catch (_) {
    dot.classList.add("dot-bad");
    text.textContent = "api unreachable";
  }
}

// ---------- view switching ----------
function showAuth() {
  viewAuth.classList.remove("hidden");
  viewDashboard.classList.add("hidden");
  userChip.classList.add("hidden");
}

function showDashboard() {
  viewAuth.classList.add("hidden");
  viewDashboard.classList.remove("hidden");
  userChip.classList.remove("hidden");
  userChipName.textContent = currentUser.username;
  el("greeting-name").textContent = currentUser.name;
  loadTasks();
}

tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    tabBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const tab = btn.dataset.tab;
    loginForm.classList.toggle("hidden", tab !== "login");
    registerForm.classList.toggle("hidden", tab !== "register");
    loginError.textContent = "";
    registerError.textContent = "";
  });
});

// ---------- auth ----------
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";
  const fd = new FormData(loginForm);
  try {
    const { token } = await API.login({
      username: fd.get("username"),
      password: fd.get("password"),
    });
    Auth.setToken(token);
    currentUser = await API.me();
    loginForm.reset();
    showDashboard();
  } catch (err) {
    loginError.textContent = err.message;
  }
});

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  registerError.textContent = "";
  const fd = new FormData(registerForm);
  try {
    await API.register({
      name: fd.get("name"),
      username: fd.get("username"),
      email: fd.get("email"),
      password: fd.get("password"),
    });
    // backend register endpoint doesn't return a token, so log in right after
    const { token } = await API.login({
      username: fd.get("username"),
      password: fd.get("password"),
    });
    Auth.setToken(token);
    currentUser = await API.me();
    registerForm.reset();
    showDashboard();
  } catch (err) {
    registerError.textContent = err.message;
  }
});

el("logout-btn").addEventListener("click", () => {
  Auth.clearToken();
  currentUser = null;
  showAuth();
});

// ---------- tasks ----------
async function loadTasks() {
  taskError.textContent = "";
  try {
    const tasks = await API.getAllTasks();
    renderTasks(tasks);
  } catch (err) {
    taskError.textContent = err.message;
  }
}

function renderTasks(tasks) {
  taskBoard.innerHTML = "";
  boardEmpty.classList.toggle("hidden", tasks.length > 0);

  let open = 0;
  let done = 0;

  tasks.forEach((task) => {
    if (task.is_completed) done++;
    else open++;
    taskBoard.appendChild(buildTile(task));
  });

  el("tally-open").textContent = open;
  el("tally-done").textContent = done;
}

function buildTile(task) {
  const tile = document.createElement("article");
  tile.className = "flip-tile" + (task.is_completed ? " is-done" : "");

  tile.innerHTML = `
    <div class="flip-id">#${String(task.id).padStart(3, "0")}</div>
    <div class="flip-body">
      <h3 class="flip-title"></h3>
      <p class="flip-desc"></p>
    </div>
    <div class="flip-flap">${task.is_completed ? "DONE" : "PENDING"}</div>
    <div class="flip-actions">
      <button class="mini-btn toggle-btn">${task.is_completed ? "reopen" : "mark done"}</button>
      <button class="mini-btn edit-btn">edit</button>
      <button class="mini-btn danger-btn">delete</button>
    </div>
  `;

  // text set via textContent to avoid any HTML injection from task content
  tile.querySelector(".flip-title").textContent = task.title;
  tile.querySelector(".flip-desc").textContent = task.description;

  tile.querySelector(".toggle-btn").addEventListener("click", () => toggleTask(task));
  tile.querySelector(".edit-btn").addEventListener("click", () => beginEdit(task));
  tile.querySelector(".danger-btn").addEventListener("click", () => removeTask(task));

  return tile;
}

taskForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  taskError.textContent = "";
  const fd = new FormData(taskForm);
  const payload = {
    title: fd.get("title"),
    description: fd.get("description"),
    is_completed: false,
  };

  try {
    if (editingTaskId) {
      // preserve completion state on edit unless the tile itself changes it
      const existing = await API.getOneTask(editingTaskId);
      payload.is_completed = existing.is_completed;
      await API.updateTask(editingTaskId, payload);
      cancelEdit();
    } else {
      await API.createTask(payload);
      taskForm.reset();
    }
    loadTasks();
  } catch (err) {
    taskError.textContent = err.message;
  }
});

function beginEdit(task) {
  editingTaskId = task.id;
  taskForm.title.value = task.title;
  taskForm.description.value = task.description;
  taskSubmitBtn.textContent = "save changes →";
  taskCancelBtn.classList.remove("hidden");
  taskForm.title.focus();
}

taskCancelBtn.addEventListener("click", cancelEdit);

function cancelEdit() {
  editingTaskId = null;
  taskForm.reset();
  taskSubmitBtn.textContent = "file ticket →";
  taskCancelBtn.classList.add("hidden");
}

async function toggleTask(task) {
  taskError.textContent = "";
  try {
    await API.updateTask(task.id, {
      title: task.title,
      description: task.description,
      is_completed: !task.is_completed,
    });
    loadTasks();
  } catch (err) {
    taskError.textContent = err.message;
  }
}

async function removeTask(task) {
  if (!confirm(`Delete "${task.title}"? This can't be undone.`)) return;
  taskError.textContent = "";
  try {
    await API.deleteTask(task.id);
    if (editingTaskId === task.id) cancelEdit();
    loadTasks();
  } catch (err) {
    taskError.textContent = err.message;
  }
}
