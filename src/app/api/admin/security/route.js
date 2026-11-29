import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import Admin from '@/lib/models/Admin';
import { verifyAdminCookie, signAdminToken, setAdminCookie } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import { verifyStepUp } from '@/lib/adminSecurity';
import { decryptSecret, encryptSecret, generateRecoveryCodes, generateSecret, hashRecoveryCode, matchTotpStep, otpauthUri } from '@/lib/totp';

const newCodes = () => {
  const codes = generateRecoveryCodes();
  return { codes, hashes: codes.map(hashRecoveryCode) };
};

// GET /api/admin/security — this account's two-factor status
export async function GET(req) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const record = await Admin.findById(admin.id).select('totp').lean();
    return NextResponse.json({
      twoFactor: {
        enabled: Boolean(record?.totp?.enabled),
        enabledAt: record?.totp?.enabledAt || null,
        recoveryLeft: record?.totp?.recoveryCodes?.length || 0,
      },
    });
  } catch (err) {
    console.error('Error loading security status:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// POST /api/admin/security { action, password?, code? } for the signed-in account
//   2fa-start { password }          new secret + QR (not active until confirmed)
//   2fa-confirm { code }            turn on with a code from the app; returns recovery codes once
//   2fa-disable { password, code }  turn off
//   recovery-renew { password, code } replaces the recovery codes
//   signout-others                  ends every other session, keeps this one
export async function POST(req) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { action, password, code } = await req.json().catch(() => ({}));
    const audit = (name, summary) => logAudit(req, admin, { action: name, targetType: 'admin', targetId: admin.id, summary });
    const fail = (check) => NextResponse.json({ error: check.error, twoFactorRequired: check.twoFactorRequired }, { status: check.status });

    if (action === '2fa-start') {
      const check = await verifyStepUp(admin.id, { password, code }, req);
      if (!check.ok) return fail(check);
      if (check.record.totp?.enabled) return NextResponse.json({ error: 'Two-factor is already on' }, { status: 409 });
      const secret = generateSecret();
      await Admin.updateOne({ _id: admin.id }, { $set: { 'totp.pendingSecret': encryptSecret(secret) } });
      const uri = otpauthUri(admin.email, secret);
      return NextResponse.json({ secret, uri, qr: await QRCode.toDataURL(uri, { margin: 2, width: 220 }) });
    }

    if (action === '2fa-confirm') {
      const record = await Admin.findById(admin.id).select('totp').lean();
      if (record?.totp?.enabled) return NextResponse.json({ error: 'Two-factor is already on' }, { status: 409 });
      const secret = record?.totp?.pendingSecret ? decryptSecret(record.totp.pendingSecret) : null;
      if (!secret) return NextResponse.json({ error: 'Start the setup again' }, { status: 400 });
      const step = matchTotpStep(secret, String(code || '').trim());
      if (step === null) return NextResponse.json({ error: 'That code is not valid. Check the time on your phone and try again.' }, { status: 400 });
      const { codes, hashes } = newCodes();
      await Admin.updateOne({ _id: admin.id }, {
        $set: { totp: { enabled: true, secret: record.totp.pendingSecret, pendingSecret: null, enabledAt: new Date(), lastStep: step, recoveryCodes: hashes } },
      });
      await audit('TWO_FACTOR_ENABLED', 'Turned on two-factor login');
      return NextResponse.json({ success: true, recoveryCodes: codes });
    }

    if (action === '2fa-disable' || action === 'recovery-renew') {
      const check = await verifyStepUp(admin.id, { password, code }, req);
      if (!check.ok) return fail(check);
      if (!check.record.totp?.enabled) return NextResponse.json({ error: 'Two-factor is not on' }, { status: 409 });
      if (action === '2fa-disable') {
        await Admin.updateOne({ _id: admin.id }, { $set: { totp: { enabled: false, secret: null, pendingSecret: null, enabledAt: null, lastStep: null, recoveryCodes: [] } } });
        await audit('TWO_FACTOR_DISABLED', 'Turned off two-factor login');
        return NextResponse.json({ success: true });
      }
      const { codes, hashes } = newCodes();
      await Admin.updateOne({ _id: admin.id }, { $set: { 'totp.recoveryCodes': hashes } });
      await audit('RECOVERY_CODES_RENEWED', 'Replaced the two-factor recovery codes');
      return NextResponse.json({ success: true, recoveryCodes: codes });
    }

    if (action === 'signout-others') {
      const updated = await Admin.findByIdAndUpdate(admin.id, { $inc: { tokenVersion: 1 } }, { returnDocument: 'after' });
      await audit('SESSIONS_REVOKED', 'Signed out all other sessions');
      const response = NextResponse.json({ success: true });
      setAdminCookie(response, signAdminToken(updated));
      return response;
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    console.error('Security action error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
