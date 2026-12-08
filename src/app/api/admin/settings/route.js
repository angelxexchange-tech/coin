import dbConnect from '@/lib/db';
import Settings from '@/lib/models/Settings';
import Admin from '@/lib/models/Admin';
import { getSettings } from '@/lib/settings';
import { NextResponse } from 'next/server';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { logAudit, diffChanges } from '@/lib/audit';
import { verifyStepUp } from '@/lib/adminSecurity';
import { RISKY_SETTINGS } from '@/lib/adminConstants';
import { isWalletModified, generateWalletSeal, verifyWalletIntegrity, WALLET_FIELDS } from '@/lib/walletSecurity';
import { decryptSecret, matchTotpStep } from '@/lib/totp';

const MAX_QR_LENGTH = 1.5 * 1024 * 1024; // about 1 MB of image as a data URL
const ADDRESS_FORMATS = {
  trc20Address: { pattern: /^T[1-9A-HJ-NP-Za-km-z]{33}$/, label: 'TRC20', qr: 'trc20QrUrl' },
  erc20Address: { pattern: /^0x[0-9a-fA-F]{40}$/, label: 'ERC20', qr: 'erc20QrUrl' },
};

// Only allow http(s) URLs or site-relative paths, so admin input can't become a javascript: link
function isSafeUrl(value) {
  return /^https?:\/\//i.test(value) || value.startsWith('/');
}

function cleanUrl(value) {
  const url = String(value || '').trim();
  return url && isSafeUrl(url) ? url : null;
}

function cleanRateTiers(tiers) {
  if (!Array.isArray(tiers)) return null;
  const cleaned = tiers.map((t) => ({ minAmount: parseFloat(t?.minAmount), bonus: parseFloat(t?.bonus) }));
  if (cleaned.some((t) => !(t.minAmount > 0) || Number.isNaN(t.bonus) || t.bonus < 0)) return null;
  return cleaned.sort((a, b) => a.minAmount - b.minAmount);
}

function cleanTickers(tickers) {
  if (!Array.isArray(tickers)) return null;
  return tickers
    .map((t) => ({
      pair: String(t?.pair || '').trim(),
      price: String(t?.price || '').trim(),
      change: String(t?.change || '').trim(),
    }))
    .filter((t) => t.pair);
}

class Invalid extends Error {}

// Numbers that must be at least `min` (and at most `max`)
const number = (min, message, max = Infinity) => (value) => {
  const n = value == null || (typeof value === 'string' && !value.trim()) ? NaN : Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw new Invalid(message);
  return n;
};
const percent = (level) => number(0, `Referral level ${level} must be between 0 and 100`, 100);
const price = (label) => number(0, `${label} must be 0 or more`);

