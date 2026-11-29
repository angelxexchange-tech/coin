import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Transaction from '@/lib/models/Transaction';
import Referral from '@/lib/models/Referral';
import { getCurrentUser } from '@/lib/auth';
import { kindOf } from '@/lib/transactionChannel';

const LIMIT = 200;

export async function GET(req) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const [transactions, commissions] = await Promise.all([
      Transaction.find({ userId: user._id }).sort({ createdAt: -1 }).limit(LIMIT).lean(),
      Referral.find({ userId: user._id, status: { $ne: 'REVERSED' } }).sort({ createdAt: -1 }).limit(LIMIT).lean(),
    ]);

    // Referral commissions are credited straight to the wallet, so they belong on the statement too
    const referralEntries = commissions.map((c) => ({
      _id: c._id,
      type: 'REFERRAL',
      amount: c.amount,
      status: 'SUCCESS',
      description: `Level ${c.level} referral commission`,
      createdAt: c.createdAt,
    }));

    // `kind` tells a sell (INR to a bank) from a withdrawal (USDT to a wallet); both are type SELL
    const statements = [...transactions.map((t) => ({ ...t, kind: kindOf(t) })), ...referralEntries]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, LIMIT);

    return NextResponse.json({ statements });
  } catch (err) {
    console.error('Error fetching statements:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
