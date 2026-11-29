import { NextResponse } from 'next/server';
import User from '@/lib/models/User';
import { actorRef } from '@/lib/models/Actor';
import { logAudit } from '@/lib/audit';
import { guardUserRoute } from '../guard';

// POST /api/admin/users/:id/status { status: 'SUSPENDED', reason } | { status: 'ACTIVE', reason? }
// A suspended user is signed out everywhere and can't log in or create requests (lib/auth.js,
// verify-otp). Their open requests stay in the queues, flagged, for an admin to decide.
export async function POST(req, { params }) {
  const guard = await guardUserRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, id, userId } = guard;

  const body = await req.json().catch(() => ({}));
  const status = body.status;
  const reason = String(body.reason ?? '').trim().slice(0, 300);
  if (!['ACTIVE', 'SUSPENDED'].includes(status)) {
    return NextResponse.json({ error: 'Unknown status' }, { status: 400 });
  }
  const suspend = status === 'SUSPENDED';
  if (suspend && !reason) {
    return NextResponse.json({ error: 'Give a reason for suspending this account' }, { status: 400 });
  }

  try {
    // Guarded on the current status, so two admins acting at once can't both change it
    const user = await User.findOneAndUpdate(
      { _id: userId, status: suspend ? { $ne: 'SUSPENDED' } : 'SUSPENDED' },
      suspend
        ? { $set: { status, suspension: { reason, at: new Date(), by: actorRef(admin) } } }
        : { $set: { status, suspension: null } },
      { returnDocument: 'after' }
    ).select('mobile email status suspension').lean();

    if (!user) {
      if (!(await User.exists({ _id: userId }))) return NextResponse.json({ error: 'User not found' }, { status: 404 });
      return NextResponse.json({ error: suspend ? 'This account is already suspended' : 'This account is already active' }, { status: 409 });
    }

    const who = user.mobile ? `+91 ${user.mobile}` : user.email || id;
    await logAudit(req, admin, {
      action: suspend ? 'USER_SUSPENDED' : 'USER_REACTIVATED', targetType: 'user', targetId: id,
      summary: `${suspend ? 'Suspended' : 'Reactivated'} ${who}${reason ? `: ${reason}` : ''}`,
      changes: { status: { from: suspend ? 'ACTIVE' : 'SUSPENDED', to: status } },
    });
    return NextResponse.json({ success: true, status: user.status, suspension: user.suspension });
  } catch (err) {
    console.error('Error changing user status:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