const qrImage = (value) => {
  const qr = String(value ?? '').trim();
  if (qr.length > MAX_QR_LENGTH) throw new Invalid('QR code images must be under 1 MB');
  if (qr && !/^data:image\//.test(qr) && !isSafeUrl(qr)) throw new Invalid('QR code must be an image');
  return qr;
};
const required = (label) => (value) => {
  const text = String(value ?? '').trim();
  if (!text) throw new Invalid(`${label} cannot be empty`);
  return text;
};
const link = (label) => (value) => {
  const url = cleanUrl(value);
  if (!url) throw new Invalid(`${label} must be a valid http(s) URL`);
  return url;
};

// How each setting is checked and cleaned. A save only sends the fields of one section;
// anything not sent is left as it is.
const FIELDS = {
  rate: number(Number.MIN_VALUE, 'Exchange rate must be above 0'),
  depositMin: number(0, 'Minimum deposit cannot be negative'),
  withdrawMin: number(0, 'Minimum withdrawal cannot be negative'),
  withdrawMax: number(0, 'Maximum withdrawal cannot be negative'),
  withdrawFee: number(0, 'Withdrawal fee cannot be negative'),
  withdrawFeePercent: number(0, 'Withdrawal fee percentage must be between 0 and 100', 100),
  moderatorAmountLimit: number(0, 'Moderator amount limit must be 0 or more'),
  agentMaxCommission: number(0, 'Highest agent commission must be between 0 and 100', 100),
  agentHoldDays: number(0, 'Hold days must be between 0 and 365', 365),
  agentWithdrawMin: number(0, 'Minimum agent withdrawal cannot be negative'),
  agentWithdrawMax: number(0, 'Maximum agent withdrawal cannot be negative'),
  referralLevel1: percent(1), referralLevel2: percent(2), referralLevel3: percent(3), referralLevel4: percent(4), referralLevel5: percent(5),
  wazirxAvg: price('WazirX average'), wazirxMin: price('WazirX minimum'), wazirxMax: price('WazirX maximum'),
  binanceAvg: price('Binance average'), binanceMin: price('Binance minimum'), binanceMax: price('Binance maximum'),
  trc20Address: required('TRC20 address'), erc20Address: required('ERC20 address'),
  trc20QrUrl: qrImage, erc20QrUrl: qrImage,
  supportUrl: (value) => {
    if (!String(value ?? '').trim()) return '';
    return link('Customer support link')(value);
  },
  apkUrl: link('APK link'),
  businessUrl: (value) => {
    if (!String(value ?? '').trim()) return '';
    return link('Business cooperation link')(value);
  },
  appVersion: (value) => String(value ?? '').trim(),
  tickers: (value) => {
    const cleaned = cleanTickers(value ?? []);
    if (!cleaned) throw new Invalid('Invalid tickers');
    return cleaned;
  },
  rateTiers: (value) => {
    const cleaned = cleanRateTiers(value ?? []);
    if (!cleaned) throw new Invalid('Each rate tier needs a minimum amount above 0 and a bonus of 0 or more');
    return cleaned;
  },
};

const unchanged = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// A wallet that changes must be a real address, and must not keep showing the old wallet's QR:
// users scan the QR, so a stale one sends their deposits to the old wallet
function checkWallets(update, current) {
  for (const [field, { pattern, label, qr }] of Object.entries(ADDRESS_FORMATS)) {
    if (!(field in update) || unchanged(update[field], current[field])) continue;
    if (!pattern.test(update[field])) throw new Invalid(`That doesn't look like a valid ${label} address`);
    const nextQr = qr in update ? update[qr] : current[qr];
    if (current[field] && nextQr && unchanged(nextQr, current[qr])) {
      throw new Invalid(`Upload a new ${label} QR code or remove the old one: it still shows the previous address`);
    }
  }
}

export async function GET(req) {
  try {
    const admin = await verifyAdminCookie(req);
    if (!admin) {
      console.error('Admin auth failed - no token or invalid token');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Block non-admins from accessing settings
    if (admin.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await dbConnect();
    const settings = await getSettings();
    const adminRecord = await Admin.findById(admin.id).select('totp.enabled').lean();

    // Verify wallet cryptographic integrity seal
    settings.walletIntegrity = verifyWalletIntegrity(settings);
    settings.adminTwoFactorEnabled = Boolean(adminRecord?.totp?.enabled);

    return NextResponse.json({ settings });
  } catch (err) {
    console.error('Admin get settings error:', err.message || err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// POST { ...fields to change, confirm?: { password, code }, reSignWallet?: boolean }
// Changing wallet addresses/QRs STRICTLY requires 2FA Authenticator App verification and signs
// a cryptographic anti-tamper seal. Other risky settings continue using normal step-up verification.
export async function POST(req) {
  try {
    const admin = await verifyAdminCookie(req);
    if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Block non-admins from changing settings
    if (admin.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();

    const update = {};
    try {
      for (const [field, clean] of Object.entries(FIELDS)) {
        if (field in body) update[field] = clean(body[field]);
      }
      if (!Object.keys(update).length && !body.reSignWallet) throw new Invalid('Nothing to save');
    } catch (err) {
      if (err instanceof Invalid) return NextResponse.json({ error: err.message }, { status: 400 });
      throw err;
    }

    await dbConnect();
    const existing = await Settings.findOne();
    const before = (existing || new Settings()).toObject();

    try {
      checkWallets(update, before);
    } catch (err) {
      if (err instanceof Invalid) return NextResponse.json({ error: err.message }, { status: 400 });
      throw err;
    }

    const targetMin = 'withdrawMin' in update ? update.withdrawMin : before.withdrawMin;
    const targetMax = 'withdrawMax' in update ? update.withdrawMax : before.withdrawMax;
    if (targetMax > 0 && targetMin > 0 && targetMax < targetMin) {
      return NextResponse.json({ error: 'Maximum withdrawal cannot be less than Minimum withdrawal' }, { status: 400 });
    }
    const targetAgentMin = 'agentWithdrawMin' in update ? update.agentWithdrawMin : before.agentWithdrawMin;
    const targetAgentMax = 'agentWithdrawMax' in update ? update.agentWithdrawMax : before.agentWithdrawMax;
    if (targetAgentMax > 0 && targetAgentMin > 0 && targetAgentMax < targetAgentMin) {
      return NextResponse.json({ error: 'Maximum agent withdrawal cannot be less than Minimum agent withdrawal' }, { status: 400 });
    }

    const walletModified = isWalletModified(before, update);
    const reSignRequested = Boolean(body.reSignWallet);
    const requiresWalletSigning = walletModified || reSignRequested;

    const risky = diffChanges(before, update, RISKY_SETTINGS.filter((field) => field in update));

    // Handle wallet address / QR modification with STRICT Authenticator App requirement
    if (requiresWalletSigning) {
      const adminRecord = await Admin.findById(admin.id);
      const twoFactorEnabled = Boolean(adminRecord?.totp?.enabled);

      if (!twoFactorEnabled) {
        return NextResponse.json({
          error: 'Security Requirement: You must enable Two-Factor Authentication (Authenticator App) in Settings > Security before you can update or seal crypto wallet addresses.',
          requiresTwoFactorSetup: true,
        }, { status: 403 });
      }

      if (!body.confirm) {
        return NextResponse.json({
          needsConfirmation: true,
          changes: Object.keys(risky).length ? risky : { walletSeal: { from: 'Current Seal', to: 'New Authenticator App Seal' } },
          twoFactor: true,
          walletChange: true,
        }, { status: 403 });
      }

      // Live 6-digit Authenticator code is mandatory (recovery codes not accepted for wallet signing)
      const totpCode = String(body.confirm.code || '').trim();
      if (!/^\d{6}$/.test(totpCode)) {
        return NextResponse.json({
          error: 'A 6-digit code from your Authenticator App is strictly required to authorize changes to deposit wallets.',
          needsConfirmation: true,
          changes: Object.keys(risky).length ? risky : { walletSeal: { from: 'Current Seal', to: 'New Authenticator App Seal' } },
          twoFactor: true,
          walletChange: true,
        }, { status: 401 });
      }

      // Verify step-up password and TOTP code
      const check = await verifyStepUp(admin.id, body.confirm, req);
      if (!check.ok) {
        return NextResponse.json({
          error: check.error,
          needsConfirmation: true,
          changes: Object.keys(risky).length ? risky : { walletSeal: { from: 'Current Seal', to: 'New Authenticator App Seal' } },
          twoFactor: true,
          walletChange: true,
        }, { status: check.status });
      }

      const secret = decryptSecret(adminRecord.totp?.secret || '');
      const step = secret ? matchTotpStep(secret, totpCode) : null;
      if (step === null) {
        return NextResponse.json({
          error: 'Invalid Authenticator code. Check the time on your phone.',
          needsConfirmation: true,
          changes: Object.keys(risky).length ? risky : { walletSeal: { from: 'Current Seal', to: 'New Authenticator App Seal' } },
          twoFactor: true,
          walletChange: true,
        }, { status: 401 });
      }

      // Replay prevention: do not allow reusing the same TOTP step for wallet seal
      if (before.walletSeal?.totpStep && step <= before.walletSeal.totpStep) {
        return NextResponse.json({
          error: 'This Authenticator code has already been used. Please wait for the next 30-second code in your app.',
          needsConfirmation: true,
          changes: Object.keys(risky).length ? risky : { walletSeal: { from: 'Current Seal', to: 'New Authenticator App Seal' } },
          twoFactor: true,
          walletChange: true,
        }, { status: 401 });
      }

      // Generate the cryptographic seal over the merged wallet data
      const mergedWallets = {
        trc20Address: 'trc20Address' in update ? update.trc20Address : (before.trc20Address || ''),
        erc20Address: 'erc20Address' in update ? update.erc20Address : (before.erc20Address || ''),
        trc20QrUrl: 'trc20QrUrl' in update ? update.trc20QrUrl : (before.trc20QrUrl || ''),
        erc20QrUrl: 'erc20QrUrl' in update ? update.erc20QrUrl : (before.erc20QrUrl || ''),
      };

      update.walletSeal = generateWalletSeal({
        ...mergedWallets,
        adminId: admin.id,
        adminEmail: admin.email,
        totpStep: step,
        signedAt: new Date(),
      });
    } else if (Object.keys(risky).length) {
      // Non-wallet risky settings: regular step-up
      const twoFactor = Boolean((await Admin.findById(admin.id).select('totp.enabled').lean())?.totp?.enabled);
      if (!body.confirm) return NextResponse.json({ needsConfirmation: true, changes: risky, twoFactor }, { status: 403 });
      const check = await verifyStepUp(admin.id, body.confirm, req);
      if (!check.ok) return NextResponse.json({ error: check.error, needsConfirmation: true, changes: risky, twoFactor }, { status: check.status });
    }

    const saved = existing
      ? await Settings.findByIdAndUpdate(existing._id, { $set: update }, { returnDocument: 'after' })
      : await Settings.create(update);

    const changes = diffChanges(before, saved.toObject(), Object.keys(update));
    if (Object.keys(changes).length) {
      await logAudit(req, admin, {
        action: 'SETTINGS_UPDATED', targetType: 'settings', targetId: saved._id,
        summary: `Changed ${Object.keys(changes).join(', ')}`,
        changes,
      });
    }

    const result = saved.toObject();
    result.walletIntegrity = verifyWalletIntegrity(saved);

    return NextResponse.json({ settings: result });
  } catch (err) {
    console.error('Admin set settings error:', err.message || err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
