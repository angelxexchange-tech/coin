import mongoose from 'mongoose';
import { getCurrentUser } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Transaction from '@/lib/models/Transaction';
import { getSettings } from '@/lib/settings';
import { effectiveRate, inrPayout } from '@/lib/rates';
import { matchForType, kindOf, isCryptoPayout, paymentMethodOf } from '@/lib/transactionChannel';

export async function GET(req) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }

    await dbConnect();

    // Optional filters: ?type=SELL|DEPOSIT|WITHDRAW for list pages, ?id= or ?ref= for a single detail page.
    // SELL and WITHDRAW are deliberately exclusive: a sell pays INR to a bank account, a
    // withdrawal sends USDT back to a crypto wallet, and each history screen shows only its own.
    const { searchParams } = new URL(req.url);
    const conditions = [{ userId: user._id }];
    const type = searchParams.get('type');
    const id = searchParams.get('id');
    const ref = searchParams.get('ref');
    const targetId = id || ref;

    // A detail page looks a request up by id alone; it must find it whatever kind it is
    if (type && !targetId) {
      const match = matchForType(type);
      if (match) conditions.push(match);
    }

    if (targetId) {
      conditions.push({
        $or: mongoose.isValidObjectId(targetId)
          ? [{ _id: targetId }, { depositId: targetId }, { txnId: targetId }]
          : [{ depositId: targetId }, { txnId: targetId }],
      });
    }

    const filter = conditions.length > 1 ? { $and: conditions } : conditions[0];

    const transactions = await Transaction.find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    // Older sell requests were saved without a locked-in rate; value them at the current rates
    const settings = await getSettings();
    const history = transactions.map((tx) => {
      const crypto = isCryptoPayout(tx);
      return {
        ...tx,
        id: tx._id ? tx._id.toString() : tx.id,
        // What the user sees it as: SELL (paid to a bank) or WITHDRAW (sent to a wallet)
        kind: kindOf(tx),
        referenceId: tx.depositId || tx.txnId || tx.referenceId || (tx._id ? tx._id.toString() : ''),
        currency: tx.currency || 'USDT',
        network: tx.network || 'TRC20',
        paymentMethod: crypto ? null : paymentMethodOf(tx, 'IMPS'),
        address: tx.address || tx.bankDetails?.accountNo || '',
        // A withdrawal returns USDT, so it has no INR rate or payout to show
        rate: crypto ? null : tx.rate ?? effectiveRate(tx.amount, settings),
        inrAmount: crypto ? null : tx.inrAmount ?? inrPayout(tx.amount, settings),
      };
    });

    return new Response(
      JSON.stringify({ history }),
      { status: 200 }
    );
  } catch (err) {
    console.error('Error fetching history:', err);
    return new Response(
      JSON.stringify({ error: 'Server error' }),
      { status: 500 }
    );
  }
}
