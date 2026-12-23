import https from 'node:https';
import { SocksProxyAgent } from 'socks-proxy-agent';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { config } from '../config.js';

// Node не использует прокси из Telegram/системы сам: задайте TG_PROXY в .env
// socks5://host:port, socks5://user:pass@host:port или http://host:port
const agent = !config.tg.proxy ? undefined
  : /^socks/i.test(config.tg.proxy) ? new SocksProxyAgent(config.tg.proxy) : new HttpsProxyAgent(config.tg.proxy);
let lastErr = '';

function post(method, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = https.request({
      hostname: 'api.telegram.org', path: `/bot${config.tg.token}/${method}`, method: 'POST', agent,
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }, timeout: 40_000
    }, (res) => {
      let t = ''; res.on('data', (c) => (t += c));
      res.on('end', () => { try { resolve(JSON.parse(t)); } catch (e) { reject(e); } });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end(data);
  });
}

export const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export const STATUS = { new: '🆕 Новый', accepted: '✅ Принят', in_progress: '🛠 В работе', done: '🏁 Готово' };

export async function tgApi(method, body) {
  if (!config.tg.token) return null;
  try {
    const j = await post(method, body);
    if (!j.ok && !/not modified/.test(j.description || '')) console.error('Telegram', method, j.description);
    return j;
  } catch (e) {
    const msg = `${e.message}${e.code ? ' (' + e.code + ')' : ''}`;
    if (msg !== lastErr) console.error('Telegram недоступен:', method, msg, '— проверьте прокси TG_PROXY в .env');
    lastErr = msg; return null;
  }
}

// Простое текстовое уведомление владельцу
export async function notify(text) {
  if (!config.tg.token || !config.tg.chat) { console.log('[TG dev]', text); return; }
  await tgApi('sendMessage', { chat_id: config.tg.chat, text: String(text).slice(0, 3500) });
}

const tgLink = (contact) => {
  const m = String(contact).trim().match(/^(?:@|https?:\/\/t\.me\/)([A-Za-z0-9_]{4,32})$/);
  return m ? `https://t.me/${m[1]}` : null;
};

// Карточка заказа: всё, что клиент выбрал на сайте
export function formatOrder(o) {
  const c = o.calc;
  const L = [`🛒 <b>Заказ #${o.id}</b> · ${esc(STATUS[o.status] || o.status)}`];
  L.push(o.source === 'telegram' ? '✈️ Источник: Telegram-бот' : '🌐 Источник: сайт');
  L.push(`📌 <b>${esc(c?.typeName || o.type)}</b>${c ? ` · ${c.volume} ${esc(c.unit)}` : ''}`);
  if (c) {
    L.push(`⏱ Срок: ${esc(c.deadline)}${c.mult > 1 ? ` (×${c.mult})` : ''}`);
    L.push(`➕ Допы: ${c.extras.length ? esc(c.extras.join(', ')) : 'нет'}`);
  }
  if (o.estimate) L.push(`💰 Оценка: <b>${Number(o.estimate).toLocaleString('ru-RU')} ₽</b>${c?.discount ? ` (скидка ${c.discount}%)` : ''}`);
  L.push(`👤 ${esc(o.name)} · ${esc(o.contact)}`);
  if (o.user) L.push(`🔑 Аккаунт: ${esc(o.user)}`);
  if (o.details) L.push(`📝 <b>Тема и требования:</b>\n${esc(String(o.details).slice(0, 1500))}`);
  if (o.filesCount) L.push(`📎 Файлов от клиента: ${o.filesCount} (пришли отдельными сообщениями)`);
  return L.join('\n');
}

export function orderKeyboard(o) {
  const btn = (s, label) => ({ text: (o.status === s ? '● ' : '') + label, callback_data: `st:${o.id}:${s}` });
  const rows = [[btn('accepted', '✅ Принять'), btn('in_progress', '🛠 В работу'), btn('done', '🏁 Готово')]];
  const link = tgLink(o.contact) || (o.tgChat ? `tg://user?id=${o.tgChat}` : null);
  if (link) rows.push([{ text: '💬 Написать клиенту', url: link }]);
  if (o.tgChat) rows.push([{ text: '📤 Отправить файл клиенту', callback_data: `sf:${o.id}` }]);
  return { inline_keyboard: rows };
}

export async function notifyOrder(o) {
  const text = formatOrder(o);
  if (!config.tg.token || !config.tg.chat) { console.log('[TG dev]\n' + text.replace(/<[^>]+>/g, '')); return; }
  await tgApi('sendMessage', { chat_id: config.tg.chat, text, parse_mode: 'HTML', reply_markup: orderKeyboard(o) });
}

export async function notifyAiJob(j, email) {
  const L = ['💳 <b>Оплачен ИИ-проект</b>',
    `📌 ${esc(j.typeName)} · ${j.pages}`,
    j.specialty ? `🎓 Специальность: ${esc(j.specialty)}` : null,
    `📝 Тема: ${esc(j.topic)}`,
    j.notes ? `💬 Пожелания: ${esc(j.notes)}` : null,
    `💰 ${j.amount} ₽`,
    email ? `👤 ${esc(email)}` : null].filter(Boolean).join('\n');
  if (!config.tg.token || !config.tg.chat) { console.log('[TG dev]\n' + L.replace(/<[^>]+>/g, '')); return; }
  await tgApi('sendMessage', { chat_id: config.tg.chat, text: L, parse_mode: 'HTML' });
}
