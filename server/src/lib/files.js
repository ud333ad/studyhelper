import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { config } from '../config.js';

// Файлы лежат рядом с базой: server/data/uploads/<id заказа>/
export const uploadsDir = path.join(path.dirname(config.dbPath), 'uploads');;

export const safeName = (name) => {
  const n = String(name || 'file')
    .replace(/[\\/\0]/g, '_')
    .replace(/[^\w.\-() а-яА-ЯёЁ]+/g, '_')
    .trim()
    .slice(0, 120);
  return n || 'file';
};

export const newStored = (name) => crypto.randomBytes(12).toString('hex') + path.extname(safeName(name)).slice(0, 12);

export const orderDir = (orderId) => {
  const dir = path.join(uploadsDir, String(orderId));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};