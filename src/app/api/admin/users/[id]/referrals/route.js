import { NextResponse } from 'next/server';
import { ownUserMasker } from '@/lib/agents';
import User from '@/lib/models/User';
import Referral from '@/lib/models/Referral';
import { guardUserRoute } from '../guard';

const LIST_LIMIT = 50;

// GET /api/admin/users/:id/referrals — who this user referred (with the level-1 commission each
// earned them), commission totals by level and the latest commissions. Who referred this user
// comes with the profile (/api/admin/users/:id).
export async function GET(req, { params }) {
  const guard = await guardUserRoute(req, params, { read: true });
  if (guard.error) return guard.error;
  const { userId } = guard;

  try {
    const [referred, referredTotal, commissions, byLevel] = await Promise.all([
      User.find({ referredBy: userId }).sort({ createdAt: -1 }).limit(LIST_LIMIT).select('fullName mobile email status createdAt').lean(),
      User.countDocuments({ referredBy: userId }),
      Referral.find({ userId, status: { $ne: 'REVERSED' } }).sort({ createdAt: -1 }).limit(LIST_LIMIT).populate({ path: 'fromUserId', select: 'fullName mobile' }).lean(),
      Referral.aggregate([
        { $match: { userId, status: { $ne: 'REVERSED' } } },
        { $group: { _id: '$level', count: { $sum: 1 }, amount: { $sum: '$amount' } } },
        { $sort: { _id: 1 } },
      ]),
    ]);
    const mask = await ownUserMasker(guard.admin);
    referred.forEach(mask);
    commissions.forEach((c) => mask(c.fromUserId));

    const fromEach = referred.length
      ? await Referral.aggregate([
        { $match: { userId, status: { $ne: 'REVERSED' }, level: 1, fromUserId: { $in: referred.map((u) => u._id) } } },
        { $group: { _id: '$fromUserId', amount: { $sum: '$amount' } } },
      ])
      : [];

    return NextResponse.json({
      referred: referred.map((u) => ({ ...u, commission: fromEach.find((r) => String(r._id) === String(u._id))?.amount || 0 })),
      referredTotal,
      byLevel: byLevel.map((l) => ({ level: l._id, count: l.count, amount: l.amount })),
      totalCommission: byLevel.reduce((sum, l) => sum + l.amount, 0),
      commissions: commissions.map(({ fromUserId, ...c }) => ({ ...c, fromUser: fromUserId || null })),
    });
  } catch (err) {
    console.error('Error loading referrals:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
