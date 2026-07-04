/**
 * 数据库模块 —— 用 JSON 文件存储数据
 *
 * 为什么用 JSON 文件而不是 MySQL/SQLite？
 * → 零安装、零配置，你可以直接打开 data/ 目录看数据长什么样
 * → 学完 CRUD 概念后，换成任何数据库都是同样的思路
 *
 * 学到的知识：
 * - Node.js fs 模块（文件读写）
 * - UUID 生成
 * - 数组的增删改查操作
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// 数据存放目录
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const TASKS_FILE = path.join(DATA_DIR, 'tasks.json');

// 启动时自动创建 data 目录
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR);
}

/**
 * 读取 JSON 文件，如果文件不存在则返回空数组
 * 用 try/catch 处理文件损坏的情况
 */
function readJSON(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error(`读取 ${filePath} 失败:`, err.message);
  }
  return [];
}

/**
 * 写入 JSON 文件
 * 自动创建目录（防止目录被删后写入失败）
 */
function writeJSON(filePath, data) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

/**
 * 生成唯一 ID
 * crypto.randomUUID() 生成 v4 UUID，比如 "a1b2c3d4-..."
 */
function generateId() {
  return crypto.randomUUID();
}

// ═══════════════════════════════════════
// 用户相关操作
// ═══════════════════════════════════════

function findUserByUsername(username) {
  const users = readJSON(USERS_FILE);
  return users.find(u => u.username === username);
}

function findUserById(id) {
  const users = readJSON(USERS_FILE);
  return users.find(u => u.id === id);
}

function createUser(username, passwordHash) {
  const users = readJSON(USERS_FILE);
  const user = {
    id: generateId(),
    username,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  writeJSON(USERS_FILE, users);
  return user;
}

// ═══════════════════════════════════════
// 任务相关操作 —— CRUD
// ═══════════════════════════════════════

/**
 * 获取某个用户的所有任务
 * 支持按状态过滤
 */
function getTasks(userId, statusFilter) {
  const tasks = readJSON(TASKS_FILE);
  let userTasks = tasks.filter(t => t.userId === userId);

  // 如果传了 statusFilter（"todo" / "in-progress" / "done"），只返回匹配的
  if (statusFilter && statusFilter !== 'all') {
    userTasks = userTasks.filter(t => t.status === statusFilter);
  }

  // 按创建时间倒序排列（最新的在前面）
  userTasks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return userTasks;
}

/** 创建新任务 */
function createTask(userId, data) {
  const tasks = readJSON(TASKS_FILE);
  const task = {
    id: generateId(),
    userId,
    title: data.title,
    description: data.description || '',
    priority: data.priority || 'medium',       // high / medium / low
    status: 'todo',                             // 新建任务默认是"待办"
    dueDate: data.dueDate || null,
    createdAt: new Date().toISOString(),
  };
  tasks.push(task);
  writeJSON(TASKS_FILE, tasks);
  return task;
}

/** 更新任务 */
function updateTask(taskId, userId, updates) {
  const tasks = readJSON(TASKS_FILE);
  const index = tasks.findIndex(t => t.id === taskId && t.userId === userId);
  if (index === -1) return null;

  // 只更新传入的字段（部分更新 / PATCH 语义）
  const allowedFields = ['title', 'description', 'priority', 'status', 'dueDate'];
  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      tasks[index][field] = updates[field];
    }
  }

  writeJSON(TASKS_FILE, tasks);
  return tasks[index];
}

/** 删除任务 */
function deleteTask(taskId, userId) {
  const tasks = readJSON(TASKS_FILE);
  const index = tasks.findIndex(t => t.id === taskId && t.userId === userId);
  if (index === -1) return false;
  tasks.splice(index, 1);
  writeJSON(TASKS_FILE, tasks);
  return true;
}

// 导出函数（其他文件 require('./db') 就能用）
module.exports = {
  findUserByUsername,
  findUserById,
  createUser,
  getTasks,
  createTask,
  updateTask,
  deleteTask,
};
