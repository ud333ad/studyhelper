import { Router } from 'express';
import { db } from '../db.js';

export const router = Router();

// Аватар автора: из аккаунта заказа на сайте или из аккаунта с привязанным Telegram
const AVATAR = `COALESCE(
  (SELECT u.avatar FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = r.order_id AND u.avatar IS NOT NULL),
  (SELECT u.avatar FROM users u WHERE u.tg_chat_id = r.tg_chat_id AND u.avatar IS NOT NULL LIMIT 1))`;

// Публичный список опубликованных отзывов (отзывы создаются только через Telegram-бота после выполненного заказа)
router.get('/', (_req, res) => {
  const rows = db.prepare(`SELECT r.id, r.name, r.spec, r.stars, r.text, (${AVATAR} IS NOT NULL) AS has_avatar FROM reviews r WHERE r.status = 'published' ORDER BY r.id DESC LIMIT 30`).all();
  const s = db.prepare("SELECT COUNT(*) c, AVG(stars) a FROM reviews WHERE status = 'published'").get();
  res.json({
    reviews: rows.map(({ has_avatar: hasAvatar, ...r }) => ({ ...r, hasAvatar: !!hasAvatar })),
    count: s.c, avg: s.c ? Math.round(s.a * 10) / 10 : null
  });
});

// Картинка отдельным запросом, чтобы не раздувать список отзывов
router.get('/:id/avatar', (req, res) => {
  const row = db.prepare(`SELECT ${AVATAR} AS avatar FROM reviews r WHERE r.id = ? AND r.status = 'published'`).get(Number(req.params.id));
  const m = /^data:(image\/(?:png|jpe?g|webp));base64,(.+)$/.exec(row?.avatar || '');
  if (!m) return res.status(404).end();
  res.set({ 'Content-Type': m[1], 'Cache-Control': 'public, max-age=3600' });
  res.send(Buffer.from(m[2], 'base64'));
});