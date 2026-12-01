const STORAGE_KEY = "daybook-data-v1";
const defaultData = { tasks: [], notes: [], essentials: [] };
let data = loadData();
let currentFilter = "all";
let editingNoteId = null;
let toastTimer;

function loadData() {
  try { return { ...defaultData, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") }; }
  catch { return structuredClone(defaultData); }
}
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  renderAll();
}
function id() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
function prettyDate(value) {
  if (!value) return "No due date";
  const d = new Date(value + "T00:00:00");
  return d.toLocaleDateString(undefined, { month:"short", day:"numeric", year:"numeric" });
}
function showToast(message) {
  const el = document.getElementById("toast");
  el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}
function switchView(name) {
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === name + "View"));
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  const titles = { overview:"Good day!", tasks:"Your tasks", notes:"Your notes", essentials:"Essentials checklist" };
  document.getElementById("pageTitle").textContent = titles[name];
  window.scrollTo({ top:0, behavior:"smooth" });
}
function renderAll() { renderTasks(); renderNotes(); renderEssentials(); renderOverview(); }
function renderTasks() {
  const active = data.tasks.filter(t => !t.done).length;
  document.getElementById("taskNavCount").textContent = active;
  const list = data.tasks.filter(t => currentFilter === "all" || (currentFilter === "active" ? !t.done : t.done))
    .sort((a,b) => (a.date || "9999").localeCompare(b.date || "9999"));
  document.getElementById("taskList").innerHTML = list.length ? list.map(t => `
    <div class="task-row ${t.done ? "completed" : ""}">
      <button class="task-check ${t.done ? "checked" : ""}" data-task-toggle="${t.id}" aria-label="Toggle task">${t.done ? "✓" : ""}</button>
      <div class="task-main"><strong>${escapeHTML(t.title)}</strong><small>${escapeHTML(t.details || "No extra details")}</small></div>
      <span class="priority ${t.priority}">${t.priority}</span>
      <span class="task-due">${prettyDate(t.date)}</span>
      <div class="task-actions"><button class="small-action" data-task-delete="${t.id}" title="Delete">✕</button></div>
    </div>`).join("") : `<div class="empty-state">${currentFilter === "completed" ? "No completed tasks yet." : "No tasks here. Add one small thing to begin."}</div>`;
}
function renderNotes() {
  const query = document.getElementById("noteSearch").value.toLowerCase();
  const notes = data.notes.filter(n => (n.title + " " + n.body + " " + n.category).toLowerCase().includes(query))
    .sort((a,b) => b.updated - a.updated);
  document.getElementById("notesGrid").innerHTML = notes.length ? notes.map(n => `
    <article class="note-card"><span class="note-category">${escapeHTML(n.category)}</span><h3>${escapeHTML(n.title)}</h3>
    <p>${escapeHTML(n.body.slice(0,190))}${n.body.length > 190 ? "…" : ""}</p>
    <div class="note-footer"><span>${new Date(n.updated).toLocaleDateString()}</span><span><button data-note-edit="${n.id}">Edit</button> · <button data-note-delete="${n.id}">Delete</button></span></div></article>`).join("") : `<div class="empty-state">${query ? "No notes match your search." : "No notes saved yet. Your ideas can live here."}</div>`;
}
function renderEssentials() {
  document.getElementById("essentialList").innerHTML = data.essentials.length ? data.essentials.map(e => `
    <div class="essential-row ${e.done ? "done" : ""}"><input type="checkbox" data-essential-toggle="${e.id}" ${e.done ? "checked" : ""} aria-label="Mark ${escapeHTML(e.text)}">
    <span>${escapeHTML(e.text)}</span><small>${escapeHTML(e.category)}</small><button class="delete-button" data-essential-delete="${e.id}" aria-label="Delete">×</button></div>`).join("") : `<div class="empty-state">Your checklist is waiting for its first item.</div>`;
  document.getElementById("overviewEssentials").innerHTML = data.essentials.filter(e => !e.done).slice(0,5).map(e => `<span class="mini-chip">${escapeHTML(e.text)}</span>`).join("") || `<div class="empty-state">Add the little things you don't want to forget.</div>`;
}
function renderOverview() {
  const todo = data.tasks.filter(t => !t.done);
  document.getElementById("todoStat").textContent = todo.length;
  document.getElementById("doneStat").textContent = data.tasks.length - todo.length;
  document.getElementById("notesStat").textContent = data.notes.length;
  const upcoming = todo.filter(t => t.date).sort((a,b) => a.date.localeCompare(b.date)).slice(0,4);
  document.getElementById("upcomingList").innerHTML = upcoming.length ? upcoming.map(t => `
    <div class="upcoming-row"><button class="task-check" data-task-toggle="${t.id}" aria-label="Complete task"></button><div class="task-main"><strong>${escapeHTML(t.title)}</strong><small>${escapeHTML(t.priority)} priority</small></div><span class="task-due">${prettyDate(t.date)}</span></div>`).join("") : `<div class="empty-state">Nothing scheduled yet. Add a task with a due date to see it here.</div>`;
}
function showForm(id, show = true) { document.getElementById(id).classList.toggle("hidden", !show); }
function resetNoteForm() {
  editingNoteId = null; document.getElementById("noteForm").reset();
  document.getElementById("noteFormTitle").textContent = "Create a note";
}
function checkReminders() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const now = new Date();
  data.tasks.filter(t => !t.done && t.date && t.time && !t.reminded).forEach(t => {
    const due = new Date(`${t.date}T${t.time}`);
    if (due <= now && now - due < 60 * 60 * 1000) {
      new Notification("ReiMeowmori reminder", { body: t.title });
      t.reminded = true; localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  });
}

