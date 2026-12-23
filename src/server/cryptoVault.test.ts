import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.CREDENTIALS_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

test('encryptSecret / decryptSecret round-trip and tamper rejection', async () => {
  const { encryptSecret, decryptSecret, maskApiKey, isEncryptionKeyPersistent } = await import(
    './cryptoVault'
  );
  assert.equal(isEncryptionKeyPersistent(), true);

  const sample = 'binance-secret-super-sensitive-token-9988';
  const enc = encryptSecret(sample);
  assert.ok(enc.startsWith('v1:'));
  assert.notEqual(enc, sample);
  assert.equal(enc.includes(sample), false);
  assert.equal(decryptSecret(enc), sample);

  // Tamper with ciphertext byte -> must throw auth tag verification error
  const parts = enc.split(':');
  const flipped = parts[3].slice(0, -2) + (parts[3].endsWith('AA') ? 'BB' : 'AA');
  assert.throws(() => decryptSecret([parts[0], parts[1], parts[2], flipped].join(':')));

  assert.equal(maskApiKey('ABCDEF1234567890WXYZ'), 'ABCD••••••WXYZ');
  assert.equal(maskApiKey('123456'), '12••••');
});

test('SQLite DB persists users and encrypted credentials isolated per user', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arbpulse-test-'));
  const prevDb = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = path.join(tmpDir, 'test.sqlite');

  const db = await import('./db');
  const { encryptSecret, decryptSecret } = await import('./cryptoVault');
  db.closeDbForTests();

  try {
    db.insertUser({
      id: 'u1',
      name: 'Ana',
      email: 'ana@example.com',
      salt: 'aa',
      password_hash: 'bb',
      created_at: 1000,
    });
    db.insertUser({
      id: 'u2',
      name: 'Beto',
      email: 'beto@example.com',
      salt: 'cc',
      password_hash: 'dd',
      created_at: 1001,
    });

    db.upsertCredential({
      userId: 'u1',
      exchangeId: 'binance',
      apiKeyEnc: encryptSecret('KEY_ANA_12345'),
      apiSecretEnc: encryptSecret('SEC_ANA_67890'),
      passphraseEnc: null,
      maskedKey: 'KEY_••••••2345',
      label: 'Principal',
      updatedAt: 2000,
    });

    assert.equal(db.listCredentialsByUser('u1').length, 1);
    assert.equal(db.listCredentialsByUser('u2').length, 0);

    const fetched = db.getCredential('u1', 'binance');
    assert.ok(fetched);
    assert.equal(decryptSecret(fetched.api_key_enc), 'KEY_ANA_12345');
    assert.equal(db.getCredential('u2', 'binance'), null);

    db.updateCredentialTestResult({
      userId: 'u1',
      exchangeId: 'binance',
      ok: true,
      message: 'OK',
      balanceUsdt: 420.5,
      withdrawWarning: false,
      testedAt: 3000,
    });
    const afterTest = db.getCredential('u1', 'binance');
    assert.equal(afterTest?.last_test_ok, 1);
    assert.equal(afterTest?.real_balance_usdt, 420.5);

    assert.equal(db.deleteCredential('u1', 'binance'), true);
    assert.equal(db.getCredential('u1', 'binance'), null);
  } finally {
    db.closeDbForTests();
    if (prevDb === undefined) delete process.env.DATABASE_PATH;
    else process.env.DATABASE_PATH = prevDb;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
