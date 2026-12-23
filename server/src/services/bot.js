import { db } from '../db.js';
import { config } from '../config.js';
import { tgApi, STATUS, esc, formatOrder, orderKeyboard, notifyOrder } from './telegram.js';
import { CALC, DEAD, EXTRAS, calcPrice, parseDeepLink } from '../lib/catalog.js';
import { discountFor } from '../lib/pricing.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isOwner = (id) => config.tg.chat && String(id) === String(config.tg.chat);
const rub = (n) => `${Number(n).toLocaleString('ru-RU')} ₽`;
const chunk = (a, n) => a.reduce((r, x, i) => (i % n ? r[r.length - 1].push(x) : r.push([x]), r), []);
const say = (chat, text, extra = {}) => tgApi('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', ...extra });

// Состояние оформления заказа в чате (в памяти; после перезапуска сервера оформление начинается заново)
const sessions = new Map();
// Владелец в режиме «отправить клиенту»: chat владельца -> id заказа
const sending = new Map();

const userByChat = (chat) => db.prepare('SELECT * FROM users WHERE tg_chat_id = ?').get(String(chat));
const discountOf = (u) => u ? discountFor(db.prepare('SELECT COUNT(*) c FROM users WHERE referred_by = ? AND verified = 1').get(u.id).c) : 0;

function loadOrder(id) {
  const o = db.prepare('SELECT o.*, u.email AS user_email, u.tg_chat_id AS user_tg FROM orders o LEFT JOIN users u ON u.id = o.user_id WHERE o.id = ?').get(id);
  if (!o) return null;
  return { id: o.id, name: o.name, contact: o.contact, type: o.type, details: o.details, estimate: o.estimate,
    status: o.status, calc: o.payload ? JSON.parse(o.payload) : null, user: o.user_email, source: o.source,
    tgChat: o.tg_chat_id || o.user_tg || null, filesCount: o.files ? JSON.parse(o.files).length : 0 };
}

// Экран: редактируем сообщение с кнопкой, а если не получилось, отправляем новое
async function screen(ctx, text, kb) {
  const extra = kb ? { reply_markup: kb } : {};
  if (ctx.msg) {
    const r = await tgApi('editMessageText', { chat_id: ctx.chat, message_id: ctx.msg, text, parse_mode: 'HTML', ...extra });
    if (r?.ok || /not modified/.test(r?.description || '')) return;
  }
  return say(ctx.chat, text, extra);
}

// ---- Отзывы: оставить можно только по выполненному заказу, один отзыв на заказ ----
const reviewable = (chat, orderId) => {
  const u = userByChat(chat);
  const o = db.prepare("SELECT * FROM orders WHERE id = ? AND status = 'done' AND (tg_chat_id = ? OR (user_id IS NOT NULL AND user_id = ?))").get(Number(orderId), String(chat), u?.id ?? -1);
  return o && !db.prepare('SELECT 1 FROM reviews WHERE order_id = ?').get(o.id) ? o : null;
};
const reviewKb = (id, status) => ({ inline_keyboard: [[status === 'published'
  ? { text: '🚫 Снять с сайта', callback_data: `rvm:${id}:hide` }
  : { text: '✅ Опубликовать на сайте', callback_data: `rvm:${id}:pub` }]] });
const inviteReview = (chat, orderId) => say(chat, `🎉 <b>Заказ #${orderId} готов!</b>\nБудем благодарны за отзыв: он поможет другим студентам.`, {
  reply_markup: { inline_keyboard: [[{ text: '⭐ Оставить отзыв', callback_data: `rv:${orderId}` }]] }
});

async function saveReview(ctx, from, rv, text) {
  const o = reviewable(ctx.chat, rv.orderId);
  sessions.delete(String(ctx.chat));
  if (!o) return say(ctx.chat, 'Отзыв по этому заказу уже оставлен или недоступен.');
  const status = config.reviewsAuto ? 'published' : 'pending';
  const name = from.first_name || o.name || 'Клиент';
  const r = db.prepare('INSERT INTO reviews (order_id, name, spec, stars, text, tg_chat_id, status) VALUES (?,?,?,?,?,?,?)')
    .run(o.id, name, o.type, rv.stars, text || '', String(ctx.chat), status);
  await say(ctx.chat, config.reviewsAuto ? '💙 Спасибо! Отзыв уже на сайте.' : '💙 Спасибо за отзыв! Он появится на сайте после проверки.');
  if (config.tg.chat) {
    await say(config.tg.chat, `⭐ <b>Новый отзыв</b> · заказ #${o.id}\n${'★'.repeat(rv.stars)}${'☆'.repeat(5 - rv.stars)}\n👤 ${esc(name)} · ${esc(o.type)}${text ? `\n«${esc(text)}»` : ''}\n\n${status === 'published' ? 'Опубликован на сайте' : 'Ожидает вашего решения'}`,
      { reply_markup: reviewKb(r.lastInsertRowid, status) });
  }
}

