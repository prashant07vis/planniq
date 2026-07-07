// ============ STATE ============
let db;
let userName = localStorage.getItem('taskflow_user_name') || '';
let tasks = [];
let activeCategory = 'All';
let editingTaskId = null;
const CATEGORIES = ['All', 'Work', 'Personal', 'Shopping', 'Health'];
const PRIORITY_STYLES = {
  high:   { border: '#FF6B6B', label: '#FF6B6B', dot: '#FF6B6B' },
  medium: { border: '#FFD93D', label: '#E8A800', dot: '#FFD93D' },
  low:    { border: '#6BCB77', label: '#3DA648', dot: '#6BCB77' },
};

// ============ DEVICE ID ============
function getDeviceId() {
  let id = localStorage.getItem('taskflow_device_id');
  if (!id) {
    id = 'device_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem('taskflow_device_id', id);
  }
  return id;
}
const deviceId = getDeviceId();

// ============ SECURE FIREBASE INIT ============
async function initApp() {
  try {
    const res = await fetch('/.netlify/functions/get-config');
    if (!res.ok) throw new Error('Config fetch failed');
    const firebaseConfig = await res.json();
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    bootApp();
  } catch (err) {
    document.body.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;height:100vh;flex-direction:column;font-family:Poppins,sans-serif">
        <div style="font-size:32px;margin-bottom:12px">⚠️</div>
        <div style="font-size:16px;font-weight:700;color:#2D3436">Failed to load app</div>
        <div style="font-size:13px;color:#888;margin-top:6px">Please refresh the page</div>
        <button onclick="location.reload()" style="margin-top:16px;padding:10px 24px;background:#6C63FF;color:white;border:none;border-radius:12px;font-weight:700;cursor:pointer;font-family:Poppins,sans-serif">Refresh</button>
      </div>`;
  }
}

// ============ BOOT APP AFTER DB READY ============
function bootApp() {
  const nameScreen = document.getElementById('name-screen');
  const appEl = document.getElementById('app');

  if (userName) {
    startApp();
  } else {
    nameScreen.style.display = 'flex';
    appEl.style.display = 'none';
  }

  // Dark mode restore
  if (localStorage.getItem('taskflow_dark_mode') === 'true') {
    document.body.classList.add('dark-mode');
    document.getElementById('dark-mode-toggle').checked = true;
  }

  setMinDateToday();
  attachAllListeners();
}

// ============ NAME SCREEN ============
function attachAllListeners() {
  const nameInput = document.getElementById('name-input');
  const nameSubmitBtn = document.getElementById('name-submit-btn');

  nameSubmitBtn.addEventListener('click', submitName);
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitName(); });

  // Profile dropdown
  const profileBtn = document.getElementById('profile-btn');
  const profileDropdown = document.getElementById('profile-dropdown');

  profileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    profileDropdown.style.display = profileDropdown.style.display === 'none' ? 'block' : 'none';
  });

  document.addEventListener('click', (e) => {
    if (!profileDropdown.contains(e.target) && e.target !== profileBtn) {
      profileDropdown.style.display = 'none';
    }
  });

  // Change name
  document.getElementById('change-name-btn').addEventListener('click', () => {
    profileDropdown.style.display = 'none';
    document.getElementById('change-name-input').value = userName;
    document.getElementById('name-modal').style.display = 'flex';
    document.getElementById('change-name-input').focus();
  });

  document.getElementById('name-cancel-btn').addEventListener('click', () => {
    document.getElementById('name-modal').style.display = 'none';
  });

  document.getElementById('name-save-btn').addEventListener('click', saveName);

  // Add task
  document.getElementById('add-btn').addEventListener('click', addTask);
  document.getElementById('task-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') addTask(); });

  // Edit modal
  document.getElementById('edit-cancel-btn').addEventListener('click', () => {
    document.getElementById('edit-modal').style.display = 'none';
    editingTaskId = null;
  });
  document.getElementById('edit-save-btn').addEventListener('click', saveEditTask);

  // Calendar
  document.getElementById('nav-calendar-btn').addEventListener('click', () => {
    calViewDate = new Date();
    calSelectedDate = new Date();
    document.getElementById('calendar-modal').style.display = 'flex';
    renderCalendarModal();
  });
  document.getElementById('cal-close-btn').addEventListener('click', () => {
    document.getElementById('calendar-modal').style.display = 'none';
  });
  document.getElementById('cal-prev-month').addEventListener('click', () => {
    calViewDate.setMonth(calViewDate.getMonth() - 1);
    renderCalendarModal();
  });
  document.getElementById('cal-next-month').addEventListener('click', () => {
    calViewDate.setMonth(calViewDate.getMonth() + 1);
    renderCalendarModal();
  });

  // Settings
  document.getElementById('nav-settings-btn').addEventListener('click', () => {
    document.getElementById('settings-modal').style.display = 'flex';
  });
  document.getElementById('settings-close-btn').addEventListener('click', () => {
    document.getElementById('settings-modal').style.display = 'none';
  });
  document.getElementById('dark-mode-toggle').addEventListener('change', toggleDarkMode);
  document.getElementById('settings-change-name-btn').addEventListener('click', () => {
    document.getElementById('settings-modal').style.display = 'none';
    document.getElementById('change-name-input').value = userName;
    document.getElementById('name-modal').style.display = 'flex';
    document.getElementById('change-name-input').focus();
  });
  document.getElementById('settings-clear-tasks-btn').addEventListener('click', clearAllTasks);
  document.getElementById('settings-history-btn').addEventListener('click', () => {
    document.getElementById('settings-modal').style.display = 'none';
    renderHistoryModal();
    document.getElementById('history-modal').style.display = 'flex';
  });

  // History
  document.getElementById('history-close-btn').addEventListener('click', () => {
    document.getElementById('history-modal').style.display = 'none';
  });
  document.getElementById('history-clear-btn').addEventListener('click', clearHistoryTasks);
}

// ============ SUBMIT NAME ============
function submitName() {
  const nameInput = document.getElementById('name-input');
  const name = nameInput.value.trim();
  if (!name) { nameInput.focus(); return; }
  localStorage.setItem('taskflow_user_name', name);
  userName = name;
  startApp();
}

function saveName() {
  const newName = document.getElementById('change-name-input').value.trim();
  if (!newName) return;
  localStorage.setItem('taskflow_user_name', newName);
  userName = newName;
  document.getElementById('user-initial').textContent = userName[0].toUpperCase();
  document.getElementById('dropdown-name').textContent = userName;
  document.getElementById('name-modal').style.display = 'none';
  renderTopbarDate();
}

// ============ START APP ============
function startApp() {
  document.getElementById('name-screen').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  document.getElementById('user-initial').textContent = userName[0].toUpperCase();
  document.getElementById('dropdown-name').textContent = userName;
  loadTasks();
  loadWeather();
  renderTopbarDate();
  renderMiniCalendar();
  setupNotifications();
}

// ============ DARK MODE ============
function toggleDarkMode() {
  const toggle = document.getElementById('dark-mode-toggle');
  if (toggle.checked) {
    document.body.classList.add('dark-mode');
    localStorage.setItem('taskflow_dark_mode', 'true');
  } else {
    document.body.classList.remove('dark-mode');
    localStorage.setItem('taskflow_dark_mode', 'false');
  }
}

// ============ FIRESTORE: LOAD TASKS ============
function loadTasks() {
  db.collection('tasks')
    .where('userId', '==', deviceId)
    .onSnapshot((snapshot) => {
      tasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      tasks.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      render();
    }, (err) => {
      console.error('Error loading tasks:', err);
    });
}

// ============ ADD TASK ============
async function addTask() {
  const taskInput = document.getElementById('task-input');
  const title = taskInput.value.trim();
  if (!title) return;

  const priority = document.getElementById('priority-select').value;
  const category = document.getElementById('category-select').value;
  const dueDateRaw = document.getElementById('due-date-input').value;

  if (dueDateRaw) {
    const selectedDate = new Date(dueDateRaw + 'T00:00:00');
    const todayCheck = new Date(); todayCheck.setHours(0,0,0,0);
    if (selectedDate < todayCheck) {
      alert('Cannot select a past date!');
      return;
    }
  }

  const dueDate = formatDueDate(dueDateRaw);

  try {
    await db.collection('tasks').add({
      userId: deviceId,
      title,
      priority,
      category,
      dueDate,
      done: false,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    taskInput.value = '';
    document.getElementById('due-date-input').value = '';
  } catch (err) {
    alert('Error adding task: ' + err.message);
  }
}

function formatDueDate(dateStr) {
  if (!dateStr) return 'Today';
  const today = new Date(); today.setHours(0,0,0,0);
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
  const inputDate = new Date(dateStr + 'T00:00:00');
  if (inputDate.getTime() === today.getTime()) return 'Today';
  if (inputDate.getTime() === tomorrow.getTime()) return 'Tomorrow';
  return inputDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ============ TOGGLE TASK ============
async function toggleTask(id, currentDone) {
  try {
    await db.collection('tasks').doc(id).update({ done: !currentDone });
  } catch (err) {
    alert('Error updating task: ' + err.message);
  }
}

// ============ DELETE TASK ============
async function deleteTask(id) {
  if (!confirm('Delete this task?')) return;
  try {
    await db.collection('tasks').doc(id).delete();
  } catch (err) {
    alert('Error deleting task: ' + err.message);
  }
}

// ============ CLEAR ALL TASKS ============
async function clearAllTasks() {
  if (!confirm('Delete ALL your tasks? This cannot be undone.')) return;
  try {
    const snapshot = await db.collection('tasks').where('userId', '==', deviceId).get();
    const batch = db.batch();
    snapshot.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    document.getElementById('settings-modal').style.display = 'none';
  } catch (err) {
    alert('Error clearing tasks: ' + err.message);
  }
}

// ============ CLEAR HISTORY ============
async function clearHistoryTasks() {
  if (!confirm('Delete all completed tasks from history? This cannot be undone.')) return;
  try {
    const snapshot = await db.collection('tasks')
      .where('userId', '==', deviceId)
      .where('done', '==', true)
      .get();
    const batch = db.batch();
    snapshot.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    document.getElementById('history-modal').style.display = 'none';
  } catch (err) {
    alert('Error clearing history: ' + err.message);
  }
}

// ============ EDIT TASK ============
function openEditModal(task) {
  editingTaskId = task.id;
  document.getElementById('edit-title').value = task.title;
  document.getElementById('edit-priority').value = task.priority;
  document.getElementById('edit-category').value = task.category;
  document.getElementById('edit-due-date').value = '';
  document.getElementById('edit-modal').style.display = 'flex';
}

async function saveEditTask() {
  const title = document.getElementById('edit-title').value.trim();
  if (!title) return;
  const dueDateRaw = document.getElementById('edit-due-date').value;
  const updateData = {
    title,
    priority: document.getElementById('edit-priority').value,
    category: document.getElementById('edit-category').value,
  };
  if (dueDateRaw) updateData.dueDate = formatDueDate(dueDateRaw);
  try {
    await db.collection('tasks').doc(editingTaskId).update(updateData);
    document.getElementById('edit-modal').style.display = 'none';
    editingTaskId = null;
  } catch (err) {
    alert('Error saving task: ' + err.message);
  }
}

// ============ RENDER ============
function renderCategories() {
  const el = document.getElementById('categories');
  el.innerHTML = CATEGORIES.map(c =>
    `<button class="cat-btn${activeCategory === c ? ' active' : ''}" data-cat="${c}">${c}</button>`
  ).join('');
  el.querySelectorAll('.cat-btn').forEach(btn => {
    btn.addEventListener('click', () => { activeCategory = btn.dataset.cat; render(); });
  });
}

function progressRing(percent) {
  const r = 32, circ = 2 * Math.PI * r;
  const offset = circ - (percent / 100) * circ;
  return `
    <svg width="80" height="80" viewBox="0 0 80 80" style="transform:rotate(-90deg)">
      <circle cx="40" cy="40" r="${r}" fill="none" stroke="#EEF0FF" stroke-width="7"/>
      <circle cx="40" cy="40" r="${r}" fill="none" stroke="#6C63FF" stroke-width="7"
        stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"
        style="transition: stroke-dashoffset 0.6s ease"/>
    </svg>
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">
      <span style="font-size:15px;font-weight:800;color:#2D3436;line-height:1">${percent}%</span>
      <span style="font-size:9px;color:#888;font-weight:600;margin-top:1px">done</span>
    </div>`;
}

function dueBadgeClass(d) {
  if (d === 'Today') return 'due-today';
  if (d === 'Tomorrow') return 'due-tomorrow';
  return 'due-other';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function taskCard(t, isCompleted = false) {
  const ps = PRIORITY_STYLES[t.priority] || PRIORITY_STYLES.medium;
  return `
    <div class="task-card${t.done ? ' done' : ''}" style="border-left-color:${ps.border}">
      <button class="check-btn"
        ${isCompleted ? 'disabled' : `data-action="toggle" data-id="${t.id}" data-done="${t.done}"`}
        style="color:${t.done ? '#6C63FF' : '#CCCCDD'};${isCompleted ? 'cursor:default;opacity:0.5' : ''}">
        ${t.done
          ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`
          : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/></svg>`
        }
      </button>
      <div class="task-body"
        ${isCompleted ? '' : `data-action="edit" data-id="${t.id}"`}
        style="${isCompleted ? 'cursor:default' : ''}">
        <div class="task-title${t.done ? ' done' : ''}">${escapeHtml(t.title)}</div>
        <div class="task-sub">${t.category}</div>
      </div>
      <div class="task-meta">
        <span class="due-badge ${dueBadgeClass(t.dueDate)}">${t.dueDate}</span>
        <div class="priority-dot" style="background:${ps.dot}" title="${t.priority}"></div>
        <button class="delete-btn" data-action="delete" data-id="${t.id}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    </div>`;
}

function render() {
  const filtered = activeCategory === 'All' ? tasks : tasks.filter(t => t.category === activeCategory);
  const total = tasks.length;
  const done = tasks.filter(t => t.done).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const pending = filtered.filter(t => !t.done);
  const completed = filtered.filter(t => t.done);

  renderCategories();

  document.getElementById('progress-ring').innerHTML = progressRing(pct);
  document.getElementById('progress-sub').textContent = `${done}/${total} tasks`;

  document.getElementById('stats').innerHTML = [
    { label: 'Total', value: total, color: '#6C63FF', bg: '#EEF0FF' },
    { label: 'Pending', value: total - done, color: '#FF6B6B', bg: '#FFF0F0' },
    { label: 'Completed', value: done, color: '#6BCB77', bg: '#F0FBF1' },
  ].map(s => `
    <div class="stat-card">
      <div class="stat-icon" style="background:${s.bg}">
        <span class="stat-value" style="color:${s.color}">${s.value}</span>
      </div>
      <div>
        <div class="stat-sub">${s.label}</div>
        <div class="stat-label">Tasks</div>
      </div>
    </div>
  `).join('');

  // Pending
  document.getElementById('pending-section').innerHTML = pending.length > 0 ? `
    <div class="section-header">
      <span class="section-title">Pending</span>
      <span class="section-badge" style="background:#EEF0FF;color:#6C63FF">${pending.length}</span>
    </div>
    <div class="task-list">${pending.map(t => taskCard(t, false)).join('')}</div>
  ` : '';

  // Completed — last 5 only
  const last5 = completed.slice(0, 5);
  const hasMore = completed.length > 5;
  document.getElementById('completed-section').innerHTML = completed.length > 0 ? `
    <div class="section-header">
      <span class="section-title">Completed</span>
      <span class="section-badge" style="background:#F0FBF1;color:#3DA648">${completed.length}</span>
      ${hasMore ? `<span style="margin-left:auto;font-size:11px;color:#6C63FF;font-weight:600;cursor:pointer" id="view-all-completed">View all in History →</span>` : ''}
    </div>
    <div class="task-list">${last5.map(t => taskCard(t, true)).join('')}</div>
  ` : '';

  if (hasMore) {
    document.getElementById('view-all-completed')?.addEventListener('click', () => {
      renderHistoryModal();
      document.getElementById('history-modal').style.display = 'flex';
    });
  }

  document.getElementById('empty-state').style.display = filtered.length === 0 ? 'flex' : 'none';

  document.getElementById('upcoming-list').innerHTML = tasks.filter(t => !t.done).slice(0, 4).map(t => {
    const ps = PRIORITY_STYLES[t.priority] || PRIORITY_STYLES.medium;
    return `
      <div class="upcoming-item">
        <div class="up-dot" style="background:${ps.dot}"></div>
        <div>
          <div class="up-title">${escapeHtml(t.title)}</div>
          <div class="up-date">${t.dueDate}</div>
        </div>
      </div>`;
  }).join('');

  document.getElementById('legend-rows').innerHTML = ['high', 'medium', 'low'].map(p => {
    const ps = PRIORITY_STYLES[p];
    const count = tasks.filter(t => t.priority === p && !t.done).length;
    return `
      <div class="legend-row">
        <div class="legend-left">
          <div class="legend-dot" style="background:${ps.dot}"></div>
          <span class="legend-name">${p}</span>
        </div>
        <span class="legend-count" style="color:${ps.label}">${count}</span>
      </div>`;
  }).join('');

  attachTaskListeners();
}

function attachTaskListeners() {
  document.querySelectorAll('[data-action="toggle"]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.done === 'true') return;
      toggleTask(btn.dataset.id, false);
    });
  });
  document.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', (e) => { e.stopPropagation(); deleteTask(btn.dataset.id); });
  });
  document.querySelectorAll('[data-action="edit"]').forEach(el => {
    el.addEventListener('click', () => {
      const task = tasks.find(t => t.id === el.dataset.id);
      if (task && !task.done) openEditModal(task);
    });
  });
}

