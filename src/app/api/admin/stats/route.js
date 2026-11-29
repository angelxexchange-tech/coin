import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { channelMatch, kindOf, CHANNEL } from '@/lib/transactionChannel';

export async function GET(request) {
  const auth = await verifyAdminCookie(request);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Block non-admins from dashboard stats
  if (auth.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    await dbConnect();
    const openStatus = { $in: ['PENDING', 'PROCESSING'] };
    const [userCount, pendingDeposits, pendingSells, pendingWithdrawals, recentTxns] = await Promise.all([
      User.countDocuments(),
      Transaction.countDocuments({ type: 'DEPOSIT', status: 'PENDING' }),
      Transaction.countDocuments({ type: 'SELL', ...channelMatch(CHANNEL.BANK), status: openStatus }),
      Transaction.countDocuments({ type: 'SELL', ...channelMatch(CHANNEL.CRYPTO), status: openStatus }),
      Transaction.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate({ path: 'userId', select: 'fullName email mobile' })
        .lean()
    ]);

    // Map `userId` to `user`
    const formattedRecent = recentTxns.map(t => {
      const { userId, ...rest } = t;
      return { ...rest, kind: kindOf(rest), user: userId };
    });

    return NextResponse.json({
      users: userCount,
      deposits: pendingDeposits,
      sells: pendingSells,
      withdrawals: pendingWithdrawals,
      recentActivity: formattedRecent,
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
