import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { db } from '../db.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { AI_TYPES, aiAmount, aiItemsCount } from '../lib/pricing.js';
import { makeOutline, makeSection } from '../services/ai.js';
import { notifyAiJob } from '../services/telegram.js';
import { createPayment, getPayment, yookassaEnabled } from '../services/yookassa.js';

export const router = Router();

const schema = z.object({
  type: z.enum(Object.keys(AI_TYPES)), pages: z.number().int(),
  topic: z.string().trim().min(5).max(200), specialty: z.string().trim().max(100).optional().default(''),
  notes: z.string().trim().max(400).optional().default('')
});

const parse = (j) => ({ ...j, items: j.items ? JSON.parse(j.items) : null, texts: j.texts ? JSON.parse(j.texts) : null });
const own = (req, res) => {
  const j = db.prepare('SELECT * FROM ai_jobs WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!j) { res.status(404).json({ error: 'Не найдено' }); return null; }
  return j;
};
const view = (j) => { const p = parse(j); return { id: p.id, status: p.status, type: p.type, typeName: AI_TYPES[p.type].name, pages: p.pages, topic: p.topic, amount: p.amount, items: p.items, texts: p.texts, createdAt: p.created_at }; };

export function markPaid(jobId) {
  const r = db.prepare("UPDATE ai_jobs SET status = 'paid' WHERE id = ? AND status = 'pending'").run(jobId);
  if (r.changes) {
    const j = db.prepare('SELECT * FROM ai_jobs WHERE id = ?').get(jobId);
    const u = db.prepare('SELECT email FROM users WHERE id = ?').get(j.user_id);
    notifyAiJob({ ...j, typeName: AI_TYPES[j.type].name }, u?.email);
  }
}

router.get('/jobs', requireAuth, (req, res) => {
  res.json({ jobs: db.prepare('SELECT * FROM ai_jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT 30').all(req.user.id).map((j) => { const v = view(j); delete v.items; delete v.texts; return v; }) });
});

router.post('/jobs', requireAuth, async (req, res) => {
  const p = schema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Проверьте параметры' });
  const d = p.data, t = AI_TYPES[d.type];
  if (d.pages < t.min || d.pages > t.max) return res.status(400).json({ error: `Объём: от ${t.min} до ${t.max}` });
  const id = crypto.randomUUID(), amount = aiAmount(d.type, d.pages);
  db.prepare('INSERT INTO ai_jobs (id, user_id, type, pages, topic, specialty, notes, amount) VALUES (?,?,?,?,?,?,?,?)')
    .run(id, req.user.id, d.type, d.pages, d.topic, d.specialty, d.notes, amount);

  if (yookassaEnabled) {
    const value = `${amount}.00`;
    const payload = {
      amount: { value, currency: 'RUB' }, capture: true,
      confirmation: { type: 'redirect', return_url: `${config.appUrl}/ai/${id}` },
      description: `ИИ-проект: ${t.name}, ${d.pages}`.slice(0, 128),
      metadata: { job_id: id }
    };
    // Чек 54-ФЗ: включайте YOOKASSA_SEND_RECEIPT=true, если в магазине подключена фискализация
    if (config.yookassa.receipt) {
      payload.receipt = { customer: { email: req.user.email }, items: [{
        description: `ИИ-проект: ${t.name}`.slice(0, 128), quantity: '1.00', amount: { value, currency: 'RUB' },
        vat_code: 1, payment_mode: 'full_payment', payment_subject: 'service' }] };
    }
    try {
      const p = await createPayment(payload, id);
      db.prepare('UPDATE ai_jobs SET payment_id = ? WHERE id = ?').run(p.id, id);
      return res.json({ url: p.confirmation.confirmation_url });
    } catch (e) { console.error(e.message); return res.status(502).json({ error: 'Не удалось создать платёж' }); }
  }
  if (!config.isProd) { markPaid(id); return res.json({ url: `${config.appUrl}/ai/${id}`, demo: true }); }
  res.status(503).json({ error: 'Оплата не настроена' });
});

// Сверяет платёж с ЮKassa: оплачен -> открываем генерацию, отменён -> помечаем
export async function syncPayment(job) {
  if (job.status !== 'pending' || !job.payment_id) return job;
  const p = await getPayment(job.payment_id);
  if (p.status === 'succeeded' && p.paid && p.amount.value === `${job.amount}.00`) markPaid(job.id);
  else if (p.status === 'canceled') db.prepare("UPDATE ai_jobs SET status = 'canceled' WHERE id = ? AND status = 'pending'").run(job.id);
  return db.prepare('SELECT * FROM ai_jobs WHERE id = ?').get(job.id);
}

router.get('/jobs/:id', requireAuth, async (req, res) => {
  let j = own(req, res); if (!j) return;
  if (j.status === 'pending' && yookassaEnabled) {
    try { j = await syncPayment(j); } catch (e) { console.error('yookassa sync', e.message); }
  }
  res.json(view(j));
});

const budgetOk = (j) => j.calls < aiItemsCount(j.type, j.pages) * 2 + 6;

router.post('/jobs/:id/outline', requireAuth, async (req, res) => {
  const j = own(req, res); if (!j) return;
  if (!['paid', 'done'].includes(j.status)) return res.status(402).json({ error: 'Оплата не подтверждена' });
  if (j.items) return res.json({ items: JSON.parse(j.items) });
  if (!budgetOk(j)) return res.status(429).json({ error: 'Лимит запросов исчерпан' });
  db.prepare('UPDATE ai_jobs SET calls = calls + 1 WHERE id = ?').run(j.id);
  try {
    const items = await makeOutline(j);
    db.prepare('UPDATE ai_jobs SET items = ?, texts = ? WHERE id = ?').run(JSON.stringify(items), JSON.stringify(items.map(() => '')), j.id);
    res.json({ items });
  } catch (e) { console.error(e); res.status(502).json({ error: 'Ошибка нейросети, повторите' }); }
});

router.post('/jobs/:id/sections/:i', requireAuth, async (req, res) => {
  let j = own(req, res); if (!j) return;
  if (!['paid', 'done'].includes(j.status)) return res.status(402).json({ error: 'Оплата не подтверждена' });
  const i = Number(req.params.i), items = j.items && JSON.parse(j.items);
  if (!items || !(i >= 0 && i < items.length)) return res.status(400).json({ error: 'Сначала нужен план' });
  const texts = JSON.parse(j.texts || '[]');
  if (texts[i]) return res.json({ text: texts[i] });
  if (!budgetOk(j)) return res.status(429).json({ error: 'Лимит запросов исчерпан' });
  db.prepare('UPDATE ai_jobs SET calls = calls + 1 WHERE id = ?').run(j.id);
  try {
    const text = await makeSection(j, items, i);
    // читаем свежую версию и сохраняем синхронно, чтобы параллельные разделы не затирали друг друга
    const fresh = db.prepare('SELECT texts FROM ai_jobs WHERE id = ?').get(j.id);
    const cur = JSON.parse(fresh.texts || '[]'); cur[i] = text;
    db.prepare('UPDATE ai_jobs SET texts = ?, status = ? WHERE id = ?')
      .run(JSON.stringify(cur), items.every((_, k) => cur[k]) ? 'done' : 'paid', j.id);
    res.json({ text });
  } catch (e) { console.error(e); res.status(502).json({ error: 'Ошибка нейросети, повторите' }); }
});
