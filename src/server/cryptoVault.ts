import crypto from 'crypto';

export interface EncryptedSecret {
  version: 'v1';
  payload: string; // v1:<iv_b64>:<tag_b64>:<cipher_b64>
}

const KEY_ENV = process.env.CREDENTIALS_ENCRYPTION_KEY?.trim() || '';
const HAS_PERSISTENT_KEY = KEY_ENV.length >= 16;

// Derive a 32-byte AES-256 key from env secret (supports 64-char hex or arbitrary passphrase).
// Falls back to an ephemeral in-memory key in preview mode when env is unset.
const MASTER_KEY: Buffer = HAS_PERSISTENT_KEY
  ? /^[0-9a-fA-F]{64}$/.test(KEY_ENV)
    ? Buffer.from(KEY_ENV, 'hex')
    : crypto.createHash('sha256').update(KEY_ENV).digest()
  : crypto.randomBytes(32);

export function isEncryptionKeyPersistent(): boolean {
  return HAS_PERSISTENT_KEY;
}

export function encryptSecret(plaintext: string): string {
  if (typeof plaintext !== 'string') {
    throw new Error('Valor inválido para criptografia.');
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', MASTER_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptSecret(stored: string): string {
  if (!stored || typeof stored !== 'string') {
    throw new Error('Credencial criptografada ausente.');
  }
  const parts = stored.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Formato de credencial inválido.');
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  const data = Buffer.from(dataB64, 'base64');
  if (iv.length !== 12 || tag.length !== 16) {
    throw new Error('Metadados criptográficos corrompidos.');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', MASTER_KEY, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return decrypted.toString('utf8');
}

export function maskApiKey(apiKey: string): string {
  const clean = apiKey.trim();
  if (clean.length <= 8) {
    return `${clean.slice(0, 2)}${'•'.repeat(Math.max(4, clean.length - 2))}`;
  }
  return `${clean.slice(0, 4)}••••••${clean.slice(-4)}`;
}
