import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { ALLOWED_EXCHANGE_IDS, exchangeService } from './src/server/exchangeService';
import {
  authenticateUser,
  checkRateLimit,
  extractBearerToken,
  getUserFromToken,
  registerUser,
  revokeToken,
  type PublicUser,
} from './src/server/authService';
import {
  deleteCredential,
  getCredential,
  getDb,
  listCredentialsByUser,
  updateCredentialTestResult,
  upsertCredential,
  type CredentialRow,
} from './src/server/db';
import {
  decryptSecret,
  encryptSecret,
  isEncryptionKeyPersistent,
  maskApiKey,
} from './src/server/cryptoVault';
import {
  LIVE_TEST_SUPPORTED_EXCHANGES,
  PASSPHRASE_EXCHANGES,
  testExchangeConnection,
} from './src/server/exchangeConnector';
import type { ExchangeCredentialMeta, ExchangeId } from './src/types/arbitrage';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SYMBOL_REGEX = /^[A-Z0-9]{2,10}\/[A-Z]{3,5}$/;

function toCredentialMeta(row: CredentialRow): ExchangeCredentialMeta {
  return {
    exchangeId: row.exchange_id as ExchangeId,
    maskedKey: row.masked_key,
    label: row.label,
    hasPassphrase: Boolean(row.passphrase_enc),
    lastTestOk: row.last_test_ok === null ? null : row.last_test_ok === 1,
    lastTestMsg: row.last_test_msg,
    lastTestedAt: row.last_tested_at,
    realBalanceUsdt: row.real_balance_usdt,
    withdrawWarning: row.withdraw_warning === 1,
    updatedAt: row.updated_at,
  };
}

function requireAuth(req: express.Request, res: express.Response): PublicUser | null {
  const token = extractBearerToken(req.headers.authorization);
  const user = token ? getUserFromToken(token) : null;
  if (!user) {
    res.status(401).json({ error: 'Sessão inválida ou expirada. Entre novamente.' });
    return null;
  }
  return user;
}

