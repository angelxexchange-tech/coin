import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { escapeRegex, userSearchFilter } from '@/lib/listQuery';
import Admin from '@/lib/models/Admin';
import { kindOf } from '@/lib/transactionChannel';

const LIMIT = 6;
const MIN_LENGTH = 2;
const MAX_TIME_MS = 3000;

// GET /api/admin/search ?q= — the Ctrl+K search: users by mobile, name, email, referral code or
// ID, and requests by ID, reference, Txid, UTR or account number. Only returns what this admin
// may see: moderators need viewUsers for users, and get their own queues within their limit.
export async function GET(request) {
  const admin = await verifyAdminCookie(request);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ users: [], agents: [], transactions: [] });

  const q = (new URL(request.url).searchParams.get('q') || '').trim().slice(0, 100);
  if (q.length < MIN_LENGTH) return NextResponse.json({ users: [], agents: [], transactions: [] });

  try {
    await dbConnect();
    const isId = mongoose.isValidObjectId(q) && q.length === 24;
    const id = isId ? new mongoose.Types.ObjectId(q) : null;

    const filter = userSearchFilter(q);
    if (isId) filter.$or.push({ _id: id });
    const users = await User.find(filter).select('fullName mobile email status').sort({ createdAt: -1 }).limit(LIMIT).maxTimeMS(MAX_TIME_MS).lean();

    const pattern = { $regex: escapeRegex(q), $options: 'i' };
    const agents = await Admin.find({
      role: { $in: ['agent', 'moderator'] },
      'agent.code': { $type: 'string' },
      $or: [{ email: pattern }, { 'agent.code': pattern }],
    }).select('email agent.code agent.commissionPercent').limit(LIMIT).maxTimeMS(MAX_TIME_MS).lean();

    const rows = await Transaction.find({
      $or: [
        { depositId: pattern },
        { txnId: pattern },
        { payoutRef: pattern },
        { 'bankDetails.accountNo': pattern },
        ...(isId ? [{ _id: id }] : []),
      ],
    })
      .select('type status amount inrAmount depositId txnId payoutRef network paymentMethod userId createdAt')
      .populate({ path: 'userId', select: 'fullName mobile' })
      .sort({ createdAt: -1 })
      .limit(LIMIT)
      .maxTimeMS(MAX_TIME_MS)
      .lean();

    return NextResponse.json({
      users,
      agents: agents.map((a) => ({ _id: a._id, email: a.email, code: a.agent.code, commissionPercent: a.agent.commissionPercent || 0 })),
      transactions: rows.map(({ userId, ...rest }) => ({ ...rest, kind: kindOf(rest), user: userId || null })),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('Search error:', err);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}
