import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { config } from './config.js';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
export const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  pass_hash TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  avatar TEXT,
  verified INTEGER NOT NULL DEFAULT 0,
  ref_code TEXT UNIQUE NOT NULL,
  referred_by INTEGER REFERENCES users(id),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS tokens (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  name TEXT, contact TEXT, type TEXT, details TEXT, estimate INTEGER, payload TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS ai_jobs (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL, pages INTEGER NOT NULL, topic TEXT NOT NULL, specialty TEXT, notes TEXT,
  amount INTEGER NOT NULL,
  payment_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  calls INTEGER NOT NULL DEFAULT 0,
  items TEXT, texts TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// Миграции для баз, созданных в прошлых версиях
for (const sql of [
  'ALTER TABLE orders ADD COLUMN payload TEXT',
  'ALTER TABLE orders ADD COLUMN tg_chat_id TEXT',
  "ALTER TABLE orders ADD COLUMN source TEXT NOT NULL DEFAULT 'site'",
  'ALTER TABLE orders ADD COLUMN files TEXT',
  'ALTER TABLE users ADD COLUMN tg_chat_id TEXT',
  'ALTER TABLE users ADD COLUMN tg_link_code TEXT'
]) { try { db.exec(sql); } catch { /* колонка уже есть */ } }

db.exec(`
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER UNIQUE REFERENCES orders(id),
  name TEXT NOT NULL, spec TEXT, stars INTEGER NOT NULL, text TEXT,
  tg_chat_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);
try { db.exec('ALTER TABLE orders ADD COLUMN edits_total INTEGER NOT NULL DEFAULT 2'); } catch { /* уже есть */ }
db.exec(`
CREATE TABLE IF NOT EXISTS order_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  name TEXT NOT NULL, stored TEXT NOT NULL, size INTEGER NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS order_edits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, done_at TEXT
);
`);