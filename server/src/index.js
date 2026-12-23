import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { config } from './config.js';
import './db.js';
import { router as authRoutes } from './routes/auth.js';
import { router as orderRoutes } from './routes/orders.js';
import { router as aiRoutes } from './routes/ai.js';
import { router as reviewRoutes } from './routes/reviews.js';
import { router as myRoutes } from './routes/my.js';
import { router as adminReviewsRoutes } from './routes/adminReviews.js';
import { router as adminRoutes } from './routes/admin.js';
import { yookassaWebhook } from './routes/yookassaWebhook.js';
import { startBot } from './services/bot.js';

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));

app.use(express.json({ limit: '600kb' }));
app.use(cookieParser());

app.post('/api/yookassa/webhook', yookassaWebhook);

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 300, standardHeaders: true }), authRoutes);
app.use('/api/orders', rateLimit({ windowMs: 60_000, limit: 10 }), orderRoutes);
app.use('/api/reviews', rateLimit({ windowMs: 60_000, limit: 120 }), reviewRoutes);
app.use('/api/ai', rateLimit({ windowMs: 60_000, limit: 120 }), aiRoutes);
app.use('/api/my', rateLimit({ windowMs: 60_000, limit: 120 }), myRoutes);
app.use('/api/admin/reviews', rateLimit({ windowMs: 60_000, limit: 300 }), adminReviewsRoutes);
app.use('/api/admin', rateLimit({ windowMs: 60_000, limit: 300 }), adminRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// В продакшене сервер отдаёт собранный React
const dist = path.resolve(config.dir, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Ошибка сервера' }); });
app.listen(config.port, () => {
  console.log(`API: http://localhost:${config.port}  (${config.isProd ? 'production' : 'development'})`);
  startBot();
});