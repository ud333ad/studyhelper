import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAdmin } from '../middleware/admin.js';

export const router = Router();
router.use(requireAdmin);

router.get('/', (_req, res) => {
  const reviews = db.prepare('SELECT id, order_id AS orderId, name, spec, stars, text, status, created_at AS createdAt FROM reviews ORDER BY id DESC LIMIT 200').all();
  res.json({ reviews });
});

const schema = z.object({ status: z.enum(['published', 'hidden', 'pending']) });
router.patch('/:id', (req, res) => {
  const p = schema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Некорректный статус' });
  const r = db.prepare('UPDATE reviews SET status = ? WHERE id = ?').run(p.data.status, Number(req.params.id));
  if (!r.changes) return res.status(404).json({ error: 'Отзыв не найден' });
  res.json({ ok: true });
});

// Скрытие надёжнее удаления: после удаления клиент снова сможет оставить отзыв по тому же заказу
router.delete('/:id', (req, res) => {
  const r = db.prepare('DELETE FROM reviews WHERE id = ?').run(Number(req.params.id));
  if (!r.changes) return res.status(404).json({ error: 'Отзыв не найден' });
  res.json({ ok: true });
});