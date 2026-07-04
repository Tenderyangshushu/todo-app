/**
 * 服务器入口 —— Express 应用
 *
 * 架构总览：
 *   browser → Express server → auth.js（鉴权）→ db.js（数据存取）
 *
 * 学到的知识：
 * - Express 路由组织
 * - RESTful API 设计
 * - 中间件链式调用
 * - 错误处理
 * - 静态文件服务
 */
const express = require('express');
const path = require('path');
const { register, login, authMiddleware } = require('./auth');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// ═══════════════════════════════════════
// 全局中间件
// ═══════════════════════════════════════

// 解析 JSON 请求体（req.body）
app.use(express.json());

// 提供前端静态文件（index.html, style.css, app.js）
app.use(express.static(path.join(__dirname, 'public')));

// ═══════════════════════════════════════
// 认证路由（无需登录）
// ═══════════════════════════════════════

app.post('/api/register', register);
app.post('/api/login', login);

// ═══════════════════════════════════════
// 任务路由（需要登录 —— authMiddleware 拦截）
// ═══════════════════════════════════════

// 获取所有任务
// GET /api/tasks?status=todo  （可选的 status 过滤）
app.get('/api/tasks', authMiddleware, (req, res) => {
  const { status } = req.query;          // ?status=done → req.query.status
  const tasks = db.getTasks(req.user.userId, status);
  res.json(tasks);
});

// 创建任务
app.post('/api/tasks', authMiddleware, (req, res) => {
  const { title } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: '任务标题不能为空' });
  }
  const task = db.createTask(req.user.userId, req.body);
  res.status(201).json(task);
});

// 更新任务
// PUT /api/tasks/:id  →  :id 是路由参数，比如 /api/tasks/abc-123
app.put('/api/tasks/:id', authMiddleware, (req, res) => {
  const task = db.updateTask(req.params.id, req.user.userId, req.body);
  if (!task) {
    return res.status(404).json({ error: '任务不存在' });
  }
  res.json(task);
});

// 删除任务
app.delete('/api/tasks/:id', authMiddleware, (req, res) => {
  const deleted = db.deleteTask(req.params.id, req.user.userId);
  if (!deleted) {
    return res.status(404).json({ error: '任务不存在' });
  }
  res.json({ success: true });
});

// Express 5 静态文件中间件已自动处理 SPA 回退
// 访问 http://localhost:3000/ → 自动返回 public/index.html

// ═══════════════════════════════════════
// 启动！
// ═══════════════════════════════════════
app.listen(PORT, () => {
  console.log(`✅ 任务管理器已启动: http://localhost:${PORT}`);
  console.log('   按 Ctrl+C 停止服务器');
});
