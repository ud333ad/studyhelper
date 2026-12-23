import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const dir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(dir, '../../.env') });
const e = process.env;

export const config = {
  dir,
  port: Number(e.PORT) || 3001,
  isProd: e.NODE_ENV === 'production',
  appUrl: (e.APP_URL || 'http://localhost:5173').replace(/\/$/, ''),
  jwtSecret: e.JWT_SECRET || 'dev-secret-change-me',
  dbPath: e.DB_PATH || path.resolve(dir, '../data/app.db'),
  smtp: { host: e.SMTP_HOST, port: Number(e.SMTP_PORT) || 587, user: e.SMTP_USER, pass: e.SMTP_PASS,
    from: e.MAIL_FROM || 'StudyHelp <no-reply@example.com>' },
  reviewsAuto: e.REVIEWS_AUTO_PUBLISH === 'true',
  tg: { token: e.TG_BOT_TOKEN, chat: e.TG_CHAT_ID, proxy: e.TG_PROXY },
  yookassa: { shopId: e.YOOKASSA_SHOP_ID, secret: e.YOOKASSA_SECRET_KEY, receipt: e.YOOKASSA_SEND_RECEIPT === 'true' },
  ai: { key: e.AI_API_KEY, base: (e.AI_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, ''), model: e.AI_MODEL || 'deepseek-chat' }
};

if (config.isProd && config.jwtSecret === 'dev-secret-change-me') throw new Error('Задайте JWT_SECRET в .env');
