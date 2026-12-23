import { db } from '../db.js';
import { syncPayment } from './ai.js';

// Уведомление ЮKassa (payment.succeeded). Тело письма не считаем доказательством оплаты:
// статус всегда перепроверяется запросом к API ЮKassa внутри syncPayment.
export async function yookassaWebhook(req, res) {
  const id = req.body?.object?.id;
  if (req.body?.event !== 'payment.succeeded' || !id) return res.sendStatus(200);
  try {
    const job = db.prepare('SELECT * FROM ai_jobs WHERE payment_id = ?').get(String(id));
    if (job) await syncPayment(job);
    res.sendStatus(200);
  } catch (e) {
    console.error('yookassa webhook', e.message);
    res.sendStatus(500); // ЮKassa повторит доставку
  }
}