// ============ TOPBAR DATE ============
function renderTopbarDate() {
  const now = new Date();
  document.getElementById('current-date').textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const hour = now.getHours();
  let greeting = `Good Morning, ${userName}! ☀️`;
  if (hour >= 12 && hour < 17) greeting = `Good Afternoon, ${userName}! 🌤️`;
  else if (hour >= 17) greeting = `Good Evening, ${userName}! 🌙`;
  document.getElementById('greeting-text').textContent = greeting;
}

// ============ MINI CALENDAR ============
function renderMiniCalendar() {
  const today = new Date();
  const days = ['S','M','T','W','T','F','S'];
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  let html = '';
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    const isToday = d.toDateString() === today.toDateString();
    html += `<div class="cal-day${isToday ? ' today' : ''}">
      <span class="cal-day-name">${days[i]}</span>
      <span class="cal-day-num">${d.getDate()}</span>
    </div>`;
  }
  document.getElementById('mini-cal').innerHTML = html;
}

// ============ WEATHER ============
async function loadWeather() {
  if (!navigator.geolocation) { setWeatherFallback(); return; }
  navigator.geolocation.getCurrentPosition(async (pos) => {
    try {
      const { latitude, longitude } = pos.coords;
      const res = await fetch(`/.netlify/functions/weather?lat=${latitude}&lon=${longitude}`);
      const data = await res.json();
      if (data.main) {
        document.getElementById('weather-temp').textContent = `${Math.round(data.main.temp)}°C`;
        document.getElementById('weather-desc').textContent = data.weather[0].description;
        document.getElementById('weather-icon').textContent = weatherEmoji(data.weather[0].main);
      } else { setWeatherFallback(); }
    } catch (err) { setWeatherFallback(); }
  }, () => setWeatherFallback());
}

