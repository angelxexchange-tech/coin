import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import User from '@/lib/models/User';
import Wallet from '@/lib/models/Wallet';
import Transaction from '@/lib/models/Transaction';
import { actorRef } from '@/lib/models/Actor';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import { recordLedger } from '@/lib/ledger';
import { amountLimitFor } from '@/lib/settings';
import { ADJUSTMENT_REASONS, adminCan } from '@/lib/adminConstants';
import { isOwnUser } from '@/lib/agents';

const MAX_ADJUSTMENT = 1e7;

// POST /api/admin/users/adjust-wallet { userId, type: CREDIT|DEBIT, amount, category, note }
// category is a key of ADJUSTMENT_REASONS; the user sees its short label in their history,
// while the note stays internal (ledger + audit log). OTHER needs a note.
export async function POST(request) {
  const auth = await verifyAdminCookie(request);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (auth.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { userId, amount, type, category, note: rawNote } = await request.json();
    const reason = ADJUSTMENT_REASONS[category];
    const note = String(rawNote ?? '').trim().slice(0, 300);

    if (!mongoose.isValidObjectId(userId) || !['CREDIT', 'DEBIT'].includes(type)) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }
    if (!reason) {
      return NextResponse.json({ error: 'Choose a reason for the adjustment' }, { status: 400 });
    }
    if (category === 'OTHER' && !note) {
      return NextResponse.json({ error: 'Explain the adjustment in the note' }, { status: 400 });
    }

    // Number() rejects "12abc", which parseFloat would read as 12
    const numAmount = Math.round(Number(amount) * 1e6) / 1e6;
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 });
    }
    if (numAmount > MAX_ADJUSTMENT) {
      return NextResponse.json({ error: 'Amount is too large for a single adjustment' }, { status: 400 });
    }

    await dbConnect();
    if (numAmount > await amountLimitFor(auth)) {
      return NextResponse.json({ error: 'This is above your amount limit' }, { status: 403 });
    }

    const user = await User.findById(userId).select('mobile email').lean();
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Atomic $inc so concurrent deposits/sells aren't overwritten; debits can't take the balance below 0
    const wallet = type === 'CREDIT'
      ? await Wallet.findOneAndUpdate(
          { userId },
          { $inc: { usdtAvailable: numAmount } },
          { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
        )
      : await Wallet.findOneAndUpdate(
          { userId, usdtAvailable: { $gte: numAmount } },
          { $inc: { usdtAvailable: -numAmount } },
          { returnDocument: "after" }
        );

    if (!wallet) {
      return NextResponse.json({ error: 'Debit exceeds the user\'s available balance' }, { status: 400 });
    }

    const delta = type === 'CREDIT' ? numAmount : -numAmount;
    const adjustment = await Transaction.create({
      userId: userId,
      depositId: `ADJ-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      type: type === 'CREDIT' ? 'ADMIN_CREDIT' : 'ADMIN_DEBIT',
      amount: numAmount,
      currency: 'USDT',
      status: 'COMPLETED',
      description: reason.user,
    });
    await recordLedger(wallet, {
      kind: 'ADJUSTMENT', amount: delta, transactionId: adjustment._id, category, note: note || null, actor: actorRef(auth),
    });

    await logAudit(request, auth, {
      action: 'WALLET_ADJUSTED', targetType: 'user', targetId: userId,
      summary: `${type === 'CREDIT' ? 'Credited' : 'Debited'} ${numAmount} USDT · ${reason.label}${note ? `: ${note}` : ''} (user ${user.mobile ? `+91 ${user.mobile}` : user.email || userId})`,
      changes: { usdtAvailable: { from: wallet.usdtAvailable - delta, to: wallet.usdtAvailable } },
    });

    return NextResponse.json({ success: true, newBalance: wallet.usdtAvailable });
  } catch (error) {
    console.error('Wallet adjustment error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
