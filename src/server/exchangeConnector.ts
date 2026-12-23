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
