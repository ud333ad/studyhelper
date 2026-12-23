import nodemailer from 'nodemailer';
import { config } from '../config.js';

const transport = config.smtp.host
  ? nodemailer.createTransport({ host: config.smtp.host, port: config.smtp.port, secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined })
  : null;

const layout = (title, text, link, btn) => `
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #dbe7f0;border-radius:16px">
  <h2 style="color:#12304a">${title}</h2><p style="color:#5b6b7a">${text}</p>
  <p><a href="${link}" style="display:inline-block;background:#2a9fd6;color:#fff;padding:12px 24px;border-radius:30px;text-decoration:none;font-weight:bold">${btn}</a></p>
  <p style="color:#999;font-size:12px">Если кнопка не работает, откройте ссылку: ${link}</p></div>`;

// Возвращает ссылку только в режиме разработки без SMTP (чтобы можно было проверить без почты)
export async function sendLinkMail(to, subject, title, text, link, btn) {
  if (!transport) {
    console.log(`\n[MAIL DEV] ${subject} -> ${to}\n${link}\n`);
    return config.isProd ? undefined : link;
  }
  await transport.sendMail({ from: config.smtp.from, to, subject, html: layout(title, text, link, btn) });
}
