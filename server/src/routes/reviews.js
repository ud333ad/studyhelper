import { Router } from 'express';
import { db } from '../db.js';

export const router = Router();

// Публичный список опубликованных отзывов (отзывы создаются только через Telegram-бота после выполненного заказа)
router.get('/', (_req, res) => {
  const reviews = db.prepare("SELECT id, name, spec, stars, text FROM reviews WHERE status = 'published' ORDER BY id DESC LIMIT 30").all();
  const s = db.prepare("SELECT COUNT(*) c, AVG(stars) a FROM reviews WHERE status = 'published'").get();
  res.json({ reviews, count: s.c, avg: s.c ? Math.round(s.a * 10) / 10 : null });
});
