import bcrypt from 'bcryptjs';
import Admin from './models/Admin';
import { logAudit } from './audit';
import { decryptSecret, hashRecoveryCode, matchTotpStep } from './totp';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;

export const actorOf = (record) => ({ id: record._id.toString(), email: record.email, role: record.role || 'admin' });
export const isLocked = (record) => Boolean(record.lockUntil && record.lockUntil > new Date());

// Counts a wrong password or code, locking the account after too many.
// Atomic $inc so parallel guesses are all counted.
export async function registerFailedAttempt(record, req, what) {
  const actor = actorOf(record);
  const updated = await Admin.findOneAndUpdate({ _id: record._id }, { $inc: { failedLogins: 1 } }, { returnDocument: 'after' });
  if (updated.failedLogins >= MAX_FAILED_ATTEMPTS) {
    await Admin.updateOne({ _id: record._id }, { $set: { failedLogins: 0, lockUntil: new Date(Date.now() + LOCK_MS) } });
    await logAudit(req, actor, { action: 'ADMIN_LOCKED', targetType: 'admin', targetId: actor.id, summary: `Locked for 15 minutes after ${MAX_FAILED_ATTEMPTS} failed attempts` });
  } else {
    await logAudit(req, actor, { action: 'ADMIN_LOGIN_FAILED', targetType: 'admin', targetId: actor.id, summary: what });
  }
}

export async function clearFailedAttempts(record) {
  if (record.failedLogins || record.lockUntil) {
    await Admin.updateOne({ _id: record._id }, { $set: { failedLogins: 0, lockUntil: null } });
  }
}

// Checks a 6-digit authenticator code or a recovery code; both can only be used once.
export async function verifySecondFactor(record, code, req) {
  const value = String(code || '').trim();
  if (!value) return false;

  if (/^\d{6}$/.test(value)) {
    const secret = decryptSecret(record.totp?.secret || '');
    const step = secret ? matchTotpStep(secret, value) : null;
    if (step === null) return false;
    const used = await Admin.updateOne(
      { _id: record._id, $or: [{ 'totp.lastStep': { $lt: step } }, { 'totp.lastStep': null }] },
      { $set: { 'totp.lastStep': step } }
    );
    return used.modifiedCount === 1;
  }

  const hash = hashRecoveryCode(value);
  const used = await Admin.updateOne({ _id: record._id, 'totp.recoveryCodes': hash }, { $pull: { 'totp.recoveryCodes': hash } });
  if (used.modifiedCount !== 1) return false;
  const actor = actorOf(record);
  await logAudit(req, actor, { action: 'RECOVERY_CODE_USED', targetType: 'admin', targetId: actor.id, summary: 'Used a two-factor recovery code' });
  return true;
}

// Re-confirms who is at the keyboard before a risky change: the password, plus a code when
// two-factor is on. Wrong answers count towards the same lockout as the login page, so a
// stolen session can't be used to guess the password.
//   { ok: true, record } or { ok: false, status, error, twoFactorRequired }
export async function verifyStepUp(adminId, { password, code } = {}, req) {
  const record = await Admin.findById(adminId);
  if (!record) return { ok: false, status: 401, error: 'Unauthorized' };
  const twoFactorRequired = Boolean(record.totp?.enabled);
  if (isLocked(record)) return { ok: false, status: 429, error: 'Too many failed attempts. Try again in 15 minutes.', twoFactorRequired };

  if (!password || !(await bcrypt.compare(String(password), record.password))) {
    if (password) await registerFailedAttempt(record, req, 'Wrong password when confirming a change');
    return { ok: false, status: 401, error: 'Invalid current password', twoFactorRequired };
  }
  if (twoFactorRequired) {
    if (!String(code || '').trim()) return { ok: false, status: 401, error: 'Enter the code from your authenticator app', twoFactorRequired };
    if (!(await verifySecondFactor(record, code, req))) {
      await registerFailedAttempt(record, req, 'Wrong two-factor code when confirming a change');
      return { ok: false, status: 401, error: 'That code is not valid', twoFactorRequired };
    }
  }
  await clearFailedAttempts(record);
  return { ok: true, record };
}
