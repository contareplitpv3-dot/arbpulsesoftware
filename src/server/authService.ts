import crypto from 'crypto';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
}

interface StoredUser extends PublicUser {
  salt: string;
  passwordHash: string;
}

interface SessionPayload {
  sub: string;
  email: string;
  exp: number;
  jti: string;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const RATE_WINDOW_MS = 1000 * 60 * 5; // 5 minutes
const MAX_ATTEMPTS = 12;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Session signing secret from env, or ephemeral cryptographically random key in memory
const SESSION_SECRET: Buffer = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest()
  : crypto.randomBytes(32);

const usersByEmail = new Map<string, StoredUser>();
const usersById = new Map<string, StoredUser>();
const revokedTokenIds = new Set<string>();
const rateAttempts = new Map<string, { count: number; resetAt: number }>();

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signToken(payload: SessionPayload): string {
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = base64UrlEncode(crypto.createHmac('sha256', SESSION_SECRET).update(body).digest());
  return `${body}.${sig}`;
}

export function verifyToken(token: string): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = base64UrlEncode(crypto.createHmac('sha256', SESSION_SECRET).update(body).digest());
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(body)) as SessionPayload;
    if (
      !parsed ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    if (revokedTokenIds.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    rateAttempts.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function registerUser(input: {
  name?: unknown;
  email?: unknown;
  password?: unknown;
}): { ok: true; token: string; user: PublicUser } | { ok: false; status: number; error: string } {
  const rawEmail = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const rawPassword = typeof input.password === 'string' ? input.password : '';
  const rawName = typeof input.name === 'string' ? input.name.trim() : '';

  if (!rawEmail || rawEmail.length > 120 || !EMAIL_REGEX.test(rawEmail)) {
    return { ok: false, status: 400, error: 'Informe um e-mail válido.' };
  }
  if (rawPassword.length < 6 || rawPassword.length > 128) {
    return { ok: false, status: 400, error: 'A senha precisa ter entre 6 e 128 caracteres.' };
  }
  if (rawName.length > 80) {
    return { ok: false, status: 400, error: 'O nome deve ter no máximo 80 caracteres.' };
  }
  if (usersByEmail.has(rawEmail)) {
    return { ok: false, status: 409, error: 'Este e-mail já está cadastrado. Use a aba Entrar.' };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(rawPassword, salt);
  const displayName = rawName || rawEmail.split('@')[0].slice(0, 32);

  const user: StoredUser = {
    id: crypto.randomUUID(),
    name: displayName,
    email: rawEmail,
    createdAt: Date.now(),
    salt,
    passwordHash,
  };

  usersByEmail.set(rawEmail, user);
  usersById.set(user.id, user);

  const token = signToken({
    sub: user.id,
    email: user.email,
    exp: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomUUID(),
  });

  return { ok: true, token, user: toPublicUser(user) };
}

export function authenticateUser(input: {
  email?: unknown;
  password?: unknown;
}): { ok: true; token: string; user: PublicUser } | { ok: false; status: number; error: string } {
  const rawEmail = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const rawPassword = typeof input.password === 'string' ? input.password : '';

  if (!rawEmail || rawEmail.length > 120 || !EMAIL_REGEX.test(rawEmail)) {
    return { ok: false, status: 400, error: 'Informe um e-mail válido.' };
  }
  if (!rawPassword || rawPassword.length > 128) {
    return { ok: false, status: 400, error: 'Informe sua senha.' };
  }

  const user = usersByEmail.get(rawEmail);
  if (!user) {
    return { ok: false, status: 401, error: 'E-mail ou senha incorretos.' };
  }

  const candidateHash = hashPassword(rawPassword, user.salt);
  const candidateBuf = Buffer.from(candidateHash, 'hex');
  const storedBuf = Buffer.from(user.passwordHash, 'hex');
  if (candidateBuf.length !== storedBuf.length || !crypto.timingSafeEqual(candidateBuf, storedBuf)) {
    return { ok: false, status: 401, error: 'E-mail ou senha incorretos.' };
  }

  const token = signToken({
    sub: user.id,
    email: user.email,
    exp: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomUUID(),
  });

  return { ok: true, token, user: toPublicUser(user) };
}

export function getUserFromToken(token: string): PublicUser | null {
  const payload = verifyToken(token);
  if (!payload) return null;
  const user = usersById.get(payload.sub);
  return user ? toPublicUser(user) : null;
}

export function revokeToken(token: string): void {
  const payload = verifyToken(token);
  if (payload) {
    revokedTokenIds.add(payload.jti);
  }
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const [scheme, token] = authHeader.split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  return token.trim();
}
