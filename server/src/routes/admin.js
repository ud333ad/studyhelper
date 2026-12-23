import express, { Router } from 'express';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';
import { db } from '../db.js';
import { config } from '../config.js';
import { requireAdmin } from '../middleware/admin.js';
import { uploadsDir, newStored, orderDir, safeName } from '../lib/files.js';
import { tgApi, esc } from '../services/telegram.js';

export const router = Router();
router.use(requireAdmin);

const STATUSES = ['new', 'accepted', 'in_progress', 'done'];
const STATUS_RU = { new: 'Новый', accepted: 'Принят', in_progress: 'В работе', done: 'Готово' };

const loadOrder = (id) => db.prepare('SELECT o.*, u.email AS user_email, u.tg_chat_id AS user_tg FROM orders o LEFT JOIN users u ON u.id = o.user_id WHERE o.id = ?').get(Number(id));
const tell = async (o, text) => {
  const chat = o?.tg_chat_id || o?.user_tg;
  if (!chat) return;
  try { await tgApi('sendMessage', { chat_id: chat, text, parse_mode: 'HTML' }); } catch { /* клиент мог заблокировать бота */ }
};

router.get('/me', (_req, res) => res.json({ admin: true }));

router.get('/orders', (_req, res) => {
  const rows = db.prepare('SELECT o.*, u.email AS user_email FROM orders o LEFT JOIN users u ON u.id = o.user_id ORDER BY o.id DESC LIMIT 200').all();
  const files = db.prepare('SELECT id, name, size, created_at FROM order_files WHERE order_id = ? ORDER BY id');
  const edits = db.prepare('SELECT id, message, status, created_at, done_at FROM order_edits WHERE order_id = ? ORDER BY id');
  res.json({
    orders: rows.map((o) => ({ id: o.id, name: o.name, contact: o.contact, type: o.type, details: o.details, estimate: o.estimate,
      status: o.status, source: o.source, createdAt: o.created_at, userEmail: o.user_email, editsTotal: o.edits_total,
      files: files.all(o.id), edits: edits.all(o.id) }))
  });
});

// Загрузка файла клиенту: тело запроса — сам файл, имя в ?name=
router.put('/orders/:id/files', express.raw({ type: () => true, limit: '30mb' }), async (req, res) => {
  const o = loadOrder(req.params.id);
  if (!o) return res.status(404).json({ error: 'Заказ не найден' });
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'Пустой файл' });
  const name = safeName(req.query.name);
  const stored = newStored(name);
  fs.writeFileSync(path.join(orderDir(o.id), stored), req.body);
  db.prepare('INSERT INTO order_files (order_id, name, stored, size) VALUES (?,?,?,?)').run(o.id, name, stored, req.body.length);
  await tell(o, `📦 К заказу #${o.id} добавлен файл: <b>${esc(name)}</b>\nСкачать можно в личном кабинете: ${config.appUrl}/profile`);
  res.status(201).json({ ok: true });
});

router.delete('/files/:fid', (req, res) => {
  const f = db.prepare('SELECT * FROM order_files WHERE id = ?').get(Number(req.params.fid));
  if (!f) return res.status(404).json({ error: 'Файл не найден' });
  try { fs.unlinkSync(path.join(uploadsDir, String(f.order_id), f.stored)); } catch { /* уже удалён */ }
  db.prepare('DELETE FROM order_files WHERE id = ?').run(f.id);
  res.json({ ok: true });
});

const patchSchema = z.object({ status: z.enum(['new', 'accepted', 'in_progress', 'done']).optional(), editsTotal: z.number().int().min(0).max(20).optional() });
router.patch('/orders/:id', async (req, res) => {
  const o = loadOrder(req.params.id);
  if (!o) return res.status(404).json({ error: 'Заказ не найден' });
  const p = patchSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Некорректные данные' });
  if (p.data.status && STATUSES.includes(p.data.status)) {
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(p.data.status, o.id);
    if (p.data.status !== o.status) await tell(o, `📦 Заказ #${o.id}: <b>${STATUS_RU[p.data.status]}</b>`);
  }
  if (p.data.editsTotal != null) db.prepare('UPDATE orders SET edits_total = ? WHERE id = ?').run(p.data.editsTotal, o.id);
  res.json({ ok: true });
});

router.post('/edits/:id/done', async (req, res) => {
  const e = db.prepare('SELECT * FROM order_edits WHERE id = ?').get(Number(req.params.id));
  if (!e) return res.status(404).json({ error: 'Запрос не найден' });
  db.prepare("UPDATE order_edits SET status = 'done', done_at = CURRENT_TIMESTAMP WHERE id = ?").run(e.id);
  const o = loadOrder(e.order_id);
  await tell(o, `✅ Правка по заказу #${o.id} выполнена. Новая версия файла в кабинете: ${config.appUrl}/profile`);
  res.json({ ok: true });
});