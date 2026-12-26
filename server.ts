import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { ALLOWED_EXCHANGE_IDS, exchangeService } from './src/server/exchangeService.ts';
import {
  authenticateUser,
  checkRateLimit,
  extractBearerToken,
  getUserFromToken,
  registerUser,
  revokeToken,
  type PublicUser,
} from './src/server/authService.ts';
import {
  deleteCredential,
  getCredential,
  getDb,
  listCredentialsByUser,
  updateCredentialTestResult,
  upsertCredential,
  type CredentialRow,
} from './src/server/db.ts';
import {
  decryptSecret,
  encryptSecret,
  isEncryptionKeyPersistent,
  maskApiKey,
} from './src/server/cryptoVault.ts';
import {
  LIVE_TEST_SUPPORTED_EXCHANGES,
  LIVE_TRADE_SUPPORTED_EXCHANGES,
  PASSPHRASE_EXCHANGES,
  placeSpotMarketOrder,
  testExchangeConnection,
} from './src/server/exchangeConnector.ts';
import type { ExchangeCredentialMeta, ExchangeId, ExecutedTrade } from './src/types/arbitrage.ts';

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
      liveTradeSupportedExchanges: Array.from(LIVE_TRADE_SUPPORTED_EXCHANGES),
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

  app.get('/api/market/orderbook', async (req, res) => {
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

    const book = await exchangeService.getLiveOrderBookForPair(symbol, buyExchange, sellExchange);
    if (!book) {
      res.status(502).json({ error: 'Não foi possível carregar o order book real das corretoras agora.' });
      return;
    }
    res.json(book);
  });

  // Real authenticated spot arbitrage execution (Buy leg + Sell leg using encrypted server-side keys)
  app.post('/api/trade/execute-live', async (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(`live-trade:${user.id}:${ip}`)) {
      res.status(429).json({ error: 'Muitas ordens enviadas em sequência. Aguarde alguns minutos.' });
      return;
    }

    if (req.body?.confirmLive !== true) {
      res.status(400).json({ error: 'Confirmação explícita obrigatória para operação real.' });
      return;
    }

    const symbol = String(req.body?.symbol ?? '').toUpperCase().trim();
    const buyExchange = String(req.body?.buyExchange ?? '').toLowerCase().trim() as ExchangeId;
    const sellExchange = String(req.body?.sellExchange ?? '').toLowerCase().trim() as ExchangeId;
    const capitalUsdt = Number(req.body?.capitalUsdt);
    const network = typeof req.body?.network === 'string' ? req.body.network.slice(0, 24) : 'SPOT';

    if (!SYMBOL_REGEX.test(symbol)) {
      res.status(400).json({ error: 'Par inválido.' });
      return;
    }
    if (!ALLOWED_EXCHANGE_IDS.has(buyExchange) || !ALLOWED_EXCHANGE_IDS.has(sellExchange)) {
      res.status(400).json({ error: 'Corretora inválida.' });
      return;
    }
    if (buyExchange === sellExchange) {
      res.status(400).json({ error: 'Compra e venda precisam ser em corretoras diferentes.' });
      return;
    }
    if (!Number.isFinite(capitalUsdt) || capitalUsdt < 5 || capitalUsdt > 50000) {
      res.status(400).json({ error: 'Capital deve estar entre $5 e $50.000 USDT.' });
      return;
    }
    if (!LIVE_TRADE_SUPPORTED_EXCHANGES.has(buyExchange) || !LIVE_TRADE_SUPPORTED_EXCHANGES.has(sellExchange)) {
      res.status(400).json({
        error: `Execução real via API suportada para: ${Array.from(LIVE_TRADE_SUPPORTED_EXCHANGES).join(', ').toUpperCase()}.`,
      });
      return;
    }

    const buyRow = getCredential(user.id, buyExchange);
    const sellRow = getCredential(user.id, sellExchange);
    if (!buyRow || !sellRow) {
      res.status(400).json({
        error: !buyRow && !sellRow
          ? `Conecte suas chaves de API da ${buyExchange.toUpperCase()} e da ${sellExchange.toUpperCase()} na aba Corretoras.`
          : !buyRow
            ? `Conecte sua chave de API da ${buyExchange.toUpperCase()} na aba Corretoras.`
            : `Conecte sua chave de API da ${sellExchange.toUpperCase()} na aba Corretoras.`,
      });
      return;
    }

    let buyCred: { apiKey: string; apiSecret: string; passphrase: string | null };
    let sellCred: { apiKey: string; apiSecret: string; passphrase: string | null };
    try {
      buyCred = {
        apiKey: decryptSecret(buyRow.api_key_enc),
        apiSecret: decryptSecret(buyRow.api_secret_enc),
        passphrase: buyRow.passphrase_enc ? decryptSecret(buyRow.passphrase_enc) : null,
      };
      sellCred = {
        apiKey: decryptSecret(sellRow.api_key_enc),
        apiSecret: decryptSecret(sellRow.api_secret_enc),
        passphrase: sellRow.passphrase_enc ? decryptSecret(sellRow.passphrase_enc) : null,
      };
    } catch {
      res.status(500).json({
        error: 'Falha ao descriptografar chaves. Verifique CREDENTIALS_ENCRYPTION_KEY no servidor.',
      });
      return;
    }

    // Fetch fresh real order books immediately before firing real market orders
    const liveBook = await exchangeService.getLiveOrderBookForPair(symbol, buyExchange, sellExchange);
    if (!liveBook || liveBook.buyBook.length === 0 || liveBook.sellBook.length === 0) {
      res.status(502).json({ error: 'Order book real indisponível agora para validar o preço.' });
      return;
    }

    const buyRefPrice = liveBook.buyBook[0].price;
    const sellRefPrice = liveBook.sellBook[0].price;

    // Leg 1: real MARKET BUY on buyExchange
    const buyOrder = await placeSpotMarketOrder({
      cred: { exchangeId: buyExchange, ...buyCred },
      symbol,
      side: 'buy',
      quoteAmountUsdt: capitalUsdt,
      refPrice: buyRefPrice,
    });

    if (!buyOrder.ok) {
      res.status(400).json({
        ok: false,
        status: 'failed',
        message: buyOrder.message,
        buyOrder,
      });
      return;
    }

    const qtyToSell =
      buyOrder.executedQty && buyOrder.executedQty > 0
        ? buyOrder.executedQty
        : capitalUsdt / (buyOrder.avgPrice || buyRefPrice);

    // Leg 2: real MARKET SELL on sellExchange (requires base asset balance already held on sellExchange)
    const sellOrder = await placeSpotMarketOrder({
      cred: { exchangeId: sellExchange, ...sellCred },
      symbol,
      side: 'sell',
      baseQty: qtyToSell,
      refPrice: sellRefPrice,
    });

    const buyAvg = buyOrder.avgPrice || buyRefPrice;
    const sellAvg = sellOrder.avgPrice || sellRefPrice;
    const grossSpreadPct = buyAvg > 0 ? ((sellAvg - buyAvg) / buyAvg) * 100 : 0;
    const actualBuyQuote = buyOrder.quoteAmount || capitalUsdt;
    const actualSellQuote = sellOrder.ok ? (sellOrder.quoteAmount || qtyToSell * sellAvg) : 0;
    const estFeesUsdt = actualBuyQuote * 0.002 + (sellOrder.ok ? actualSellQuote * 0.002 : 0);
    const netProfitUsdt = sellOrder.ok ? actualSellQuote - actualBuyQuote - estFeesUsdt : -estFeesUsdt;

    const trade: ExecutedTrade = {
      id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      symbol,
      buyExchange,
      sellExchange,
      capitalUsdt: actualBuyQuote,
      grossSpreadPct,
      effectiveSpreadPct: grossSpreadPct,
      totalSlippagePct: 0,
      totalFeesUsdt: estFeesUsdt,
      netProfitUsdt,
      roiPct: actualBuyQuote > 0 ? (netProfitUsdt / actualBuyQuote) * 100 : 0,
      network,
      origin: 'manual',
      mode: 'live_api',
      status: sellOrder.ok ? 'completed' : 'partial',
      buyOrderId: buyOrder.orderId,
      sellOrderId: sellOrder.orderId,
      note: sellOrder.ok
        ? 'Duas pontas enviadas via API real.'
        : `Compra executada (${buyOrder.orderId}), mas venda falhou: ${sellOrder.message}`,
    };

    res.json({
      ok: sellOrder.ok,
      status: sellOrder.ok ? 'completed' : 'partial',
      message: sellOrder.ok
        ? 'Operação real enviada nas duas corretoras!'
        : `Atenção: compra executada na ${buyExchange.toUpperCase()} (#${buyOrder.orderId}), mas a venda na ${sellExchange.toUpperCase()} falhou: ${sellOrder.message}`,
      buyOrder,
      sellOrder,
      trade,
    });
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
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath =
      path.basename(__dirname) === 'dist' ? __dirname : path.resolve(__dirname, 'dist');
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
