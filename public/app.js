/**
 * 前端应用 —— 任务管理器 SPA
 *
 * 学到的知识：
 * - fetch API（前后端数据交互）
 * - localStorage 存储 token
 * - DOM 操作和事件委托
 * - SPA 页面切换
 * - 表单处理和验证
 */

// ═══════════════════════════════════════
// 配置
// ═══════════════════════════════════════
const API_BASE = '/api';

// ═══════════════════════════════════════
// API 封装 —— 所有后端通信集中在这里
// ═══════════════════════════════════════

/**
 * 获取存储的 token
 * localStorage: 浏览器自带的键值存储，数据不会因页面刷新而丢失
 */
function getToken() {
  return localStorage.getItem('token');
}

/**
 * 通用请求函数
 * 自动带上 token、处理 JSON、处理错误
 */
async function api(path, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(API_BASE + path, {
    ...options,
    headers: { ...headers, ...options.headers },
  });

  const data = await res.json();

  if (!res.ok) {
    if (res.status === 401) {
      // token 过期，踢回登录页
      logout();
      throw new Error('登录过期');
    }
    throw new Error(data.error || '请求失败');
  }

  return data;
}

// API 方法
const API = {
  register: (username, password) =>
    api('/register', { method: 'POST', body: JSON.stringify({ username, password }) }),

  login: (username, password) =>
    api('/login', { method: 'POST', body: JSON.stringify({ username, password }) }),

  getTasks: (status = 'all') =>
    api(`/tasks?status=${status}`),

  createTask: (task) =>
    api('/tasks', { method: 'POST', body: JSON.stringify(task) }),

  updateTask: (id, updates) =>
    api(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(updates) }),

  deleteTask: (id) =>
    api(`/tasks/${id}`, { method: 'DELETE' }),
};

// ═══════════════════════════════════════
// 认证：登录 / 注册 / 登出
// ═══════════════════════════════════════

let isRegisterMode = false; // false=登录, true=注册

function toggleAuthMode() {
  isRegisterMode = !isRegisterMode;
  document.getElementById('authSubtitle').textContent =
    isRegisterMode ? '创建一个新账户' : '登录你的账户';
  document.getElementById('authSubmit').textContent =
    isRegisterMode ? '注 册' : '登 录';
  document.getElementById('authSwitchText').textContent =
    isRegisterMode ? '已有账户？' : '还没有账户？';
  document.getElementById('authSwitchLink').textContent =
    isRegisterMode ? '登录' : '注册';
  document.getElementById('authError').textContent = '';
}

async function handleAuth(e) {
  e.preventDefault();
  const username = document.getElementById('authUsername').value.trim();
  const password = document.getElementById('authPassword').value;
  const errorEl = document.getElementById('authError');

  try {
    const fn = isRegisterMode ? API.register : API.login;
    const data = await fn(username, password);

    // 保存 token 和用户名
    localStorage.setItem('token', data.token);
    localStorage.setItem('username', data.user.username);

    // 切换到主界面
    showMainPage();
  } catch (err) {
    errorEl.textContent = err.message;
  }
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('username');
  showAuthPage();
}

function showAuthPage() {
  document.getElementById('authPage').style.display = '';
  document.getElementById('mainPage').style.display = 'none';
  document.getElementById('authForm').reset();
  document.getElementById('authError').textContent = '';
}

function showMainPage() {
  document.getElementById('authPage').style.display = 'none';
  document.getElementById('mainPage').style.display = '';
  document.getElementById('userBadge').textContent =
    '👤 ' + localStorage.getItem('username');
  currentFilter = 'all';
  updateFilterButtons();
  loadTasks();
}

// ═══════════════════════════════════════
// 任务列表渲染
// ═══════════════════════════════════════

let currentFilter = 'all';
let editingTaskId = null; // null = 新建模式，有值 = 编辑模式

const PRIORITY_MAP = {
  high: { label: '高', cls: 'priority-high' },
  medium: { label: '中', cls: 'priority-medium' },
  low: { label: '低', cls: 'priority-low' },
};

const STATUS_MAP = {
  'todo': '待办',
  'in-progress': '进行中',
  'done': '已完成',
};

