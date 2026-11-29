import { NextResponse } from 'next/server';
import AuditLog from '@/lib/models/AuditLog';
import Transaction from '@/lib/models/Transaction';
import { guardUserRoute, pageParams } from '../guard';

// Audit entries about requests are matched through the user's latest requests
const RECENT_REQUESTS = 500;

// GET /api/admin/users/:id/activity ?page= — audit log entries about this user: status changes,
// wallet adjustments and notes, plus every action on their deposits and withdrawals
export async function GET(req, { params }) {
  const guard = await guardUserRoute(req, params, { read: true });
  if (guard.error) return guard.error;
  const { id, userId } = guard;
  const { page, pageSize, skip } = pageParams(req);

  try {
    const requests = await Transaction.find({ userId }).sort({ createdAt: -1 }).limit(RECENT_REQUESTS).select('_id').lean();
    const filter = {
      $or: [
        { targetType: 'user', targetId: id },
        ...(requests.length ? [{ targetType: 'transaction', targetId: { $in: requests.map((r) => String(r._id)) } }] : []),
      ],
    };
    const [rows, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(pageSize).lean(),
      AuditLog.countDocuments(filter),
    ]);
    return NextResponse.json({ rows, total, page, pageSize });
  } catch (err) {
    console.error('Error loading user activity:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
