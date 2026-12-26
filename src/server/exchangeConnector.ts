import crypto from 'crypto';
import type { ExchangeId } from '../types/arbitrage';

export interface DecryptedCredentialInput {
  exchangeId: ExchangeId;
  apiKey: string;
  apiSecret: string;
  passphrase?: string | null;
}

export interface ExchangeConnectionTestResult {
  ok: boolean;
  message: string;
  balanceUsdt: number | null;
  withdrawWarning: boolean;
}

export const PASSPHRASE_EXCHANGES = new Set<ExchangeId>(['okx', 'kucoin', 'bitget']);

export const LIVE_TEST_SUPPORTED_EXCHANGES = new Set<ExchangeId>([
  'binance',
  'bybit',
  'okx',
  'kucoin',
  'gate',
  'mexc',
  'bitget',
  'htx',
  'kraken',
]);

const REQUEST_TIMEOUT_MS = 6500;

function parseStableTotal(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

async function fetchJsonSafe(url: string, init: RequestInit): Promise<{ status: number; data: any }> {
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function testBinance(apiKey: string, apiSecret: string): Promise<ExchangeConnectionTestResult> {
  const ts = Date.now();
  const query = `timestamp=${ts}&recvWindow=10000`;
  const signature = crypto.createHmac('sha256', apiSecret).update(query).digest('hex');
  const url = `https://api.binance.com/api/v3/account?${query}&signature=${signature}`;
  const { status, data } = await fetchJsonSafe(url, {
    method: 'GET',
    headers: { 'X-MBX-APIKEY': apiKey },
  });

  if (status !== 200 || !data || !Array.isArray(data.balances)) {
    const msg = typeof data?.msg === 'string' ? data.msg : `HTTP ${status}`;
    return { ok: false, message: `Binance recusou a chave: ${msg}`, balanceUsdt: null, withdrawWarning: false };
  }

  let usdt = 0;
  for (const b of data.balances) {
    if (b.asset === 'USDT' || b.asset === 'USDC' || b.asset === 'FDUSD') {
      usdt += parseStableTotal(b.free) + parseStableTotal(b.locked);
    }
  }

  let withdrawWarning = false;
  try {
    const q2 = `timestamp=${Date.now()}&recvWindow=10000`;
    const sig2 = crypto.createHmac('sha256', apiSecret).update(q2).digest('hex');
    const perm = await fetchJsonSafe(
      `https://api.binance.com/sapi/v1/account/apiRestrictions?${q2}&signature=${sig2}`,
      { method: 'GET', headers: { 'X-MBX-APIKEY': apiKey } }
    );
    if (perm.status === 200 && perm.data?.enableWithdrawals === true) {
      withdrawWarning = true;
    }
  } catch {
    // Non-fatal check
  }

  return {
    ok: true,
    message: withdrawWarning
      ? 'Conectada, mas ATENÇÃO: desative a permissão de saque na Binance imediatamente.'
      : 'Conectada com sucesso (Spot / stablecoins lidos).',
    balanceUsdt: Math.round(usdt * 100) / 100,
    withdrawWarning,
  };
}

async function testBybit(apiKey: string, apiSecret: string): Promise<ExchangeConnectionTestResult> {
  const ts = Date.now().toString();
  const recvWindow = '10000';
  const query = 'accountType=UNIFIED';
  const signPayload = `${ts}${apiKey}${recvWindow}${query}`;
  const signature = crypto.createHmac('sha256', apiSecret).update(signPayload).digest('hex');
  const url = `https://api.bybit.com/v5/account/wallet-balance?${query}`;

  const { status, data } = await fetchJsonSafe(url, {
    method: 'GET',
    headers: {
      'X-BAPI-API-KEY': apiKey,
      'X-BAPI-TIMESTAMP': ts,
      'X-BAPI-RECV-WINDOW': recvWindow,
      'X-BAPI-SIGN': signature,
    },
  });

  if (status !== 200 || data?.retCode !== 0) {
    const msg = typeof data?.retMsg === 'string' ? data.retMsg : `HTTP ${status}`;
    return { ok: false, message: `Bybit recusou a chave: ${msg}`, balanceUsdt: null, withdrawWarning: false };
  }

  const list = Array.isArray(data?.result?.list) ? data.result.list : [];
  let total = 0;
  for (const acc of list) {
    if (acc.totalEquity) {
      total += parseStableTotal(acc.totalEquity);
    } else if (Array.isArray(acc.coin)) {
      for (const c of acc.coin) {
        if (c.coin === 'USDT' || c.coin === 'USDC') total += parseStableTotal(c.walletBalance);
      }
    }
  }
  return {
    ok: true,
    message: 'Conectada com sucesso na Bybit (Unified Account).',
    balanceUsdt: Math.round(total * 100) / 100,
    withdrawWarning: false,
  };
}

async function testOkx(apiKey: string, apiSecret: string, passphrase: string): Promise<ExchangeConnectionTestResult> {
  const ts = new Date().toISOString();
  const pathWithQuery = '/api/v5/account/balance';
  const prehash = `${ts}GET${pathWithQuery}`;
  const sign = crypto.createHmac('sha256', apiSecret).update(prehash).digest('base64');

  const { status, data } = await fetchJsonSafe(`https://www.okx.com${pathWithQuery}`, {
    method: 'GET',
    headers: {
      'OK-ACCESS-KEY': apiKey,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-TIMESTAMP': ts,
      'OK-ACCESS-PASSPHRASE': passphrase,
    },
  });

  if (status !== 200 || data?.code !== '0') {
    const msg = typeof data?.msg === 'string' ? data.msg : `HTTP ${status}`;
    return { ok: false, message: `OKX recusou a chave: ${msg}`, balanceUsdt: null, withdrawWarning: false };
  }

  let usdt = 0;
  const rows = Array.isArray(data?.data) ? data.data : [];
  for (const row of rows) {
    if (row.totalEq) {
      usdt += parseStableTotal(row.totalEq);
    } else if (Array.isArray(row.details)) {
      for (const d of row.details) {
        if (d.ccy === 'USDT' || d.ccy === 'USDC') usdt += parseStableTotal(d.eq);
      }
    }
  }
  return {
    ok: true,
    message: 'Conectada com sucesso na OKX.',
    balanceUsdt: Math.round(usdt * 100) / 100,
    withdrawWarning: false,
  };
}

async function testKuCoin(apiKey: string, apiSecret: string, passphrase: string): Promise<ExchangeConnectionTestResult> {
  const ts = Date.now().toString();
  const endpoint = '/api/v1/accounts?type=trade';
  const prehash = `${ts}GET${endpoint}`;
  const sign = crypto.createHmac('sha256', apiSecret).update(prehash).digest('base64');
  const passSign = crypto.createHmac('sha256', apiSecret).update(passphrase).digest('base64');

  const { status, data } = await fetchJsonSafe(`https://api.kucoin.com${endpoint}`, {
    method: 'GET',
    headers: {
      'KC-API-KEY': apiKey,
      'KC-API-SIGN': sign,
      'KC-API-TIMESTAMP': ts,
      'KC-API-PASSPHRASE': passSign,
      'KC-API-KEY-VERSION': '2',
    },
  });

  if (status !== 200 || data?.code !== '200000' || !Array.isArray(data?.data)) {
    const msg = typeof data?.msg === 'string' ? data.msg : `HTTP ${status}`;
    return { ok: false, message: `KuCoin recusou a chave: ${msg}`, balanceUsdt: null, withdrawWarning: false };
  }

  let usdt = 0;
  for (const acc of data.data) {
    if (acc.currency === 'USDT' || acc.currency === 'USDC') {
      usdt += parseStableTotal(acc.balance);
    }
  }
  return {
    ok: true,
    message: 'Conectada com sucesso na KuCoin (conta Trade).',
    balanceUsdt: Math.round(usdt * 100) / 100,
    withdrawWarning: false,
  };
}

async function testGate(apiKey: string, apiSecret: string): Promise<ExchangeConnectionTestResult> {
  const ts = Math.floor(Date.now() / 1000).toString();
  const pathUrl = '/api/v4/spot/accounts';
  const bodyHash = crypto.createHash('sha512').update('').digest('hex');
  const signString = `GET\n${pathUrl}\n\n${bodyHash}\n${ts}`;
  const sign = crypto.createHmac('sha512', apiSecret).update(signString).digest('hex');

  const { status, data } = await fetchJsonSafe(`https://api.gateio.ws${pathUrl}`, {
    method: 'GET',
    headers: {
      KEY: apiKey,
      Timestamp: ts,
      SIGN: sign,
      Accept: 'application/json',
    },
  });

  if (status !== 200 || !Array.isArray(data)) {
    const msg = typeof data?.message === 'string' ? data.message : `HTTP ${status}`;
    return { ok: false, message: `Gate.io recusou a chave: ${msg}`, balanceUsdt: null, withdrawWarning: false };
  }

  let usdt = 0;
  for (const acc of data) {
    if (acc.currency === 'USDT' || acc.currency === 'USDC') {
      usdt += parseStableTotal(acc.available) + parseStableTotal(acc.locked);
    }
  }
  return {
    ok: true,
    message: 'Conectada com sucesso na Gate.io (Spot).',
    balanceUsdt: Math.round(usdt * 100) / 100,
    withdrawWarning: false,
  };
}

async function testMexc(apiKey: string, apiSecret: string): Promise<ExchangeConnectionTestResult> {
  const ts = Date.now();
  const query = `timestamp=${ts}&recvWindow=10000`;
  const signature = crypto.createHmac('sha256', apiSecret).update(query).digest('hex');
  const { status, data } = await fetchJsonSafe(
    `https://api.mexc.com/api/v3/account?${query}&signature=${signature}`,
    { method: 'GET', headers: { 'X-MEXC-APIKEY': apiKey } }
  );

  if (status !== 200 || !Array.isArray(data?.balances)) {
    const msg = typeof data?.msg === 'string' ? data.msg : `HTTP ${status}`;
    return { ok: false, message: `MEXC recusou a chave: ${msg}`, balanceUsdt: null, withdrawWarning: false };
  }

  let usdt = 0;
  for (const b of data.balances) {
    if (b.asset === 'USDT' || b.asset === 'USDC') {
      usdt += parseStableTotal(b.free) + parseStableTotal(b.locked);
    }
  }
  return {
    ok: true,
    message: 'Conectada com sucesso na MEXC (Spot).',
    balanceUsdt: Math.round(usdt * 100) / 100,
    withdrawWarning: false,
  };
}

async function testBitget(apiKey: string, apiSecret: string, passphrase: string): Promise<ExchangeConnectionTestResult> {
  const ts = Date.now().toString();
  const endpoint = '/api/v2/spot/account/assets';
  const prehash = `${ts}GET${endpoint}`;
  const sign = crypto.createHmac('sha256', apiSecret).update(prehash).digest('base64');

  const { status, data } = await fetchJsonSafe(`https://api.bitget.com${endpoint}`, {
    method: 'GET',
    headers: {
      'ACCESS-KEY': apiKey,
      'ACCESS-SIGN': sign,
      'ACCESS-TIMESTAMP': ts,
      'ACCESS-PASSPHRASE': passphrase,
    },
  });

  if (status !== 200 || data?.code !== '00000' || !Array.isArray(data?.data)) {
    const msg = typeof data?.msg === 'string' ? data.msg : `HTTP ${status}`;
    return { ok: false, message: `Bitget recusou a chave: ${msg}`, balanceUsdt: null, withdrawWarning: false };
  }

  let usdt = 0;
  for (const acc of data.data) {
    if (acc.coin === 'USDT' || acc.coin === 'USDC') {
      usdt += parseStableTotal(acc.available) + parseStableTotal(acc.frozen) + parseStableTotal(acc.locked);
    }
  }
  return {
    ok: true,
    message: 'Conectada com sucesso na Bitget (Spot).',
    balanceUsdt: Math.round(usdt * 100) / 100,
    withdrawWarning: false,
  };
}

async function testHtx(apiKey: string, apiSecret: string): Promise<ExchangeConnectionTestResult> {
  const host = 'api.huobi.pro';
  const pathUrl = '/v1/account/accounts';
  const ts = new Date().toISOString().replace(/\.\d{3}Z$/, '');
  const params = new URLSearchParams({
    AccessKeyId: apiKey,
    SignatureMethod: 'HmacSHA256',
    SignatureVersion: '2',
    Timestamp: ts,
  });
  const sorted = Array.from(params.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  const payload = `GET\n${host}\n${pathUrl}\n${sorted}`;
  const sign = crypto.createHmac('sha256', apiSecret).update(payload).digest('base64');

  const { status, data } = await fetchJsonSafe(
    `https://${host}${pathUrl}?${sorted}&Signature=${encodeURIComponent(sign)}`,
    { method: 'GET' }
  );

  if (status !== 200 || data?.status !== 'ok') {
    const msg = typeof data?.['err-msg'] === 'string' ? data['err-msg'] : `HTTP ${status}`;
    return { ok: false, message: `HTX recusou a chave: ${msg}`, balanceUsdt: null, withdrawWarning: false };
  }
  return {
    ok: true,
    message: 'Conectada com sucesso na HTX.',
    balanceUsdt: null,
    withdrawWarning: false,
  };
}

async function testKraken(apiKey: string, apiSecret: string): Promise<ExchangeConnectionTestResult> {
  const pathUrl = '/0/private/Balance';
  const nonce = (Date.now() * 1000).toString();
  const body = `nonce=${nonce}`;
  const sha256 = crypto.createHash('sha256').update(nonce + body).digest();
  let secretBuf: Buffer;
  try {
    secretBuf = Buffer.from(apiSecret, 'base64');
  } catch {
    return { ok: false, message: 'Chave secreta da Kraken deve estar em Base64 válido.', balanceUsdt: null, withdrawWarning: false };
  }
  const sig = crypto
    .createHmac('sha512', secretBuf)
    .update(Buffer.concat([Buffer.from(pathUrl), sha256]))
    .digest('base64');

  const { status, data } = await fetchJsonSafe(`https://api.kraken.com${pathUrl}`, {
    method: 'POST',
    headers: {
      'API-Key': apiKey,
      'API-Sign': sig,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });

  if (status !== 200 || (Array.isArray(data?.error) && data.error.length > 0)) {
    const msg = Array.isArray(data?.error) && data.error.length > 0 ? data.error[0] : `HTTP ${status}`;
    return { ok: false, message: `Kraken recusou a chave: ${msg}`, balanceUsdt: null, withdrawWarning: false };
  }

  const res = data?.result ?? {};
  const usdt = parseStableTotal(res.USDT) + parseStableTotal(res.ZUSD) + parseStableTotal(res.USDC);
  return {
    ok: true,
    message: 'Conectada com sucesso na Kraken.',
    balanceUsdt: Math.round(usdt * 100) / 100,
    withdrawWarning: false,
  };
}

export async function testExchangeConnection(
  input: DecryptedCredentialInput
): Promise<ExchangeConnectionTestResult> {
  try {
    switch (input.exchangeId) {
      case 'binance':
        return await testBinance(input.apiKey, input.apiSecret);
      case 'bybit':
        return await testBybit(input.apiKey, input.apiSecret);
      case 'okx':
        if (!input.passphrase) {
          return { ok: false, message: 'A OKX exige o campo Passphrase.', balanceUsdt: null, withdrawWarning: false };
        }
        return await testOkx(input.apiKey, input.apiSecret, input.passphrase);
      case 'kucoin':
        if (!input.passphrase) {
          return { ok: false, message: 'A KuCoin exige o campo Passphrase.', balanceUsdt: null, withdrawWarning: false };
        }
        return await testKuCoin(input.apiKey, input.apiSecret, input.passphrase);
      case 'gate':
        return await testGate(input.apiKey, input.apiSecret);
      case 'mexc':
        return await testMexc(input.apiKey, input.apiSecret);
      case 'bitget':
        if (!input.passphrase) {
          return { ok: false, message: 'A Bitget exige o campo Passphrase.', balanceUsdt: null, withdrawWarning: false };
        }
        return await testBitget(input.apiKey, input.apiSecret, input.passphrase);
      case 'htx':
        return await testHtx(input.apiKey, input.apiSecret);
      case 'kraken':
        return await testKraken(input.apiKey, input.apiSecret);
      default:
        return {
          ok: true,
          message:
            'Credencial salva e criptografada com segurança. Teste automático de saldo ao vivo disponível para Binance, Bybit, OKX, KuCoin, Gate.io, MEXC, Bitget, HTX e Kraken.',
          balanceUsdt: null,
          withdrawWarning: false,
        };
    }
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'erro de rede';
    return {
      ok: false,
      message: `Não foi possível falar com a corretora agora (${rawMsg}). Verifique IP autorizado e conexão.`,
      balanceUsdt: null,
      withdrawWarning: false,
    };
  }
}

export const LIVE_TRADE_SUPPORTED_EXCHANGES = new Set<ExchangeId>([
  'binance',
  'bybit',
  'okx',
  'kucoin',
  'gate',
  'mexc',
  'bitget',
]);

export interface SpotMarketOrderInput {
  cred: DecryptedCredentialInput;
  symbol: string; // e.g. NEAR/USDT
  side: 'buy' | 'sell';
  quoteAmountUsdt?: number; // used on buy side
  baseQty?: number; // used on sell side
  refPrice: number; // used only for rounding / fallback quote calc
}

export interface SpotMarketOrderResult {
  ok: boolean;
  exchangeId: ExchangeId;
  side: 'buy' | 'sell';
  orderId?: string;
  executedQty?: number;
  avgPrice?: number;
  quoteAmount?: number;
  message: string;
}

function roundStep(val: number, decimals: number): string {
  const factor = 10 ** decimals;
  return (Math.floor(val * factor) / factor).toFixed(decimals);
}

function qtyDecimalsForPrice(price: number): number {
  if (price >= 10000) return 5;
  if (price >= 1000) return 4;
  if (price >= 10) return 3;
  if (price >= 1) return 2;
  return 1;
}

async function placeBinanceOrder(input: SpotMarketOrderInput): Promise<SpotMarketOrderResult> {
  const [base, quote] = input.symbol.split('/');
  const pair = `${base}${quote}`;
  const ts = Date.now();
  const params = new URLSearchParams({
    symbol: pair,
    side: input.side.toUpperCase(),
    type: 'MARKET',
    timestamp: String(ts),
    recvWindow: '10000',
  });
  if (input.side === 'buy') {
    params.set('quoteOrderQty', roundStep(input.quoteAmountUsdt ?? 0, 2));
  } else {
    params.set('quantity', roundStep(input.baseQty ?? 0, qtyDecimalsForPrice(input.refPrice)));
  }
  const query = params.toString();
  const sig = crypto.createHmac('sha256', input.cred.apiSecret).update(query).digest('hex');
  const { status, data } = await fetchJsonSafe(`https://api.binance.com/api/v3/order?${query}&signature=${sig}`, {
    method: 'POST',
    headers: { 'X-MBX-APIKEY': input.cred.apiKey },
  });
  if (status !== 200 || !data?.orderId) {
    const msg = typeof data?.msg === 'string' ? data.msg : `HTTP ${status}`;
    return { ok: false, exchangeId: 'binance', side: input.side, message: `Binance recusou a ordem: ${msg}` };
  }
  const executedQty = Number(data.executedQty) || undefined;
  const quoteAmount = Number(data.cummulativeQuoteQty) || undefined;
  const avgPrice = executedQty && quoteAmount ? quoteAmount / executedQty : undefined;
  return {
    ok: true,
    exchangeId: 'binance',
    side: input.side,
    orderId: String(data.orderId),
    executedQty,
    quoteAmount,
    avgPrice,
    message: `Ordem ${input.side === 'buy' ? 'compra' : 'venda'} executada na Binance (#${data.orderId}).`,
  };
}

async function placeBybitOrder(input: SpotMarketOrderInput): Promise<SpotMarketOrderResult> {
  const [base, quote] = input.symbol.split('/');
  const pair = `${base}${quote}`;
  const ts = Date.now().toString();
  const recvWindow = '10000';
  const bodyObj =
    input.side === 'buy'
      ? {
          category: 'spot',
          symbol: pair,
          side: 'Buy',
          orderType: 'Market',
          qty: roundStep(input.quoteAmountUsdt ?? 0, 2),
          marketUnit: 'quoteCoin',
        }
      : {
          category: 'spot',
          symbol: pair,
          side: 'Sell',
          orderType: 'Market',
          qty: roundStep(input.baseQty ?? 0, qtyDecimalsForPrice(input.refPrice)),
          marketUnit: 'baseCoin',
        };
  const body = JSON.stringify(bodyObj);
  const sig = crypto
    .createHmac('sha256', input.cred.apiSecret)
    .update(`${ts}${input.cred.apiKey}${recvWindow}${body}`)
    .digest('hex');

  const { status, data } = await fetchJsonSafe('https://api.bybit.com/v5/order/create', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-BAPI-API-KEY': input.cred.apiKey,
      'X-BAPI-TIMESTAMP': ts,
      'X-BAPI-RECV-WINDOW': recvWindow,
      'X-BAPI-SIGN': sig,
    },
    body,
  });
  if (status !== 200 || data?.retCode !== 0 || !data?.result?.orderId) {
    const msg = typeof data?.retMsg === 'string' ? data.retMsg : `HTTP ${status}`;
    return { ok: false, exchangeId: 'bybit', side: input.side, message: `Bybit recusou a ordem: ${msg}` };
  }
  const orderId = String(data.result.orderId);
  const estQty =
    input.side === 'buy'
      ? input.refPrice > 0
        ? (input.quoteAmountUsdt ?? 0) / input.refPrice
        : undefined
      : input.baseQty;
  return {
    ok: true,
    exchangeId: 'bybit',
    side: input.side,
    orderId,
    executedQty: estQty,
    avgPrice: input.refPrice,
    quoteAmount: input.side === 'buy' ? input.quoteAmountUsdt : (estQty ?? 0) * input.refPrice,
    message: `Ordem ${input.side === 'buy' ? 'compra' : 'venda'} enviada na Bybit (#${orderId}).`,
  };
}

async function placeOkxOrder(input: SpotMarketOrderInput): Promise<SpotMarketOrderResult> {
  if (!input.cred.passphrase) {
    return { ok: false, exchangeId: 'okx', side: input.side, message: 'OKX exige Passphrase.' };
  }
  const [base, quote] = input.symbol.split('/');
  const instId = `${base}-${quote}`;
  const pathUrl = '/api/v5/trade/order';
  const bodyObj =
    input.side === 'buy'
      ? {
          instId,
          tdMode: 'cash',
          side: 'buy',
          ordType: 'market',
          tgtCcy: 'quote_ccy',
          sz: roundStep(input.quoteAmountUsdt ?? 0, 2),
        }
      : {
          instId,
          tdMode: 'cash',
          side: 'sell',
          ordType: 'market',
          tgtCcy: 'base_ccy',
          sz: roundStep(input.baseQty ?? 0, qtyDecimalsForPrice(input.refPrice)),
        };
  const body = JSON.stringify(bodyObj);
  const ts = new Date().toISOString();
  const sign = crypto
    .createHmac('sha256', input.cred.apiSecret)
    .update(`${ts}POST${pathUrl}${body}`)
    .digest('base64');

  const { status, data } = await fetchJsonSafe(`https://www.okx.com${pathUrl}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'OK-ACCESS-KEY': input.cred.apiKey,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-TIMESTAMP': ts,
      'OK-ACCESS-PASSPHRASE': input.cred.passphrase,
    },
    body,
  });

  const row = Array.isArray(data?.data) ? data.data[0] : null;
  if (status !== 200 || data?.code !== '0' || !row?.ordId || (row.sCode && row.sCode !== '0')) {
    const msg =
      typeof row?.sMsg === 'string' && row.sMsg
        ? row.sMsg
        : typeof data?.msg === 'string' && data.msg
          ? data.msg
          : `HTTP ${status}`;
    return { ok: false, exchangeId: 'okx', side: input.side, message: `OKX recusou a ordem: ${msg}` };
  }

  const orderId = String(row.ordId);
  const estQty =
    input.side === 'buy'
      ? input.refPrice > 0
        ? (input.quoteAmountUsdt ?? 0) / input.refPrice
        : undefined
      : input.baseQty;
  return {
    ok: true,
    exchangeId: 'okx',
    side: input.side,
    orderId,
    executedQty: estQty,
    avgPrice: input.refPrice,
    quoteAmount: input.side === 'buy' ? input.quoteAmountUsdt : (estQty ?? 0) * input.refPrice,
    message: `Ordem ${input.side === 'buy' ? 'compra' : 'venda'} enviada na OKX (#${orderId}).`,
  };
}

async function placeKuCoinOrder(input: SpotMarketOrderInput): Promise<SpotMarketOrderResult> {
  if (!input.cred.passphrase) {
    return { ok: false, exchangeId: 'kucoin', side: input.side, message: 'KuCoin exige Passphrase.' };
  }
  const [base, quote] = input.symbol.split('/');
  const pair = `${base}-${quote}`;
  const pathUrl = '/api/v1/orders';
  const bodyObj =
    input.side === 'buy'
      ? {
          clientOid: crypto.randomUUID(),
          side: 'buy',
          symbol: pair,
          type: 'market',
          funds: roundStep(input.quoteAmountUsdt ?? 0, 2),
        }
      : {
          clientOid: crypto.randomUUID(),
          side: 'sell',
          symbol: pair,
          type: 'market',
          size: roundStep(input.baseQty ?? 0, qtyDecimalsForPrice(input.refPrice)),
        };
  const body = JSON.stringify(bodyObj);
  const ts = Date.now().toString();
  const sign = crypto
    .createHmac('sha256', input.cred.apiSecret)
    .update(`${ts}POST${pathUrl}${body}`)
    .digest('base64');
  const passSign = crypto.createHmac('sha256', input.cred.apiSecret).update(input.cred.passphrase).digest('base64');

  const { status, data } = await fetchJsonSafe(`https://api.kucoin.com${pathUrl}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'KC-API-KEY': input.cred.apiKey,
      'KC-API-SIGN': sign,
      'KC-API-TIMESTAMP': ts,
      'KC-API-PASSPHRASE': passSign,
      'KC-API-KEY-VERSION': '2',
    },
    body,
  });
  if (status !== 200 || data?.code !== '200000' || !data?.data?.orderId) {
    const msg = typeof data?.msg === 'string' ? data.msg : `HTTP ${status}`;
    return { ok: false, exchangeId: 'kucoin', side: input.side, message: `KuCoin recusou a ordem: ${msg}` };
  }
  const orderId = String(data.data.orderId);
  const estQty =
    input.side === 'buy'
      ? input.refPrice > 0
        ? (input.quoteAmountUsdt ?? 0) / input.refPrice
        : undefined
      : input.baseQty;
  return {
    ok: true,
    exchangeId: 'kucoin',
    side: input.side,
    orderId,
    executedQty: estQty,
    avgPrice: input.refPrice,
    quoteAmount: input.side === 'buy' ? input.quoteAmountUsdt : (estQty ?? 0) * input.refPrice,
    message: `Ordem ${input.side === 'buy' ? 'compra' : 'venda'} enviada na KuCoin (#${orderId}).`,
  };
}

async function placeGateOrder(input: SpotMarketOrderInput): Promise<SpotMarketOrderResult> {
  const [base, quote] = input.symbol.split('/');
  const pair = `${base}_${quote}`;
  const pathUrl = '/api/v4/spot/orders';
  const bodyObj = {
    currency_pair: pair,
    type: 'market',
    side: input.side,
    time_in_force: 'ioc',
    amount:
      input.side === 'buy'
        ? roundStep(input.quoteAmountUsdt ?? 0, 2)
        : roundStep(input.baseQty ?? 0, qtyDecimalsForPrice(input.refPrice)),
  };
  const body = JSON.stringify(bodyObj);
  const ts = Math.floor(Date.now() / 1000).toString();
  const bodyHash = crypto.createHash('sha512').update(body).digest('hex');
  const sign = crypto
    .createHmac('sha512', input.cred.apiSecret)
    .update(`POST\n${pathUrl}\n\n${bodyHash}\n${ts}`)
    .digest('hex');

  const { status, data } = await fetchJsonSafe(`https://api.gateio.ws${pathUrl}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      KEY: input.cred.apiKey,
      Timestamp: ts,
      SIGN: sign,
    },
    body,
  });
  if ((status !== 200 && status !== 201) || !data?.id) {
    const msg = typeof data?.message === 'string' ? data.message : `HTTP ${status}`;
    return { ok: false, exchangeId: 'gate', side: input.side, message: `Gate.io recusou a ordem: ${msg}` };
  }
  const orderId = String(data.id);
  const executedQty = Number(data.filled_amount) || undefined;
  const quoteAmount = Number(data.filled_total) || undefined;
  const avgPrice = executedQty && quoteAmount ? quoteAmount / executedQty : Number(data.avg_deal_price) || input.refPrice;
  return {
    ok: true,
    exchangeId: 'gate',
    side: input.side,
    orderId,
    executedQty,
    avgPrice,
    quoteAmount,
    message: `Ordem ${input.side === 'buy' ? 'compra' : 'venda'} enviada na Gate.io (#${orderId}).`,
  };
}

async function placeMexcOrder(input: SpotMarketOrderInput): Promise<SpotMarketOrderResult> {
  const [base, quote] = input.symbol.split('/');
  const pair = `${base}${quote}`;
  const ts = Date.now();
  const params = new URLSearchParams({
    symbol: pair,
    side: input.side.toUpperCase(),
    type: 'MARKET',
    timestamp: String(ts),
    recvWindow: '10000',
  });
  if (input.side === 'buy') {
    params.set('quoteOrderQty', roundStep(input.quoteAmountUsdt ?? 0, 2));
  } else {
    params.set('quantity', roundStep(input.baseQty ?? 0, qtyDecimalsForPrice(input.refPrice)));
  }
  const query = params.toString();
  const sig = crypto.createHmac('sha256', input.cred.apiSecret).update(query).digest('hex');
  const { status, data } = await fetchJsonSafe(`https://api.mexc.com/api/v3/order?${query}&signature=${sig}`, {
    method: 'POST',
    headers: { 'X-MEXC-APIKEY': input.cred.apiKey },
  });
  if (status !== 200 || !data?.orderId) {
    const msg = typeof data?.msg === 'string' ? data.msg : `HTTP ${status}`;
    return { ok: false, exchangeId: 'mexc', side: input.side, message: `MEXC recusou a ordem: ${msg}` };
  }
  const orderId = String(data.orderId);
  const estQty =
    input.side === 'buy'
      ? input.refPrice > 0
        ? (input.quoteAmountUsdt ?? 0) / input.refPrice
        : undefined
      : input.baseQty;
  return {
    ok: true,
    exchangeId: 'mexc',
    side: input.side,
    orderId,
    executedQty: Number(data.executedQty) || estQty,
    avgPrice: Number(data.price) || input.refPrice,
    quoteAmount: Number(data.cummulativeQuoteQty) || input.quoteAmountUsdt,
    message: `Ordem ${input.side === 'buy' ? 'compra' : 'venda'} enviada na MEXC (#${orderId}).`,
  };
}

async function placeBitgetOrder(input: SpotMarketOrderInput): Promise<SpotMarketOrderResult> {
  if (!input.cred.passphrase) {
    return { ok: false, exchangeId: 'bitget', side: input.side, message: 'Bitget exige Passphrase.' };
  }
  const [base, quote] = input.symbol.split('/');
  const pair = `${base}${quote}`;
  const pathUrl = '/api/v2/spot/trade/place-order';
  const bodyObj = {
    symbol: pair,
    side: input.side,
    orderType: 'market',
    force: 'gtc',
    size:
      input.side === 'buy'
        ? roundStep(input.quoteAmountUsdt ?? 0, 2)
        : roundStep(input.baseQty ?? 0, qtyDecimalsForPrice(input.refPrice)),
  };
  const body = JSON.stringify(bodyObj);
  const ts = Date.now().toString();
  const sign = crypto
    .createHmac('sha256', input.cred.apiSecret)
    .update(`${ts}POST${pathUrl}${body}`)
    .digest('base64');

  const { status, data } = await fetchJsonSafe(`https://api.bitget.com${pathUrl}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'ACCESS-KEY': input.cred.apiKey,
      'ACCESS-SIGN': sign,
      'ACCESS-TIMESTAMP': ts,
      'ACCESS-PASSPHRASE': input.cred.passphrase,
    },
    body,
  });
  if (status !== 200 || data?.code !== '00000' || !data?.data?.orderId) {
    const msg = typeof data?.msg === 'string' ? data.msg : `HTTP ${status}`;
    return { ok: false, exchangeId: 'bitget', side: input.side, message: `Bitget recusou a ordem: ${msg}` };
  }
  const orderId = String(data.data.orderId);
  const estQty =
    input.side === 'buy'
      ? input.refPrice > 0
        ? (input.quoteAmountUsdt ?? 0) / input.refPrice
        : undefined
      : input.baseQty;
  return {
    ok: true,
    exchangeId: 'bitget',
    side: input.side,
    orderId,
    executedQty: estQty,
    avgPrice: input.refPrice,
    quoteAmount: input.side === 'buy' ? input.quoteAmountUsdt : (estQty ?? 0) * input.refPrice,
    message: `Ordem ${input.side === 'buy' ? 'compra' : 'venda'} enviada na Bitget (#${orderId}).`,
  };
}

export async function placeSpotMarketOrder(input: SpotMarketOrderInput): Promise<SpotMarketOrderResult> {
  try {
    switch (input.cred.exchangeId) {
      case 'binance':
        return await placeBinanceOrder(input);
      case 'bybit':
        return await placeBybitOrder(input);
      case 'okx':
        return await placeOkxOrder(input);
      case 'kucoin':
        return await placeKuCoinOrder(input);
      case 'gate':
        return await placeGateOrder(input);
      case 'mexc':
        return await placeMexcOrder(input);
      case 'bitget':
        return await placeBitgetOrder(input);
      default:
        return {
          ok: false,
          exchangeId: input.cred.exchangeId,
          side: input.side,
          message: `Execução automática via API ainda não suportada para ${input.cred.exchangeId.toUpperCase()}.`,
        };
    }
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'erro de rede';
    return {
      ok: false,
      exchangeId: input.cred.exchangeId,
      side: input.side,
      message: `Falha ao enviar ordem na ${input.cred.exchangeId.toUpperCase()} (${rawMsg}).`,
    };
  }
}