async function startServer() {
  // Initialize SQLite schema immediately on boot
  getDb();

  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  // Authentication routes (scrypt password hashing + signed Bearer tokens)
  app.post('/api/auth/register', (req, res) => {
    const emailKey = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(`reg:${ip}:${emailKey}`)) {
      res.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos.' });
      return;
    }

    const result = registerUser({
      name: req.body?.name,
      email: req.body?.email,
      password: req.body?.password,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ token: result.token, user: result.user });
  });

  app.post('/api/auth/login', (req, res) => {
    const emailKey = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(`login:${ip}:${emailKey}`)) {
      res.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos.' });
      return;
    }

    const result = authenticateUser({
      email: req.body?.email,
      password: req.body?.password,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ token: result.token, user: result.user });
  });

  app.get('/api/auth/me', (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    const user = token ? getUserFromToken(token) : null;
    if (!user) {
      res.status(401).json({ error: 'Sessão inválida ou expirada.' });
      return;
    }
    res.json({ user });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    if (token) {
      revokeToken(token);
    }
    res.json({ ok: true });
  });

  // Server info for manual / IP whitelist instructions
  app.get('/api/server/info', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const rawIp = process.env.PUBLIC_SERVER_IP?.trim() || '';
    res.json({
      persistentVaultConfigured: isEncryptionKeyPersistent(),
      sessionSecretConfigured: Boolean(process.env.SESSION_SECRET?.trim()),
      publicServerIp: rawIp || null,
      liveTestSupportedExchanges: Array.from(LIVE_TEST_SUPPORTED_EXCHANGES),
      passphraseExchanges: Array.from(PASSPHRASE_EXCHANGES),
    });
  });

  // Per-user encrypted exchange API credentials (never returns plaintext keys/secrets)
  app.get('/api/credentials', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const rows = listCredentialsByUser(user.id);
    res.json({ credentials: rows.map(toCredentialMeta) });
  });

  app.put('/api/credentials/:exchangeId', async (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;

    const exchangeId = String(req.params.exchangeId ?? '').toLowerCase().trim() as ExchangeId;
    if (!ALLOWED_EXCHANGE_IDS.has(exchangeId)) {
      res.status(400).json({ error: 'Corretora inválida.' });
      return;
    }

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(`cred:${user.id}:${ip}`)) {
      res.status(429).json({ error: 'Muitas alterações em sequência. Aguarde alguns minutos.' });
      return;
    }

    const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
    const apiSecret = typeof req.body?.apiSecret === 'string' ? req.body.apiSecret.trim() : '';
    const passphrase = typeof req.body?.passphrase === 'string' ? req.body.passphrase.trim() : '';
    const label = typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 48) : '';
    const testNow = req.body?.testNow !== false;

    if (apiKey.length < 6 || apiKey.length > 256) {
      res.status(400).json({ error: 'Informe uma API Key válida.' });
      return;
    }
    if (apiSecret.length < 6 || apiSecret.length > 512) {
      res.status(400).json({ error: 'Informe um API Secret válido.' });
      return;
    }
    if (PASSPHRASE_EXCHANGES.has(exchangeId) && (!passphrase || passphrase.length > 128)) {
      res.status(400).json({ error: `A corretora ${exchangeId.toUpperCase()} exige a Passphrase.` });
      return;
    }
    if (passphrase.length > 128) {
      res.status(400).json({ error: 'Passphrase longa demais.' });
      return;
    }

    upsertCredential({
      userId: user.id,
      exchangeId,
      apiKeyEnc: encryptSecret(apiKey),
      apiSecretEnc: encryptSecret(apiSecret),
      passphraseEnc: passphrase ? encryptSecret(passphrase) : null,
      maskedKey: maskApiKey(apiKey),
      label,
      updatedAt: Date.now(),
    });

    if (testNow) {
      const testResult = await testExchangeConnection({
        exchangeId,
        apiKey,
        apiSecret,
        passphrase: passphrase || null,
      });
      updateCredentialTestResult({
        userId: user.id,
        exchangeId,
        ok: testResult.ok,
        message: testResult.message,
        balanceUsdt: testResult.balanceUsdt,
        withdrawWarning: testResult.withdrawWarning,
        testedAt: Date.now(),
      });
    }

    const saved = getCredential(user.id, exchangeId);
    res.json({
      credential: saved ? toCredentialMeta(saved) : null,
    });
  });

  app.post('/api/credentials/:exchangeId/test', async (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;

    const exchangeId = String(req.params.exchangeId ?? '').toLowerCase().trim() as ExchangeId;
    if (!ALLOWED_EXCHANGE_IDS.has(exchangeId)) {
      res.status(400).json({ error: 'Corretora inválida.' });
      return;
    }

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(`credtest:${user.id}:${ip}`)) {
      res.status(429).json({ error: 'Muitos testes seguidos. Aguarde alguns minutos.' });
      return;
    }

    const row = getCredential(user.id, exchangeId);
    if (!row) {
      res.status(404).json({ error: 'Nenhuma chave salva para esta corretora.' });
      return;
    }

    let apiKey: string;
    let apiSecret: string;
    let passphrase: string | null = null;
    try {
      apiKey = decryptSecret(row.api_key_enc);
      apiSecret = decryptSecret(row.api_secret_enc);
      passphrase = row.passphrase_enc ? decryptSecret(row.passphrase_enc) : null;
    } catch {
      res.status(500).json({
        error:
          'Não foi possível descriptografar a chave salva. Verifique se CREDENTIALS_ENCRYPTION_KEY mudou após reiniciar o servidor.',
      });
      return;
    }

    const testResult = await testExchangeConnection({
      exchangeId,
      apiKey,
      apiSecret,
      passphrase,
    });

    updateCredentialTestResult({
      userId: user.id,
      exchangeId,
      ok: testResult.ok,
      message: testResult.message,
      balanceUsdt: testResult.balanceUsdt,
      withdrawWarning: testResult.withdrawWarning,
      testedAt: Date.now(),
    });

    const updated = getCredential(user.id, exchangeId);
    res.json({
      credential: updated ? toCredentialMeta(updated) : null,
      result: testResult,
    });
  });

  app.delete('/api/credentials/:exchangeId', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;

    const exchangeId = String(req.params.exchangeId ?? '').toLowerCase().trim() as ExchangeId;
    if (!ALLOWED_EXCHANGE_IDS.has(exchangeId)) {
      res.status(400).json({ error: 'Corretora inválida.' });
      return;
    }

    deleteCredential(user.id, exchangeId);
    res.json({ ok: true });
  });

  app.get('/api/market/snapshot', (_req, res) => {
    res.json(exchangeService.buildSnapshot());
  });

  // Real-time Server-Sent Events pushing fresh snapshots every 1 second
  app.get('/api/market/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendSnapshot = () => {
      try {
        const snapshot = exchangeService.buildSnapshot();
        res.write(`data: ${JSON.stringify(snapshot)}\n\n`);
      } catch {
        // Ignore write failures on closing socket
      }
    };

    sendSnapshot();
    const interval = setInterval(sendSnapshot, 1000);

    req.on('close', () => {
      clearInterval(interval);
      res.end();
    });
  });

  app.get('/api/market/orderbook', (req, res) => {
    const symbol = String(req.query.symbol ?? '').toUpperCase().trim();
    const buyExchange = String(req.query.buyExchange ?? '').toLowerCase().trim() as ExchangeId;
    const sellExchange = String(req.query.sellExchange ?? '').toLowerCase().trim() as ExchangeId;

    if (!SYMBOL_REGEX.test(symbol)) {
      res.status(400).json({ error: 'Formato de par inválido.' });
      return;
    }
    if (!ALLOWED_EXCHANGE_IDS.has(buyExchange) || !ALLOWED_EXCHANGE_IDS.has(sellExchange)) {
      res.status(400).json({ error: 'Corretora não suportada.' });
      return;
    }

    const book = exchangeService.getOrderBookForPair(symbol, buyExchange, sellExchange);
    if (!book) {
      res.status(404).json({ error: 'Order book não encontrado para este par.' });
      return;
    }
    res.json(book);
  });

  app.post('/api/exchanges/ping/:id', async (req, res) => {
    const id = String(req.params.id ?? '').toLowerCase().trim() as ExchangeId;
    if (!ALLOWED_EXCHANGE_IDS.has(id)) {
      res.status(400).json({ error: 'Corretora inválida.' });
      return;
    }
    const info = await exchangeService.pingExchange(id);
    if (!info) {
      res.status(404).json({ error: 'Corretora não encontrada.' });
      return;
    }
    res.json(info);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ARBPULSE server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
