import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Referral from '@/lib/models/Referral';
import User from '@/lib/models/User';
import "@/lib/models/Transaction"; // registers the model used by populate
import { verifyAdminCookie } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import { parseDateRange, toCsv, csvResponse, userSearchFilter, EXPORT_LIMIT } from '@/lib/listQuery';

const PAGE_SIZE = 25;

// GET /api/admin/referrals ?q=(earner or depositor) ?level=1-5 ?status=paid|reversed ?from=&to= ?page= ?format=csv
// Every referral commission, newest first, with the totals for the filters
export async function GET(req) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    await dbConnect();
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page')) || 1);
    const csv = searchParams.get('format') === 'csv';
    const q = (searchParams.get('q') || '').trim().slice(0, 100);
    const level = parseInt(searchParams.get('level'));
    const status = searchParams.get('status');
    const range = parseDateRange(searchParams);

    const match = {
      ...(level >= 1 && level <= 5 && { level }),
      ...(status === 'reversed' && { status: 'REVERSED' }),
      ...(status === 'paid' && { status: { $ne: 'REVERSED' } }),
      ...(range && { createdAt: range }),
    };
    if (q) {
      const ids = await User.find(userSearchFilter(q)).select('_id').limit(1000).lean();
      const people = ids.map((u) => u._id);
      match.$or = [{ userId: { $in: people } }, { fromUserId: { $in: people } }];
    }

    const [rows, total, totals] = await Promise.all([
      Referral.find(match).sort({ createdAt: -1, _id: -1 }).skip(csv ? 0 : (page - 1) * PAGE_SIZE).limit(csv ? EXPORT_LIMIT : PAGE_SIZE)
        .populate({ path: 'userId', select: 'fullName mobile' })
        .populate({ path: 'fromUserId', select: 'fullName mobile' })
        .populate({ path: 'transactionId', select: 'type depositId amount' })
        .lean(),
      Referral.countDocuments(match),
      Referral.aggregate([
        { $match: match },
        { $group: { _id: { $eq: ['$status', 'REVERSED'] }, amount: { $sum: '$amount' } } },
      ]),
    ]);

    if (csv) {
      await logAudit(req, admin, { action: 'EXPORT_CSV', targetType: 'referral', summary: `Exported ${rows.length} referral commissions` });
      const person = (p) => (p ? `${p.fullName || ''} ${p.mobile ? `+91 ${p.mobile}` : ''}`.trim() : '');
      return csvResponse(`referral-commissions-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([
        { label: 'Date', value: (r) => r.createdAt },
        { label: 'Earned by', value: (r) => person(r.userId) },
        { label: 'From', value: (r) => person(r.fromUserId) },
        { label: 'Level', value: (r) => r.level },
        { label: 'Percent', value: (r) => r.commissionPercent },
        { label: 'Amount (USDT)', value: (r) => r.amount },
        { label: 'Transaction', value: (r) => r.transactionId?.depositId || '' },
        { label: 'Status', value: (r) => (r.status === 'REVERSED' ? 'Reversed' : 'Paid') },
        { label: 'Reversal reason', value: (r) => r.reversal?.reason || '' },
      ], rows));
    }
    return NextResponse.json({
      rows,
      total,
      page,
      pageSize: PAGE_SIZE,
      totalPaid: totals.find((t) => t._id === false)?.amount || 0,
      totalReversed: totals.find((t) => t._id === true)?.amount || 0,
    });
  } catch (err) {
    console.error('Error loading referral commissions:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
