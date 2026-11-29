import crypto from 'crypto';

// Wallet Security & Cryptographic Anti-Tamper Sealing
//
// Ensures that:
// 1. Changing wallet addresses or QR codes is ONLY possible when authenticated via the Authenticator App (TOTP).
// 2. Direct database modifications (via mongosh, compromised DB credentials, SQL/NoSQL injection)
//    are cryptographically detected and rejected: user-facing endpoints will refuse to serve
//    tampered addresses because the attacker cannot produce a valid HMAC signature without the server key.

export const WALLET_FIELDS = ['trc20Address', 'erc20Address', 'trc20QrUrl', 'erc20QrUrl'];

// Derive a server-side signing key that never lives in the database
const getIntegrityKey = () => {
  const secret = process.env.WALLET_INTEGRITY_SECRET || process.env.ADMIN_JWT_SECRET || 'coinswitch-anti-tamper-key-v1';
  return crypto.createHash('sha256').update(`wallet-anti-tamper-seal:${secret}`).digest();
};

export function computeQrHash(qrUrl) {
  const text = String(qrUrl || '').trim();
  if (!text) return 'empty';
  return crypto.createHash('sha256').update(text).digest('hex');
}

export function canonicalWalletPayload({ trc20Address, erc20Address, trc20QrUrl, erc20QrUrl }) {
  const tAddr = String(trc20Address || '').trim();
  const eAddr = String(erc20Address || '').trim();
  const tQr = computeQrHash(trc20QrUrl);
  const eQr = computeQrHash(erc20QrUrl);
  return `TRC20=${tAddr}|TRC20_QR=${tQr}|ERC20=${eAddr}|ERC20_QR=${eQr}`;
}

export function generateWalletSeal({ trc20Address, erc20Address, trc20QrUrl, erc20QrUrl, adminId, adminEmail, totpStep, signedAt }) {
  const signedAtDate = signedAt instanceof Date ? signedAt : new Date(signedAt || Date.now());
  const payload = canonicalWalletPayload({ trc20Address, erc20Address, trc20QrUrl, erc20QrUrl });
  const message = [
    payload,
    `adminId=${String(adminId || '')}`,
    `totpStep=${Number(totpStep || 0)}`,
    `signedAt=${signedAtDate.toISOString()}`
  ].join('|');

  const signature = crypto.createHmac('sha256', getIntegrityKey()).update(message).digest('hex');

  return {
    signature,
    signedAt: signedAtDate,
    signedByAdminId: adminId,
    signedByEmail: adminEmail || '',
    totpStep: Number(totpStep || 0),
  };
}

export function verifyWalletIntegrity(settings) {
  if (!settings) {
    return { valid: false, reason: 'NO_SETTINGS', message: 'Settings not found' };
  }

  const hasWallets = Boolean(
    (settings.trc20Address && settings.trc20Address.trim()) ||
    (settings.erc20Address && settings.erc20Address.trim()) ||
    (settings.trc20QrUrl && settings.trc20QrUrl.trim()) ||
    (settings.erc20QrUrl && settings.erc20QrUrl.trim())
  );

  // If no wallets or QR codes are configured yet, system is clean/unset
  if (!hasWallets) {
    return { valid: true, isUnset: true, message: 'No wallet addresses configured.' };
  }

  const seal = settings.walletSeal;
  if (!seal || !seal.signature || !seal.signedAt) {
    return {
      valid: false,
      reason: 'MISSING_SEAL',
      message: 'Wallets exist in database without an Authenticator App seal (direct DB insertion detected).'
    };
  }

  try {
    const adminId = String(seal.signedByAdminId?._id || seal.signedByAdminId || '');
    const signedAtIso = new Date(seal.signedAt).toISOString();
    const totpStep = Number(seal.totpStep || 0);

    const payload = canonicalWalletPayload(settings);
    const message = [
      payload,
      `adminId=${adminId}`,
      `totpStep=${totpStep}`,
      `signedAt=${signedAtIso}`
    ].join('|');

    const expectedSignature = crypto.createHmac('sha256', getIntegrityKey()).update(message).digest('hex');

    const givenBuffer = Buffer.from(String(seal.signature || ''), 'hex');
    const expectedBuffer = Buffer.from(expectedSignature, 'hex');

    if (givenBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(givenBuffer, expectedBuffer)) {
      return {
        valid: true,
        seal: {
          signedAt: seal.signedAt,
          signedByEmail: seal.signedByEmail || 'Admin',
          signedByAdminId: adminId,
          totpStep,
        }
      };
    }

    return {
      valid: false,
      reason: 'TAMPERED',
      message: 'Database wallet records do not match the cryptographic Authenticator App seal!'
    };
  } catch (err) {
    return {
      valid: false,
      reason: 'VERIFICATION_ERROR',
      message: `Error verifying wallet seal: ${err.message}`
    };
  }
}

export function isWalletModified(before, update) {
  return WALLET_FIELDS.some(
    (field) => field in update && String(update[field] ?? '').trim() !== String(before[field] ?? '').trim()
  );
}