const cancelRow = [{ text: '✖ Отмена', callback_data: 'o:no' }];

function summary(d, disc) {
  const c = CALC[d.type], p = calcPrice({ ...d, discount: disc });
  return [
    `📌 <b>${esc(c.n)}</b> · ${d.volume} ${esc(c.unit)}`,
    `⏱ Срок: ${DEAD[d.deadline][0]}${p.mult > 1 ? ` (×${p.mult})` : ''}`,
    `➕ Допы: ${p.extras.length ? esc(p.extras.map((e) => e.label).join(', ')) : 'нет'}`,
    ...(d.details ? [`📝 ${esc(d.details)}`] : []),
    ...(d.files?.length ? [`📎 Файлов: ${d.files.length}`] : []),
    `💰 Ориентировочно: <b>${rub(p.final)}</b>${disc ? ` (скидка ${disc}%)` : ''}`
  ].join('\n');
}

const menuKb = () => ({
  inline_keyboard: [
    [{ text: '🛒 Заказать работу', callback_data: 'o:new' }],
    [{ text: '📋 Мои заказы', callback_data: 'my' }],
    ...(/^https:/.test(config.appUrl) ? [[{ text: '🌐 Открыть сайт', url: config.appUrl }]] : [])
  ]
});

const askType = (ctx) => screen(ctx, '🛒 <b>Что нужно сделать?</b>', {
  inline_keyboard: [...chunk(Object.entries(CALC).map(([k, c]) => ({ text: `${c.ic} ${c.n}`, callback_data: `o:t:${k}` })), 2), cancelRow]
});
const askVolume = (ctx, d) => {
  const c = CALC[d.type];
  return screen(ctx, `📏 <b>Объём</b>: сколько ${esc(c.unit)}?\nВыберите кнопкой или напишите число от ${c.min} до ${c.max}.`, {
    inline_keyboard: [[c.min, c.def, c.max].map((n) => ({ text: `${n} ${c.unit}`, callback_data: `o:v:${n}` })), cancelRow]
  });
};
const askDeadline = (ctx) => screen(ctx, '⏱ <b>Срок сдачи</b>', {
  inline_keyboard: [...chunk(DEAD.map((v, i) => ({ text: v[0] + (v[1] > 1 ? ` ×${v[1]}` : ''), callback_data: `o:d:${i}` })), 2), cancelRow]
});
const askExtras = (ctx, d) => screen(ctx, '➕ <b>Дополнительно</b> (можно выбрать несколько)', {
  inline_keyboard: [
    ...EXTRAS.filter((e) => e.types.includes(d.type)).map((e) => [{ text: `${d.extras.includes(e.id) ? '☑' : '☐'} ${e.label} +${e.price} ₽`, callback_data: `o:x:${e.id}` }]),
    [{ text: 'Далее →', callback_data: 'o:xd' }], cancelRow
  ]
});
const askDetails = (ctx, text, next = 'Пропустить →') => screen(ctx, text, {
  inline_keyboard: [[{ text: next, callback_data: 'o:skip' }], [{ text: '🔄 Изменить параметры', callback_data: 'o:re' }, cancelRow[0]]]
});
const askConfirm = (ctx, d) => screen(ctx, `🧾 <b>Проверьте заказ</b>\n\n${summary(d, discountOf(userByChat(ctx.chat)))}\n\n<i>Итоговая цена уточняется после просмотра задания.</i>`, {
  inline_keyboard: [[{ text: '✅ Оформить заказ', callback_data: 'o:ok' }], [{ text: '🔄 Заново', callback_data: 'o:re' }, cancelRow[0]]]
});