function renderTasks(tasks) {
  const container = document.getElementById('taskList');

  if (tasks.length === 0) {
    container.innerHTML = '<p class="empty-msg">还没有任务，点「新建任务」开始吧 🚀</p>';
    return;
  }

  container.innerHTML = tasks.map(t => {
    const prio = PRIORITY_MAP[t.priority];
    const isDone = t.status === 'done';
    return `
      <div class="task-card ${isDone ? 'done' : ''}" data-id="${t.id}">
        <div class="task-check" data-action="toggle" data-id="${t.id}" data-status="${t.status}">
          ${isDone ? '✓' : ''}
        </div>
        <div class="task-body" data-action="edit" data-id="${t.id}">
          <div class="task-title">${escapeHtml(t.title)}</div>
          <div class="task-meta">
            <span class="priority-tag ${prio.cls}">${prio.label}</span>
            <span class="status-badge">${STATUS_MAP[t.status]}</span>
            ${t.dueDate ? `<span>📅 ${t.dueDate}</span>` : ''}
            <span>${formatDate(t.createdAt)}</span>
          </div>
        </div>
      </div>`;
  }).join('');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(iso) {
  const d = new Date(iso);
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff/60000)} 分钟前`;
  if (diff < 86400000) return `${Math.floor(diff/3600000)} 小时前`;
  return d.toLocaleDateString('zh-CN');
}

// ═══════════════════════════════════════
// 任务操作
// ═══════════════════════════════════════

async function loadTasks() {
  try {
    const tasks = await API.getTasks(currentFilter);
    renderTasks(tasks);
  } catch (err) {
    if (err.message !== '登录过期') console.error(err);
  }
}

/** 点击任务列表：切换状态 或 打开编辑 */
document.getElementById('taskList').addEventListener('click', async (e) => {
  const action = e.target.closest('[data-action]');
  if (!action) return;
  const id = action.dataset.id;

  if (action.dataset.action === 'toggle') {
    const newStatus = action.dataset.status === 'done' ? 'todo' : 'done';
    await API.updateTask(id, { status: newStatus });
    loadTasks();
  } else if (action.dataset.action === 'edit') {
    openEditModal(id);
  }
});

/** 筛选按钮 */
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentFilter = btn.dataset.status;
    updateFilterButtons();
    loadTasks();
  });
});

function updateFilterButtons() {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.status === currentFilter);
  });
}

// ═══════════════════════════════════════
// 弹窗：新建 / 编辑
// ═══════════════════════════════════════

const modalOverlay = document.getElementById('modalOverlay');

function openNewModal() {
  editingTaskId = null;
  document.getElementById('modalTitle').textContent = '新建任务';
  document.getElementById('taskForm').reset();
  document.getElementById('taskStatus').value = 'todo';
  document.getElementById('taskPriority').value = 'medium';
  document.getElementById('btnDeleteTask').style.display = 'none';
  modalOverlay.classList.add('active');
  document.getElementById('taskTitle').focus();
}

async function openEditModal(id) {
  editingTaskId = id;
  // 从已加载的列表中找到任务数据
  // 简单做法：用 fetch 获取所有任务，找到对应 id
  try {
    const tasks = await API.getTasks('all');
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    document.getElementById('modalTitle').textContent = '编辑任务';
    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskDesc').value = task.description || '';
    document.getElementById('taskPriority').value = task.priority;
    document.getElementById('taskStatus').value = task.status;
    document.getElementById('taskDueDate').value = task.dueDate || '';
    document.getElementById('btnDeleteTask').style.display = '';
    modalOverlay.classList.add('active');
    document.getElementById('taskTitle').focus();
  } catch (err) {
    console.error(err);
  }
}

function closeModal() {
  modalOverlay.classList.remove('active');
  editingTaskId = null;
}

async function handleTaskSubmit(e) {
  e.preventDefault();
  const data = {
    title: document.getElementById('taskTitle').value.trim(),
    description: document.getElementById('taskDesc').value.trim(),
    priority: document.getElementById('taskPriority').value,
    status: document.getElementById('taskStatus').value,
    dueDate: document.getElementById('taskDueDate').value || null,
  };

  if (!data.title) return;

  try {
    if (editingTaskId) {
      await API.updateTask(editingTaskId, data);
    } else {
      await API.createTask(data);
    }
    closeModal();
    loadTasks();
  } catch (err) {
    alert(err.message);
  }
}

async function handleDelete() {
  if (!editingTaskId) return;
  if (!confirm('确定要删除这个任务吗？')) return;
  try {
    await API.deleteTask(editingTaskId);
    closeModal();
    loadTasks();
  } catch (err) {
    alert(err.message);
  }
}

// ═══════════════════════════════════════
// 事件绑定
// ═══════════════════════════════════════

document.getElementById('authSwitchLink').addEventListener('click', (e) => {
  e.preventDefault();
  toggleAuthMode();
});

document.getElementById('authForm').addEventListener('submit', handleAuth);

document.getElementById('btnLogout').addEventListener('click', logout);

document.getElementById('btnAdd').addEventListener('click', openNewModal);

document.getElementById('btnCancel').addEventListener('click', closeModal);
modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeModal();
});

document.getElementById('taskForm').addEventListener('submit', handleTaskSubmit);

document.getElementById('btnDeleteTask').addEventListener('click', handleDelete);

// ESC 关闭弹窗
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

// ═══════════════════════════════════════
// 启动 —— 检查是否已登录
// ═══════════════════════════════════════
if (getToken()) {
  showMainPage();
}
