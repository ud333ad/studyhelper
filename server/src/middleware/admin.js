import '../config.js';
import { requireAuth } from './auth.js';

// Админы задаются в .env: ADMIN_EMAILS=you@mail.ru,friend@mail.ru
const admins = () => (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
export const isAdmin = (u) => !!u && !!u.verified && admins().includes(String(u.email).toLowerCase());

export const requireAdmin = (req, res, next) => requireAuth(req, res, () => {
  if (!isAdmin(req.user)) return res.status(403).json({ error: 'Нет доступа' });
  next();
});