function startOrder(ctx) {
  sessions.set(String(ctx.chat), { step: 'type', d: { extras: [] } });
  return askType(ctx);
}

async function showMy(ctx) {
  const u = userByChat(ctx.chat);
  const rows = db.prepare('SELECT id, type, estimate, status FROM orders WHERE tg_chat_id = ? OR (user_id IS NOT NULL AND user_id = ?) ORDER BY id DESC LIMIT 8').all(String(ctx.chat), u?.id ?? -1);
  await say(ctx.chat, rows.length
    ? '📋 <b>Ваши заказы</b>\n\n' + rows.map((r) => `#${r.id} · ${esc(r.type)}${r.estimate ? ` · ~${rub(r.estimate)}` : ''}\n${STATUS[r.status] || r.status}`).join('\n\n')
    : 'Заказов пока нет. Нажмите /order, чтобы оформить первый.');
}

async function submit(ctx, from) {
  const s = sessions.get(String(ctx.chat));
  if (!s?.d?.type || s.d.volume == null || s.d.deadline == null) return screen(ctx, 'Сессия истекла. Нажмите /order, чтобы начать заново.');
  const d = s.d, u = userByChat(ctx.chat), disc = discountOf(u), c = CALC[d.type], p = calcPrice({ ...d, discount: disc });
  const calc = { typeName: c.n, volume: d.volume, unit: c.unit, deadline: DEAD[d.deadline][0], mult: p.mult,
    extras: p.extras.map((e) => e.label), estimate: p.final, discount: disc };
  const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || 'Клиент';
  const contact = from.username ? `@${from.username}` : `Telegram ID ${from.id}`;
  const r = db.prepare('INSERT INTO orders (user_id, name, contact, type, details, estimate, payload, tg_chat_id, source, files) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(u?.id ?? null, name, contact, c.n, d.details || '', p.final, JSON.stringify(calc), String(ctx.chat), 'telegram', d.files?.length ? JSON.stringify(d.files) : null);
  sessions.delete(String(ctx.chat));
  await screen(ctx, `✅ <b>Заказ #${r.lastInsertRowid} оформлен</b>\n\n${summary(d, disc)}\n\nМы напишем вам здесь, в Telegram. Статус: /my`);
  await notifyOrder(loadOrder(r.lastInsertRowid));
  // Файлы клиента пересылаются владельцу по file_id (тот же бот)
  for (const f of d.files || []) {
    if (!config.tg.chat) break;
    await tgApi(f.t === 'photo' ? 'sendPhoto' : 'sendDocument', { chat_id: config.tg.chat, [f.t === 'photo' ? 'photo' : 'document']: f.id, caption: `📎 К заказу #${r.lastInsertRowid}` });
  }
}

async function onStart(chat, payload) {
  if (!config.tg.chat) {
    return say(chat, `Ваш chat_id: <code>${chat}</code>\nВпишите его в .env как <code>TG_CHAT_ID</code> и перезапустите сервер.`);
  }
  if (payload?.startsWith('l_')) {
    const u = db.prepare('SELECT * FROM users WHERE tg_link_code = ?').get(payload.slice(2));
    if (!u) return say(chat, 'Ссылка устарела. Откройте профиль на сайте и нажмите «Привязать Telegram» ещё раз.');
    db.prepare('UPDATE users SET tg_chat_id = NULL WHERE tg_chat_id = ?').run(String(chat));
    db.prepare('UPDATE users SET tg_chat_id = ?, tg_link_code = NULL WHERE id = ?').run(String(chat), u.id);
    return say(chat, `✅ Аккаунт <b>${esc(u.email)}</b> привязан.\nСкидка и заказы теперь общие на сайте и в боте, а статусы будут приходить сюда.`, { reply_markup: menuKb() });
  }
  const link = parseDeepLink(payload);
  if (link) {
    sessions.set(String(chat), { step: 'details', d: { ...link, details: '' } });
    return askDetails({ chat }, `🔗 <b>Параметры из калькулятора на сайте уже заполнены</b>\n\n${summary(link, discountOf(userByChat(chat)))}\n\nНапишите тему и требования одним сообщением, прикрепите методичку (документ или фото) или нажмите «Пропустить».`);
  }
  return say(chat, '👋 Привет! Помогу оформить работу: курсовую, ИП, презентацию, реферат, доклад или контрольную.\n\nЭто займёт около минуты.'
    + (isOwner(chat) ? '\n\n🔧 Вы владелец: /new — необработанные заказы, /orders — последние 10.' : ''), { reply_markup: menuKb() });
}

async function onMessage(m) {
  if (m.chat.type !== 'private') return;
  const chat = m.chat.id, text = (m.text || '').trim(), key = String(chat), ctx = { chat };

  if (text.startsWith('/')) {
    const [cmd, arg] = text.split(/\s+/);
    const name = cmd.replace(/^\//, '').replace(/@.*$/, '').toLowerCase();
    if (name === 'start' || name === 'help') return onStart(chat, arg);
    if (name === 'order') return startOrder(ctx);
    if (name === 'my') return showMy(ctx);
    if (name === 'review') {
      const u = userByChat(chat);
      const rows = db.prepare("SELECT id, type FROM orders WHERE status = 'done' AND (tg_chat_id = ? OR (user_id IS NOT NULL AND user_id = ?)) AND id NOT IN (SELECT order_id FROM reviews) ORDER BY id DESC LIMIT 5").all(key, u?.id ?? -1);
      if (!rows.length) return say(chat, 'Пока нет выполненных заказов, по которым можно оставить отзыв.');
      return say(chat, 'По какому заказу оставить отзыв?', { reply_markup: { inline_keyboard: rows.map((r) => [{ text: `#${r.id} · ${r.type}`, callback_data: `rv:${r.id}` }]) } });
    }
    if (name === 'cancel') { sessions.delete(key); sending.delete(key); return say(chat, 'Отменено. /order — оформить заказ.'); }
    if (name === 'done') { sending.delete(key); return say(chat, 'Отправка клиенту завершена.'); }
    if (!isOwner(chat)) return;
    if (name === 'orders') {
      const rows = db.prepare('SELECT id, type, estimate, status FROM orders ORDER BY id DESC LIMIT 10').all();
      return say(chat, rows.length ? rows.map((r) => `#${r.id} · ${esc(r.type)}${r.estimate ? ` · ~${r.estimate} ₽` : ''} · ${STATUS[r.status] || r.status}`).join('\n') : 'Заказов пока нет.');
    }
    if (name === 'new') {
      const rows = db.prepare("SELECT id FROM orders WHERE status = 'new' ORDER BY id DESC LIMIT 5").all();
      if (!rows.length) return say(chat, 'Новых заказов нет 🎉');
      for (const r of rows) { const o = loadOrder(r.id); await say(chat, formatOrder(o), { reply_markup: orderKeyboard(o) }); }
    }
    return;
  }

  if (isOwner(chat) && sending.has(key)) {
    const o = loadOrder(sending.get(key));
    if (!o?.tgChat) { sending.delete(key); return say(chat, 'У этого клиента нет Telegram, отправить некуда.'); }
    const cap = `📦 Заказ #${o.id}${m.caption ? `\n${esc(m.caption)}` : ''}`;
    let r;
    if (m.document) r = await tgApi('sendDocument', { chat_id: o.tgChat, document: m.document.file_id, caption: cap, parse_mode: 'HTML' });
    else if (m.photo) r = await tgApi('sendPhoto', { chat_id: o.tgChat, photo: m.photo.at(-1).file_id, caption: cap, parse_mode: 'HTML' });
    else if (text) r = await say(o.tgChat, `📦 Заказ #${o.id}\n${esc(text)}`);
    else return;
    return say(chat, r?.ok ? `✅ Отправлено клиенту (заказ #${o.id}). Можно прислать ещё или нажать /done` : '⚠️ Не доставлено: клиент мог заблокировать бота.');
  }

  const s = sessions.get(key);
  const file = m.document ? { t: 'document', id: m.document.file_id, name: m.document.file_name || 'файл' }
    : m.photo ? { t: 'photo', id: m.photo.at(-1).file_id, name: 'фото' } : null;
  if (file) {
    if (!s || !['details', 'confirm'].includes(s.step)) return say(chat, 'Сначала начните оформление: /order. Файлы можно прикрепить на шаге «Тема и требования».');
    s.d.files = [...(s.d.files || []), file].slice(0, 10);
    if (m.caption) s.d.details = `${s.d.details ? s.d.details + '\n' : ''}${m.caption}`.slice(0, 1000);
    if (s.step === 'confirm') return askConfirm(ctx, s.d);
    return askDetails(ctx, `📎 Принято файлов: ${s.d.files.length}. Отправьте ещё, напишите тему или нажмите «Продолжить».`, 'Продолжить →');
  }
  if (s?.step === 'volume') {
    const c = CALC[s.d.type], n = parseInt(text, 10);
    if (!(n >= c.min && n <= c.max)) return say(chat, `Введите число от ${c.min} до ${c.max}.`);
    s.d.volume = n; s.step = 'deadline';
    return askDeadline(ctx);
  }
  if (s?.step === 'review') return saveReview(ctx, m.from, s.rv, text.slice(0, 800));
  if (s?.step === 'details') {
    s.d.details = text.slice(0, 1000); s.step = 'confirm';
    return askConfirm(ctx, s.d);
  }
  return say(chat, 'Нажмите /order, чтобы оформить заказ, или /my, чтобы посмотреть ваши заказы.', { reply_markup: menuKb() });
}

async function onWizard(q, data) {
  const ctx = { chat: q.message.chat.id, msg: q.message.message_id }, key = String(ctx.chat);
  const [, a, v] = data.split(':');
  if (a === 'no') { sessions.delete(key); return screen(ctx, 'Оформление отменено. /order — начать заново.'); }
  if (a === 'new' || a === 're') return startOrder(ctx);
  const s = sessions.get(key);
  if (!s) return screen(ctx, 'Сессия истекла. Нажмите /order, чтобы начать заново.');
  const d = s.d;
  if (a === 't' && CALC[v]) { d.type = v; d.extras = []; s.step = 'volume'; return askVolume(ctx, d); }
  if (a === 'v' && d.type) { d.volume = Math.min(CALC[d.type].max, Math.max(CALC[d.type].min, Number(v) || CALC[d.type].def)); s.step = 'deadline'; return askDeadline(ctx); }
  if (a === 'd' && DEAD[Number(v)]) {
    d.deadline = Number(v);
    if (EXTRAS.some((e) => e.types.includes(d.type))) { s.step = 'extras'; return askExtras(ctx, d); }
  }
  if (a === 'x' && EXTRAS.some((e) => e.id === v && e.types.includes(d.type))) {
    d.extras = d.extras.includes(v) ? d.extras.filter((x) => x !== v) : [...d.extras, v];
    return askExtras(ctx, d);
  }
  if (a === 'd' || a === 'xd') {
    s.step = 'details';
    return askDetails(ctx, '📝 <b>Тема и требования</b>\nНапишите одним сообщением: тема, методичка, требования. Методичку и другие файлы (документ или фото) тоже можно прикрепить сюда. Затем нажмите «Продолжить».', 'Продолжить →');
  }
  if (a === 'skip') { s.step = 'confirm'; return askConfirm(ctx, d); }
  if (a === 'ok') return submit(ctx, q.from);
}

async function onCallback(q) {
  const data = String(q.data || ''), chat = q.message?.chat?.id;
  if (!chat) return tgApi('answerCallbackQuery', { callback_query_id: q.id });

  if (data.startsWith('st:')) {
    const [, id, status] = data.split(':');
    if (!isOwner(chat) || !STATUS[status] || status === 'new') return tgApi('answerCallbackQuery', { callback_query_id: q.id });
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, Number(id));
    const o = loadOrder(Number(id));
    await tgApi('answerCallbackQuery', { callback_query_id: q.id, text: `Статус: ${STATUS[status]}` });
    if (!o) return;
    await tgApi('editMessageText', { chat_id: chat, message_id: q.message.message_id, text: formatOrder(o), parse_mode: 'HTML', reply_markup: orderKeyboard(o) });
    // Клиент (из бота или привязанный аккаунт сайта) получает уведомление о смене статуса
    if (o.tgChat && String(o.tgChat) !== String(chat)) await say(o.tgChat, `📦 Заказ #${o.id}: <b>${STATUS[status]}</b>`);
    if (status === 'done' && o.tgChat && reviewable(o.tgChat, o.id)) await inviteReview(o.tgChat, o.id);
    return;
  }
  if (data.startsWith('rvm:')) {
    const [, id, act] = data.split(':');
    if (!isOwner(chat) || !['pub', 'hide'].includes(act)) return tgApi('answerCallbackQuery', { callback_query_id: q.id });
    const st = act === 'pub' ? 'published' : 'hidden';
    db.prepare('UPDATE reviews SET status = ? WHERE id = ?').run(st, Number(id));
    await tgApi('answerCallbackQuery', { callback_query_id: q.id, text: st === 'published' ? 'Опубликовано на сайте' : 'Скрыто' });
    return tgApi('editMessageReplyMarkup', { chat_id: chat, message_id: q.message.message_id, reply_markup: reviewKb(Number(id), st) });
  }
  if (data.startsWith('rv:') || data.startsWith('rs:') || data === 'rt' || data === 'rc') {
    await tgApi('answerCallbackQuery', { callback_query_id: q.id });
    const ctx = { chat, msg: q.message.message_id }, key = String(chat);
    if (data === 'rc') { sessions.delete(key); return screen(ctx, 'Отменено.'); }
    if (data === 'rt') { const s = sessions.get(key); return s?.rv ? saveReview(ctx, q.from, s.rv, '') : screen(ctx, 'Сессия истекла. Нажмите /review.'); }
    const [kind, id, n] = data.split(':');
    if (!reviewable(chat, id)) return screen(ctx, 'Отзыв по этому заказу уже оставлен или недоступен.');
    if (kind === 'rv') {
      return screen(ctx, `⭐ <b>Оцените заказ #${id}</b>`, { inline_keyboard: [[1, 2, 3, 4, 5].map((i) => ({ text: `${i}⭐`, callback_data: `rs:${id}:${i}` })), [{ text: '✖ Отмена', callback_data: 'rc' }]] });
    }
    sessions.set(key, { step: 'review', rv: { orderId: Number(id), stars: Math.min(5, Math.max(1, Number(n) || 5)) } });
    return screen(ctx, '💬 Напишите пару слов о работе (до 800 символов) или отправьте оценку без текста.', { inline_keyboard: [[{ text: 'Без текста', callback_data: 'rt' }], [{ text: '✖ Отмена', callback_data: 'rc' }]] });
  }
  if (data.startsWith('sf:')) {
    const o = isOwner(chat) ? loadOrder(Number(data.slice(3))) : null;
    if (!o?.tgChat) return tgApi('answerCallbackQuery', { callback_query_id: q.id, text: 'У клиента нет Telegram', show_alert: true });
    sending.set(String(chat), o.id);
    await tgApi('answerCallbackQuery', { callback_query_id: q.id });
    return say(chat, `📤 <b>Отправка клиенту по заказу #${o.id}</b>\nПришлите файл, фото или текст, и я перешлю их клиенту. Когда закончите, нажмите /done.`);
  }
  await tgApi('answerCallbackQuery', { callback_query_id: q.id });
  if (data === 'my') return showMy({ chat });
  if (data.startsWith('o:')) return onWizard(q, data);
}

export async function handleUpdate(u) {
  if (u.message) await onMessage(u.message);
  if (u.callback_query) await onCallback(u.callback_query);
}

// Long polling: публичный адрес и HTTPS не нужны, подходит и для localhost
export function startBot() {
  if (!config.tg.token) { console.log('Telegram-бот выключен: не задан TG_BOT_TOKEN'); return; }
  (async () => {
    const base = [{ command: 'order', description: 'Оформить заказ' }, { command: 'my', description: 'Мои заказы' }, { command: 'review', description: 'Оставить отзыв' }, { command: 'start', description: 'Меню' }, { command: 'cancel', description: 'Отмена' }];
    tgApi('setMyCommands', { commands: base });
    if (config.tg.chat) tgApi('setMyCommands', { commands: [...base, { command: 'new', description: 'Новые заказы (владелец)' }, { command: 'orders', description: 'Все заказы (владелец)' }], scope: { type: 'chat', chat_id: Number(config.tg.chat) } });
    let offset = 0;
    for (;;) {
      const r = await tgApi('getUpdates', { offset, timeout: 30, allowed_updates: ['message', 'callback_query'] });
      if (!r?.ok) { await sleep(5000); continue; }
      for (const u of r.result) {
        offset = u.update_id + 1;
        try { await handleUpdate(u); } catch (e) { console.error('bot', e); }
      }
    }
  })();
  console.log('Telegram-бот запущен (long polling). Напишите ему /start');
}
