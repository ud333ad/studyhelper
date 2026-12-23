import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db.js';

export function setSession(res, userId) {
  const token = jwt.sign({ uid: userId }, config.jwtSecret, { expiresIn: '7d' });
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax', secure: config.isProd, maxAge: 7 * 864e5 });
}

function load(req) {
  try {
    const { uid } = jwt.verify(req.cookies.token, config.jwtSecret);
    return db.prepare('SELECT * FROM users WHERE id = ?').get(uid) || null;
  } catch { return null; }
}

export const optionalAuth = (req, _res, next) => { req.user = load(req); next(); };
export const requireAuth = (req, res, next) => {
  req.user = load(req);
  if (!req.user) return res.status(401).json({ error: 'Нужно войти в аккаунт' });
  next();
};
