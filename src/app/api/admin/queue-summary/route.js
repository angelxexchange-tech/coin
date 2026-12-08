import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Transaction from '@/lib/models/Transaction';
import AgentWithdrawal from '@/lib/models/AgentWithdrawal';
import User from '@/lib/models/User'; // registers the model used by populate('userId')
import { verifyAdminCookie } from '@/lib/adminAuth';
import { channelMatch, kindOf, CHANNEL } from '@/lib/transactionChannel';

// GET /api/admin/queue-summary — polled by the admin shell every 30s for the sidebar
// counts and the notification bell. Only administrators manage queues.
export async function GET(request) {
  const admin = await verifyAdminCookie(request);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (admin.role !== 'admin') {
    return NextResponse.json({
      counts: { deposits: 0, sells: 0, withdrawals: 0, processing: 0, agentWithdrawals: 0 },
      latest: [],
      oldestPendingAt: null,
    }, { headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    await dbConnect();
    const open = { type: { $in: ['DEPOSIT', 'SELL'] }, status: 'PENDING' };

    // Sells and crypto withdrawals are both type SELL; count them apart for their two queues
    const bank = channelMatch(CHANNEL.BANK);
    const crypto = channelMatch(CHANNEL.CRYPTO);

    const [deposits, sells, withdrawals, processing, agentWithdrawals, latest, oldest] = await Promise.all([
      Transaction.countDocuments({ type: 'DEPOSIT', status: 'PENDING' }),
      Transaction.countDocuments({ type: 'SELL', ...bank, status: 'PENDING' }),
      Transaction.countDocuments({ type: 'SELL', ...crypto, status: 'PENDING' }),
      Transaction.countDocuments({ type: 'SELL', status: 'PROCESSING' }),
      AgentWithdrawal.countDocuments({ status: 'PENDING' }),
      Transaction.find(open).sort({ createdAt: -1 }).limit(8)
        .select('type amount inrAmount network address createdAt userId')
        .populate({ path: 'userId', select: 'fullName mobile' })
        .lean(),
      Transaction.findOne(open).sort({ createdAt: 1 }).select('createdAt').lean(),
    ]);

    return NextResponse.json({
      counts: { deposits, sells, withdrawals, processing, agentWithdrawals },
      latest: latest.map(({ userId, ...rest }) => ({ ...rest, kind: kindOf(rest), user: userId || null })),
      oldestPendingAt: oldest?.createdAt || null,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('Queue summary error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