document.getElementById("todayLabel").textContent = new Date().toLocaleDateString(undefined, { weekday:"long", month:"long", day:"numeric" }).toUpperCase();
document.querySelectorAll(".nav-item").forEach(b => b.addEventListener("click", () => switchView(b.dataset.view)));
document.querySelectorAll("[data-goto]").forEach(b => b.addEventListener("click", () => switchView(b.dataset.goto)));
document.getElementById("openTaskForm").addEventListener("click", () => showForm("taskForm"));
document.getElementById("openNoteForm").addEventListener("click", () => { resetNoteForm(); showForm("noteForm"); });
document.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => showForm(b.dataset.close, false)));
document.querySelectorAll(".filter").forEach(b => b.addEventListener("click", () => {
  currentFilter = b.dataset.filter;
  document.querySelectorAll(".filter").forEach(x => x.classList.toggle("active", x === b)); renderTasks();
}));
document.getElementById("taskForm").addEventListener("submit", e => {
  e.preventDefault();
  data.tasks.push({ id:id(), title:document.getElementById("taskTitle").value.trim(), date:document.getElementById("taskDate").value,
    time:document.getElementById("taskTime").value, priority:document.getElementById("taskPriority").value,
    details:document.getElementById("taskDetails").value.trim(), done:false, reminded:false });
  e.target.reset(); showForm("taskForm", false); saveData(); showToast("Task added to your list.");
});
document.getElementById("noteForm").addEventListener("submit", e => {
  e.preventDefault();
  const note = { title:document.getElementById("noteTitle").value.trim(), body:document.getElementById("noteBody").value.trim(),
    category:document.getElementById("noteCategory").value, updated:Date.now() };
  if (editingNoteId) Object.assign(data.notes.find(n => n.id === editingNoteId), note);
  else data.notes.push({ id:id(), ...note });
  resetNoteForm(); showForm("noteForm", false); saveData(); showToast("Note saved.");
});
document.getElementById("noteSearch").addEventListener("input", renderNotes);
document.getElementById("essentialForm").addEventListener("submit", e => {
  e.preventDefault();
  data.essentials.push({ id:id(), text:document.getElementById("essentialInput").value.trim(), category:document.getElementById("essentialCategory").value, done:false });
  e.target.reset(); saveData(); showToast("Added to your checklist.");
});
document.getElementById("clearChecked").addEventListener("click", () => {
  data.essentials = data.essentials.filter(e => !e.done); saveData(); showToast("Checked items cleared.");
});
document.getElementById("notificationBtn").addEventListener("click", async () => {
  if (!("Notification" in window)) return showToast("This browser does not support notifications.");
  const permission = await Notification.requestPermission();
  showToast(permission === "granted" ? "Reminders enabled. Keep this page open." : "Notifications were not enabled.");
});
document.addEventListener("click", e => {
  const t = e.target.closest("[data-task-toggle]");
  if (t) { const task = data.tasks.find(x => x.id === t.dataset.taskToggle); if (task) { task.done = !task.done; saveData(); } }
  const td = e.target.closest("[data-task-delete]");
  if (td) { data.tasks = data.tasks.filter(x => x.id !== td.dataset.taskDelete); saveData(); showToast("Task deleted."); }
  const nd = e.target.closest("[data-note-delete]");
  if (nd) { data.notes = data.notes.filter(x => x.id !== nd.dataset.noteDelete); saveData(); showToast("Note deleted."); }
  const ne = e.target.closest("[data-note-edit]");
  if (ne) {
    const note = data.notes.find(x => x.id === ne.dataset.noteEdit); if (!note) return;
    editingNoteId = note.id; document.getElementById("noteTitle").value = note.title; document.getElementById("noteBody").value = note.body;
    document.getElementById("noteCategory").value = note.category; document.getElementById("noteFormTitle").textContent = "Edit note";
    showForm("noteForm"); document.getElementById("noteForm").scrollIntoView({ behavior:"smooth", block:"center" });
  }
  const et = e.target.closest("[data-essential-toggle]");
  if (et) { const item = data.essentials.find(x => x.id === et.dataset.essentialToggle); if (item) { item.done = et.checked; saveData(); } }
  const ed = e.target.closest("[data-essential-delete]");
  if (ed) { data.essentials = data.essentials.filter(x => x.id !== ed.dataset.essentialDelete); saveData(); }
});
renderAll();
checkReminders();
setInterval(checkReminders, 30000);
