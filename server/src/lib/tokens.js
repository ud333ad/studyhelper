import crypto from 'crypto';
import { db } from '../db.js';

const hash = (raw) => crypto.createHash('sha256').update(raw).digest('hex');

export function createToken(userId, kind, ttlMs) {
  const raw = crypto.randomBytes(32).toString('hex');
  db.prepare('DELETE FROM tokens WHERE user_id = ? AND kind = ?').run(userId, kind);
  db.prepare('INSERT INTO tokens (token_hash, user_id, kind, expires_at) VALUES (?, ?, ?, ?)')
    .run(hash(raw), userId, kind, Date.now() + ttlMs);
  return raw;
}

export function consumeToken(raw, kind) {
  const row = db.prepare('SELECT * FROM tokens WHERE token_hash = ? AND kind = ? AND expires_at > ?')
    .get(hash(String(raw)), kind, Date.now());
  if (!row) return null;
  db.prepare('DELETE FROM tokens WHERE token_hash = ?').run(row.token_hash);
  return row.user_id;
}
