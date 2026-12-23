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
} from './src/server/authService';
import type { ExchangeId } from './src/types/arbitrage';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SYMBOL_REGEX = /^[A-Z0-9]{2,10}\/[A-Z]{3,5}$/;

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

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
