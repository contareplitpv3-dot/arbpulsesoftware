import fs from 'fs';
import os from 'os';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  salt: string;
  password_hash: string;
  created_at: number;
}

export interface CredentialRow {
  user_id: string;
  exchange_id: string;
  api_key_enc: string;
  api_secret_enc: string;
  passphrase_enc: string | null;
  masked_key: string;
  label: string;
  last_test_ok: number | null; // 1 = ok, 0 = error, null = untested
  last_test_msg: string | null;
  last_tested_at: number | null;
  real_balance_usdt: number | null;
  withdraw_warning: number; // 1 = warning detected
  updated_at: number;
}

function resolveDatabasePath(): string {
  const baseDir = path.resolve(process.cwd(), 'data');
  const requested = process.env.DATABASE_PATH?.trim();
  if (!requested) {
    return path.join(baseDir, 'arbpulse.sqlite');
  }
  const resolved = path.resolve(process.cwd(), requested);
  // Constrict custom relative paths cleanly; allow explicit absolute VPS paths like /app/data/arbpulse.sqlite
  if (!path.isAbsolute(requested) && !resolved.startsWith(baseDir + path.sep) && resolved !== path.join(baseDir, path.basename(resolved))) {
    return path.join(baseDir, path.basename(resolved));
  }
  return resolved;
}

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  let dbPath = resolveDatabasePath();
  let db: DatabaseSync;
  try {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    db = new DatabaseSync(dbPath);
  } catch (err) {
    console.warn('[DB] Primary SQLite path unavailable, falling back to tmpdir:', err);
    dbPath = path.join(os.tmpdir(), 'arbpulse.sqlite');
    db = new DatabaseSync(dbPath);
  }
  try {
    fs.chmodSync(dbPath, 0o600);
  } catch {
    // Ignore chmod failures on filesystems that restrict it
  }

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exchange_credentials (
      user_id TEXT NOT NULL,
      exchange_id TEXT NOT NULL,
      api_key_enc TEXT NOT NULL,
      api_secret_enc TEXT NOT NULL,
      passphrase_enc TEXT,
      masked_key TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      last_test_ok INTEGER,
      last_test_msg TEXT,
      last_tested_at INTEGER,
      real_balance_usdt REAL,
      withdraw_warning INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, exchange_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_revoked_exp ON revoked_tokens(expires_at);
  `);

  dbInstance = db;
  return db;
}

export function findUserByEmail(email: string): UserRow | null {
  const row = getDb()
    .prepare('SELECT id, name, email, salt, password_hash, created_at FROM users WHERE email = ?')
    .get(email) as UserRow | undefined;
  return row ?? null;
}

export function findUserById(id: string): UserRow | null {
  const row = getDb()
    .prepare('SELECT id, name, email, salt, password_hash, created_at FROM users WHERE id = ?')
    .get(id) as UserRow | undefined;
  return row ?? null;
}

export function insertUser(user: UserRow): void {
  getDb()
    .prepare(
      'INSERT INTO users (id, name, email, salt, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(user.id, user.name, user.email, user.salt, user.password_hash, user.created_at);
}

export function isTokenRevoked(jti: string): boolean {
  const row = getDb()
    .prepare('SELECT jti FROM revoked_tokens WHERE jti = ?')
    .get(jti) as { jti: string } | undefined;
  return Boolean(row);
}

export function insertRevokedToken(jti: string, expiresAt: number): void {
  const db = getDb();
  db.prepare('INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)').run(jti, expiresAt);
  db.prepare('DELETE FROM revoked_tokens WHERE expires_at < ?').run(Date.now());
}

export function listCredentialsByUser(userId: string): CredentialRow[] {
  return getDb()
    .prepare(
      `SELECT user_id, exchange_id, api_key_enc, api_secret_enc, passphrase_enc, masked_key, label,
              last_test_ok, last_test_msg, last_tested_at, real_balance_usdt, withdraw_warning, updated_at
       FROM exchange_credentials
       WHERE user_id = ?
       ORDER BY exchange_id ASC`
    )
    .all(userId) as unknown as CredentialRow[];
}

export function getCredential(userId: string, exchangeId: string): CredentialRow | null {
  const row = getDb()
    .prepare(
      `SELECT user_id, exchange_id, api_key_enc, api_secret_enc, passphrase_enc, masked_key, label,
              last_test_ok, last_test_msg, last_tested_at, real_balance_usdt, withdraw_warning, updated_at
       FROM exchange_credentials
       WHERE user_id = ? AND exchange_id = ?`
    )
    .get(userId, exchangeId) as CredentialRow | undefined;
  return row ?? null;
}

export function upsertCredential(input: {
  userId: string;
  exchangeId: string;
  apiKeyEnc: string;
  apiSecretEnc: string;
  passphraseEnc: string | null;
  maskedKey: string;
  label: string;
  updatedAt: number;
}): void {
  getDb()
    .prepare(
      `INSERT INTO exchange_credentials (
         user_id, exchange_id, api_key_enc, api_secret_enc, passphrase_enc, masked_key, label, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, exchange_id) DO UPDATE SET
         api_key_enc = excluded.api_key_enc,
         api_secret_enc = excluded.api_secret_enc,
         passphrase_enc = excluded.passphrase_enc,
         masked_key = excluded.masked_key,
         label = excluded.label,
         last_test_ok = NULL,
         last_test_msg = NULL,
         last_tested_at = NULL,
         real_balance_usdt = NULL,
         withdraw_warning = 0,
         updated_at = excluded.updated_at`
    )
    .run(
      input.userId,
      input.exchangeId,
      input.apiKeyEnc,
      input.apiSecretEnc,
      input.passphraseEnc,
      input.maskedKey,
      input.label,
      input.updatedAt
    );
}

export function updateCredentialTestResult(input: {
  userId: string;
  exchangeId: string;
  ok: boolean;
  message: string;
  balanceUsdt: number | null;
  withdrawWarning: boolean;
  testedAt: number;
}): void {
  getDb()
    .prepare(
      `UPDATE exchange_credentials
       SET last_test_ok = ?, last_test_msg = ?, real_balance_usdt = ?, withdraw_warning = ?, last_tested_at = ?
       WHERE user_id = ? AND exchange_id = ?`
    )
    .run(
      input.ok ? 1 : 0,
      input.message,
      input.balanceUsdt,
      input.withdrawWarning ? 1 : 0,
      input.testedAt,
      input.userId,
      input.exchangeId
    );
}

export function deleteCredential(userId: string, exchangeId: string): boolean {
  const info = getDb()
    .prepare('DELETE FROM exchange_credentials WHERE user_id = ? AND exchange_id = ?')
    .run(userId, exchangeId);
  return info.changes > 0;
}

export function closeDbForTests(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
