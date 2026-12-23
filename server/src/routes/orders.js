import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { notifyOrder } from '../services/telegram.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';

export const router = Router();

// Всё, что человек выбрал в калькуляторе на сайте
const calcSchema = z.object({
  typeName: z.string().max(60), volume: z.number().int().min(0).max(500), unit: z.string().max(20),
  deadline: z.string().max(30), mult: z.number().min(1).max(5),
  extras: z.array(z.string().max(60)).max(10),
  estimate: z.number().int().min(0).max(1_000_000), discount: z.number().int().min(0).max(100)
});
const schema = z.object({
  name: z.string().trim().min(1).max(80), contact: z.string().trim().min(3).max(120),
  type: z.string().trim().max(60), details: z.string().trim().max(1500).optional().default(''),
  estimate: z.number().int().min(0).max(1_000_000).optional(), calc: calcSchema.optional()
});

router.post('/', optionalAuth, async (req, res) => {
  const p = schema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Заполните имя и контакт' });
  const d = p.data, estimate = d.calc?.estimate ?? d.estimate ?? null;
  const r = db.prepare('INSERT INTO orders (user_id, name, contact, type, details, estimate, payload, tg_chat_id) VALUES (?,?,?,?,?,?,?,?)')
    .run(req.user?.id ?? null, d.name, d.contact, d.type, d.details, estimate, d.calc ? JSON.stringify(d.calc) : null, req.user?.tg_chat_id ?? null);
  await notifyOrder({ id: r.lastInsertRowid, name: d.name, contact: d.contact, type: d.type, details: d.details,
    estimate, status: 'new', calc: d.calc ?? null, user: req.user?.email ?? null, source: 'site', tgChat: req.user?.tg_chat_id ?? null });
  res.status(201).json({ ok: true, id: r.lastInsertRowid });
});

router.get('/mine', requireAuth, (req, res) => {
  res.json({ orders: db.prepare('SELECT id, type, details, estimate, status, source, created_at FROM orders WHERE user_id = ? OR (tg_chat_id IS NOT NULL AND tg_chat_id = ?) ORDER BY id DESC LIMIT 50').all(req.user.id, req.user.tg_chat_id ?? '') });
});
