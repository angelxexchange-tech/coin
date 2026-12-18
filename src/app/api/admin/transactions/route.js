import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import Transaction from '@/lib/models/Transaction';
import User from '@/lib/models/User'; // registers the model used by populate('userId')
import { verifyAdminCookie } from '@/lib/adminAuth';
import { amountLimitFor } from '@/lib/settings';
import { logAudit } from '@/lib/audit';
import { parseListParams, findMatchingUserIds, escapeRegex, toCsv, csvResponse, EXPORT_LIMIT } from '@/lib/listQuery';
import { statusLabel, QUEUE_PERMISSION, adminCan } from '@/lib/adminConstants';
import { channelMatch, kindOf, paymentMethodOf } from '@/lib/transactionChannel';
import { hideOwnRequests } from '@/lib/agents';

const TYPES = ['DEPOSIT', 'SELL', 'ADMIN_CREDIT', 'ADMIN_DEBIT'];
const STATUSES = ['PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'COMPLETED', 'REVERSED'];
const QUEUE_TYPES = ['DEPOSIT', 'SELL'];

// GET /api/admin/transactions
//   ?type=DEPOSIT|SELL|...  ?status=PENDING|PROCESSING|SUCCESS|FAILED|COMPLETED (comma list)
//   ?q= (user mobile/name/email, Txid, deposit ID, UTR, account no, transaction ID)
//   ?userId= (one user's transactions) ?from=&to= ?sort=-createdAt|createdAt|-amount|amount
//   ?page=&pageSize= ?counts=1 ?format=csv
// Admins see everything. Moderators only see the queues they're allowed, within their amount limit.
export async function GET(request) {
  const admin = await verifyAdminCookie(request);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip, sort, q, dateRange, csv } = parseListParams(searchParams, {
      sortable: ['createdAt', 'amount'],
    });

    // Filters every row must satisfy (tab counts are computed over these)
    const base = {};
    const types = (searchParams.get('type') || '').split(',').filter((t) => TYPES.includes(t));
    if (types.length) {
      base.type = { $in: types };
    }
    // Sells (INR to a bank) and withdrawals (USDT to a wallet) are both stored as type SELL.
    // ?channel=BANK|CRYPTO picks one; it is part of `base` so the status tab counts match the list.
    const channel = channelMatch(searchParams.get('channel'));
    if (channel) Object.assign(base, channel);

    if (dateRange) base.createdAt = dateRange;
    const userId = searchParams.get('userId');
    if (userId) {
      if (!mongoose.isValidObjectId(userId)) return NextResponse.json({ error: 'User not found' }, { status: 404 });
      base.userId = new mongoose.Types.ObjectId(userId);
    }

    if (q) {
      const or = [
        { depositId: { $regex: escapeRegex(q), $options: 'i' } },
        { txnId: { $regex: escapeRegex(q), $options: 'i' } },
        { payoutRef: { $regex: escapeRegex(q.toUpperCase()) } },
        { paymentMethod: { $regex: escapeRegex(q), $options: 'i' } },
        { 'bankDetails.accountNo': { $regex: escapeRegex(q) } },
      ];
      if (mongoose.isValidObjectId(q)) or.push({ _id: new mongoose.Types.ObjectId(q) });
      const userIds = await findMatchingUserIds(q);
      if (userIds.length) or.push({ userId: { $in: userIds } });
      base.$or = or;
    }

    const filter = { ...base };
    const statuses = (searchParams.get('status') || '').split(',').filter((s) => STATUSES.includes(s));
    if (statuses.length) filter.status = { $in: statuses };

    if (csv) {
      const rows = await Transaction.find(filter).sort(sort).limit(EXPORT_LIMIT)
        .populate({ path: 'userId', select: 'fullName mobile email' }).lean();
      await logAudit(request, admin, {
        action: 'EXPORT_CSV', targetType: 'transaction',
        summary: `Exported ${rows.length} transactions (${searchParams.toString().replace(/&?format=csv/, '') || 'no filters'})`,
      });
      return csvResponse(`transactions-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([
        { label: 'Transaction ID', value: (r) => String(r._id) },
        { label: 'Reference', value: (r) => r.depositId },
        { label: 'Type', value: (r) => kindOf(r) },
        { label: 'Status', value: (r) => statusLabel(r.status, kindOf(r)) },
        { label: 'Amount (USDT)', value: (r) => r.amount },
        { label: 'Rate (INR/USDT)', value: (r) => r.rate ?? '' },
        { label: 'INR payout', value: (r) => r.inrAmount ?? '' },
        { label: 'User name', value: (r) => r.userId?.fullName || '' },
        { label: 'User mobile', value: (r) => (r.userId?.mobile ? `+91 ${r.userId.mobile}` : '') },
        { label: 'User email', value: (r) => r.userId?.email || '' },
        { label: 'Network', value: (r) => r.network || '' },
        { label: 'Payment method', value: (r) => paymentMethodOf(r) || '' },
        { label: 'Txid', value: (r) => r.txnId || '' },
        { label: 'Payee', value: (r) => r.bankDetails?.payeeName || '' },
        { label: 'Account no', value: (r) => r.bankDetails?.accountNo || '' },
        { label: 'IFSC', value: (r) => r.bankDetails?.ifsc || '' },
        { label: 'Wallet address', value: (r) => (kindOf(r) === 'WITHDRAW' ? r.address || '' : '') },
        { label: 'UTR / Txid', value: (r) => r.payoutRef || '' },
        { label: 'Processed by', value: (r) => r.processedBy?.email || '' },
        { label: 'Remark', value: (r) => r.description || '' },
        { label: 'Created at', value: (r) => r.createdAt },
        { label: 'Processed at', value: (r) => r.processedAt || '' },
      ], rows));
    }

    const [rows, total, statusCounts] = await Promise.all([
      Transaction.find(filter).sort(sort).skip(skip).limit(pageSize)
        .populate({ path: 'userId', select: 'fullName mobile email status' })
        .select('-history')
        .lean(),
      Transaction.countDocuments(filter),
      searchParams.get('counts') === '1'
        ? Transaction.aggregate([{ $match: base }, { $group: { _id: '$status', count: { $sum: 1 } } }])
        : null,
    ]);

    return NextResponse.json({
      rows: rows.map(({ userId, ...rest }) => ({ ...rest, kind: kindOf(rest), user: userId || null })),
      total,
      page,
      pageSize,
      ...(statusCounts && {
        statusCounts: Object.fromEntries(statusCounts.map((s) => [s._id, s.count])),
      }),
    });
  } catch (error) {
    console.error('Error fetching transactions:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
