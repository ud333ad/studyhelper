import { Router } from 'express';
import { z } from 'zod';
import path from 'path';
import fs from 'fs';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadsDir } from '../lib/files.js';
import { notify } from '../services/telegram.js';

export const router = Router();
router.use(requireAuth);

const ownOrder = (id, userId) => db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(Number(id), userId);

router.get('/orders', (req, res) => {
  const rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
  const files = db.prepare('SELECT id, name, size, created_at FROM order_files WHERE order_id = ? ORDER BY id');
  const edits = db.prepare('SELECT id, message, status, created_at, done_at FROM order_edits WHERE order_id = ? ORDER BY id');
  res.json({
    orders: rows.map((o) => {
      const e = edits.all(o.id);
      return { id: o.id, type: o.type, details: o.details, estimate: o.estimate, status: o.status, createdAt: o.created_at,
        files: files.all(o.id), edits: e, editsTotal: o.edits_total, editsLeft: Math.max(0, o.edits_total - e.length) };
    })
  });
});

router.get('/files/:fid', (req, res) => {
  const f = db.prepare('SELECT f.* FROM order_files f JOIN orders o ON o.id = f.order_id WHERE f.id = ? AND o.user_id = ?')
    .get(Number(req.params.fid), req.user.id);
  if (!f) return res.status(404).json({ error: 'Файл не найден' });
  const p = path.join(uploadsDir, String(f.order_id), f.stored);
  if (!fs.existsSync(p)) return res.status(404).json({ error: 'Файл не найден' });
  res.download(p, f.name);
});

const editSchema = z.object({ message: z.string().trim().min(5).max(2000) });
router.post('/orders/:id/edits', async (req, res) => {
  const o = ownOrder(req.params.id, req.user.id);
  if (!o) return res.status(404).json({ error: 'Заказ не найден' });
  const p = editSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Опишите, что нужно исправить (минимум 5 символов)' });
  const used = db.prepare('SELECT COUNT(*) AS n FROM order_edits WHERE order_id = ?').get(o.id).n;
  if (used >= o.edits_total) return res.status(403).json({ error: 'Бесплатные правки закончились' });
  db.prepare('INSERT INTO order_edits (order_id, message) VALUES (?, ?)').run(o.id, p.data.message);
  await notify(`✏️ Правка по заказу #${o.id} (${used + 1}/${o.edits_total})\n${req.user.email}\n\n${p.data.message}`);
  res.status(201).json({ ok: true });
});