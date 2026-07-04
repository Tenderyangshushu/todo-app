/**
 * 认证模块 —— JWT（JSON Web Token）
 *
 * JWT 是什么？
 * → 一段加密字符串，里面存了用户信息
 * → 登录后服务器给你一个 token，存在浏览器 localStorage
 * → 之后每次请求带上它，服务器就知道你是谁了
 *
 * 学到的知识：
 * - bcrypt 密码哈希（永远不存明文密码！）
 * - JWT 的签发和验证
 * - Express 中间件怎么写
 * - HTTP Authorization header
 */
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('./db');

// ⚠️ 生产环境要改成复杂随机字符串 + 环境变量
const JWT_SECRET = 'todo-app-secret-key-change-in-production';
const JWT_EXPIRES_IN = '7d'; // token 7 天有效

/**
 * 注册
 * 1. 检查用户名是否已存在
 * 2. 用 bcrypt 加密密码（哈希后的密码无法还原）
 * 3. 存入数据库
 * 4. 返回 JWT token
 */
function register(req, res) {
  const { username, password } = req.body;

  // 参数校验
  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' });
  }
  if (username.length < 2 || username.length > 20) {
    return res.status(400).json({ error: '用户名需要 2-20 个字符' });
  }
  if (password.length < 4) {
    return res.status(400).json({ error: '密码至少 4 位' });
  }

  // 检查是否已存在
  if (db.findUserByUsername(username)) {
    return res.status(409).json({ error: '用户名已被占用' });
  }

  // 密码哈希 —— 同样的密码每次哈希结果不同，无法逆向
  const passwordHash = bcrypt.hashSync(password, 10);

  const user = db.createUser(username, passwordHash);

  // 签发 JWT
  const token = jwt.sign(
    { userId: user.id, username: user.username },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  res.status(201).json({
    token,
    user: { id: user.id, username: user.username },
  });
}

/**
 * 登录
 * 1. 查找用户
 * 2. bcrypt.compare 比对密码（明文 vs 哈希）
 * 3. 返回 JWT
 */
function login(req, res) {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' });
  }

  const user = db.findUserByUsername(username);
  if (!user) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }

  // bcrypt.compare: 把明文密码和哈希做比对
  const valid = bcrypt.compareSync(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }

  const token = jwt.sign(
    { userId: user.id, username: user.username },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  res.json({
    token,
    user: { id: user.id, username: user.username },
  });
}

/**
 * JWT 鉴权中间件
 *
 * Express 中间件是什么？
 * → 一个函数，在请求到达最终处理函数之前执行
 * → 可以拦截请求、修改 req 对象、决定是否放行
 *
 * 这里的作用：
 * 1. 从请求头取出 token
 * 2. 验证 token 是否合法
 * 3. 把用户信息挂到 req.user 上
 * 4. 调用 next() 放行到下一个处理函数
 * 5. 验证失败则返回 401
 */
function authMiddleware(req, res, next) {
  // 从请求头取出 token
  // 格式：Authorization: Bearer <token>
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: '请先登录' });
  }

  const token = authHeader.split(' ')[1]; // "Bearer xxx" → "xxx"

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // { userId, username } 挂到 req 上
    next();              // 放行！
  } catch (err) {
    return res.status(401).json({ error: '登录已过期，请重新登录' });
  }
}

module.exports = {
  register,
  login,
  authMiddleware,
};
