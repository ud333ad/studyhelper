import { config } from '../config.js';

const API = 'https://api.yookassa.ru/v3';
export const yookassaEnabled = Boolean(config.yookassa.shopId && config.yookassa.secret);
const auth = 'Basic ' + Buffer.from(`${config.yookassa.shopId}:${config.yookassa.secret}`).toString('base64');

async function call(path, { method = 'GET', body, key } = {}) {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: auth, 'Content-Type': 'application/json', ...(key ? { 'Idempotence-Key': key } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000)
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`YooKassa ${r.status}: ${data.description || data.code || ''}`);
  return data;
}

// key (ключ идемпотентности) защищает от дублей при повторном запросе
export const createPayment = (payload, key) => call('/payments', { method: 'POST', body: payload, key });
export const getPayment = (id) => call(`/payments/${encodeURIComponent(id)}`);