function weatherEmoji(main) {
  const map = { Clear: '☀️', Clouds: '☁️', Rain: '🌧️', Drizzle: '🌦️', Thunderstorm: '⛈️', Snow: '❄️', Mist: '🌫️', Haze: '🌫️' };
  return map[main] || '🌤️';
}

function setWeatherFallback() {
  document.getElementById('weather-temp').textContent = '--°C';
  document.getElementById('weather-desc').textContent = 'Unavailable';
  document.getElementById('weather-icon').textContent = '🌤️';
}

// ============ CALENDAR MODAL ============
let calViewDate = new Date();
let calSelectedDate = new Date();

function dateToDueDateString(date) {
  const today = new Date(); today.setHours(0,0,0,0);
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
  const d = new Date(date); d.setHours(0,0,0,0);
  if (d.getTime() === today.getTime()) return 'Today';
  if (d.getTime() === tomorrow.getTime()) return 'Tomorrow';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function renderCalendarModal() {
  const year = calViewDate.getFullYear();
  const month = calViewDate.getMonth();
  document.getElementById('cal-month-year').textContent =
    calViewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  let html = '';

  for (let i = 0; i < firstDay; i++) html += `<div class="cal-cell empty"></div>`;

  for (let day = 1; day <= daysInMonth; day++) {
    const cellDate = new Date(year, month, day);
    const dueStr = dateToDueDateString(cellDate);
    const dayTasks = tasks.filter(t => t.dueDate === dueStr);
    const isToday = cellDate.toDateString() === today.toDateString();
    const isSelected = cellDate.toDateString() === calSelectedDate.toDateString();
    const dots = dayTasks.slice(0, 3).map(t => {
      const ps = PRIORITY_STYLES[t.priority] || PRIORITY_STYLES.medium;
      return `<span class="cal-cell-dot" style="background:${ps.dot}"></span>`;
    }).join('');
    html += `
      <div class="cal-cell${isToday ? ' today' : ''}${isSelected ? ' selected' : ''}" data-date="${cellDate.toISOString()}">
        <span class="cal-cell-num">${day}</span>
        <div class="cal-cell-dots">${dots}</div>
      </div>`;
  }

  document.getElementById('cal-grid').innerHTML = html;
  document.querySelectorAll('.cal-cell:not(.empty)').forEach(cell => {
    cell.addEventListener('click', () => {
      calSelectedDate = new Date(cell.dataset.date);
      renderCalendarModal();
      renderCalDayTasks();
    });
  });
  renderCalDayTasks();
}

function renderCalDayTasks() {
  const dueStr = dateToDueDateString(calSelectedDate);
  const dayTasks = tasks.filter(t => t.dueDate === dueStr);
  const label = calSelectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  let html = `<div class="cal-day-tasks-title">${label}</div>`;
  if (dayTasks.length === 0) {
    html += `<div class="cal-empty-msg">No tasks for this day</div>`;
  } else {
    html += dayTasks.map(t => {
      const ps = PRIORITY_STYLES[t.priority] || PRIORITY_STYLES.medium;
      return `
        <div class="cal-task-item">
          <span class="cal-task-item-dot" style="background:${ps.dot}"></span>
          <span class="cal-task-item-title" style="${t.done ? 'text-decoration:line-through;opacity:0.6' : ''}">${escapeHtml(t.title)}</span>
        </div>`;
    }).join('');
  }
  document.getElementById('cal-day-tasks').innerHTML = html;
}

// ============ HISTORY MODAL ============
function renderHistoryModal() {
  const completedTasks = tasks
    .filter(t => t.done)
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const listEl = document.getElementById('history-list');
  if (completedTasks.length === 0) {
    listEl.innerHTML = `<div class="history-empty-msg">No completed tasks yet</div>`;
    return;
  }
  listEl.innerHTML = completedTasks.map(t => {
    const ps = PRIORITY_STYLES[t.priority] || PRIORITY_STYLES.medium;
    const dateLabel = t.createdAt?.seconds
      ? new Date(t.createdAt.seconds * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : t.dueDate;
    return `
      <div class="history-item">
        <span class="history-item-dot" style="background:${ps.dot}"></span>
        <div class="history-item-body">
          <div class="history-item-title">${escapeHtml(t.title)}</div>
          <div class="history-item-meta">${t.category} • Added ${dateLabel}</div>
        </div>
      </div>`;
  }).join('');
}

// ============ DISABLE PAST DATES ============
function setMinDateToday() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;
  const dueDateInput = document.getElementById('due-date-input');
  const editDueDateInput = document.getElementById('edit-due-date');
  if (dueDateInput) dueDateInput.setAttribute('min', todayStr);
  if (editDueDateInput) editDueDateInput.setAttribute('min', todayStr);
}

// ============ BOOT ============
initApp();

// ============ PWA + PUSH NOTIFICATIONS ============
async function initPWA() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('/sw.js');
    console.log('SW registered');
  } catch (err) {
    console.log('SW failed:', err);
  }
}

async function setupNotifications() {
  await initPWA();
  if (!('Notification' in window) || !('PushManager' in window)) return;

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return;

  try {
    const keyRes = await fetch('/.netlify/functions/get-vapid-key');
    const { publicKey } = await keyRes.json();
    const reg = await navigator.serviceWorker.ready;
    let subscription = await reg.pushManager.getSubscription();

    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      });
    }

    await fetch('/.netlify/functions/save-subscription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription, deviceId })
    });

    console.log('Push notifications enabled!');
  } catch (err) {
    console.log('Push setup failed:', err);
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}