import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { db } from '../db.js';
import { config } from '../config.js';
import { createToken, consumeToken } from '../lib/tokens.js';
import { discountFor } from '../lib/pricing.js';
import { sendLinkMail } from '../services/mailer.js';
import { notify } from '../services/telegram.js';
import { requireAuth, setSession } from '../middleware/auth.js';

export const router = Router();
const H = 3600_000;

export function publicUser(u) {
  const refs = db.prepare('SELECT COUNT(*) c FROM users WHERE referred_by = ? AND verified = 1').get(u.id).c;
  return { id: u.id, email: u.email, first: u.first_name, last: u.last_name, avatar: u.avatar, verified: !!u.verified,
    refCode: u.ref_code, refs, discount: discountFor(refs), tgLinked: !!u.tg_chat_id };
}

const registerSchema = z.object({
  first: z.string().trim().min(1).max(50), last: z.string().trim().min(1).max(50),
  email: z.string().trim().toLowerCase().email().max(120), password: z.string().min(6).max(100),
  ref: z.string().max(20).optional()
});
const bad = (res, e) => res.status(400).json({ error: 'Проверьте введённые данные', details: e.issues?.map((i) => i.path.join('.')) });

async function sendVerify(user) {
  const t = createToken(user.id, 'verify', 24 * H);
  return sendLinkMail(user.email, 'Подтвердите почту', 'Добро пожаловать в StudyHelp!',
    'Нажмите кнопку, чтобы подтвердить e-mail. Ссылка действует 24 часа.', `${config.appUrl}/verify?token=${t}`, 'Подтвердить почту');
}

router.post('/register', async (req, res) => {
  const p = registerSchema.safeParse(req.body);
  if (!p.success) return bad(res, p.error);
  const d = p.data;
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(d.email)) return res.status(409).json({ error: 'Такая почта уже зарегистрирована' });
  const referrer = d.ref ? db.prepare('SELECT id FROM users WHERE ref_code = ?').get(d.ref) : null;
  const info = db.prepare('INSERT INTO users (email, pass_hash, first_name, last_name, ref_code, referred_by) VALUES (?,?,?,?,?,?)')
    .run(d.email, bcrypt.hashSync(d.password, 10), d.first, d.last, crypto.randomBytes(4).toString('hex'), referrer?.id ?? null);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  const devLink = await sendVerify(user);
  notify(`👤 Новая регистрация: ${d.first} ${d.last}, ${d.email}`);
  res.status(201).json({ ok: true, devLink });
});

router.post('/verify', (req, res) => {
  const uid = consumeToken(req.body?.token, 'verify');
  if (!uid) return res.status(400).json({ error: 'Ссылка недействительна или устарела' });
  db.prepare('UPDATE users SET verified = 1 WHERE id = ?').run(uid);
  setSession(res, uid);
  res.json({ ok: true });
});

router.post('/resend', async (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE email = ? AND verified = 0').get(String(req.body?.email || '').toLowerCase());
  const devLink = u ? await sendVerify(u) : undefined;
  res.json({ ok: true, devLink });
});

router.post('/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!u || !bcrypt.compareSync(String(req.body?.password || ''), u.pass_hash)) return res.status(401).json({ error: 'Неверная почта или пароль' });
  if (!u.verified) return res.status(403).json({ error: 'Подтвердите почту: мы отправили письмо со ссылкой', code: 'NOT_VERIFIED' });
  setSession(res, u.id);
  res.json({ user: publicUser(u) });
});

router.post('/logout', (_req, res) => { res.clearCookie('token'); res.json({ ok: true }); });

router.post('/forgot', async (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(String(req.body?.email || '').trim().toLowerCase());
  let devLink;
  if (u) {
    const t = createToken(u.id, 'reset', H);
    devLink = await sendLinkMail(u.email, 'Сброс пароля', 'Сброс пароля',
      'Нажмите кнопку, чтобы задать новый пароль. Ссылка действует 1 час.', `${config.appUrl}/reset?token=${t}`, 'Задать новый пароль');
  }
  res.json({ ok: true, devLink }); // ответ одинаковый, чтобы нельзя было узнать, есть ли почта в базе
});

router.post('/reset', (req, res) => {
  const pw = String(req.body?.password || '');
  if (pw.length < 6) return res.status(400).json({ error: 'Пароль минимум 6 символов' });
  const uid = consumeToken(req.body?.token, 'reset');
  if (!uid) return res.status(400).json({ error: 'Ссылка недействительна или устарела' });
  db.prepare('UPDATE users SET pass_hash = ?, verified = 1 WHERE id = ?').run(bcrypt.hashSync(pw, 10), uid);
  res.json({ ok: true });
});

router.get('/me', (req, res, next) => requireAuth(req, res, () => res.json({ user: publicUser(req.user) })));
router.patch('/me', requireAuth, (req, res) => {
  const p = z.object({ first: z.string().trim().min(1).max(50), last: z.string().trim().min(1).max(50) }).safeParse(req.body);
  if (!p.success) return bad(res, p.error);
  db.prepare('UPDATE users SET first_name = ?, last_name = ? WHERE id = ?').run(p.data.first, p.data.last, req.user.id);
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});
router.put('/me/avatar', requireAuth, (req, res) => {
  const a = String(req.body?.avatar || '');
  if (!/^data:image\/(png|jpe?g|webp);base64,/.test(a) || a.length > 400_000) return res.status(400).json({ error: 'Нужна картинка до ~300 КБ' });
  db.prepare('UPDATE users SET avatar = ? WHERE id = ?').run(a, req.user.id);
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});

// Привязка Telegram: сайт выдаёт одноразовый код, бот получает его через t.me/bot?start=l_<код>
router.post('/me/telegram-link', requireAuth, (req, res) => {
  const code = crypto.randomBytes(8).toString('hex');
  db.prepare('UPDATE users SET tg_link_code = ? WHERE id = ?').run(code, req.user.id);
  res.json({ code });
});
router.delete('/me/telegram', requireAuth, (req, res) => {
  db.prepare('UPDATE users SET tg_chat_id = NULL, tg_link_code = NULL WHERE id = ?').run(req.user.id);
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});
