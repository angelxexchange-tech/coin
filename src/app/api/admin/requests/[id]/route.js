import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import Transaction from '@/lib/models/Transaction';
import User from '@/lib/models/User';
import Wallet from '@/lib/models/Wallet';
import BankCard from '@/lib/models/BankCard';
import { verifyAdminCookie } from '@/lib/adminAuth';
import Admin from '@/lib/models/Admin';
import AgentCommission from '@/lib/models/AgentCommission';
import { performAction, ActionError } from '@/lib/requestActions';
import { isCryptoPayout, kindOf, TXID_PATTERNS as CHAIN_PATTERNS } from '@/lib/transactionChannel';

const HOUR = 60 * 60 * 1000;
const TXID_PATTERNS = { TRC20: /^[0-9a-fA-F]{64}$/, ERC20: /^0x[0-9a-fA-F]{64}$/ };
const nameWords = (s) => String(s || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length > 1);

// Things a reviewer should double-check before approving or paying
async function buildWarnings(tx, user, wallet) {
  const warnings = [];
  if (user?.status === 'SUSPENDED') {
    warnings.push(`This user's account is suspended${user.suspension?.reason ? `: ${user.suspension.reason}` : ''}`);
  }
  const otherOpen = await Transaction.countDocuments({
    userId: tx.userId, type: tx.type, status: { $in: ['PENDING', 'PROCESSING'] }, _id: { $ne: tx._id },
  });
  const noun = tx.type === 'DEPOSIT' ? 'deposit' : isCryptoPayout(tx) ? 'withdrawal' : 'sell';
  if (otherOpen) warnings.push(`User has ${otherOpen} other open ${noun} request${otherOpen > 1 ? 's' : ''}`);

  if (tx.type === 'DEPOSIT') {
    if (!tx.txnId) warnings.push('No transaction hash (Txid) was submitted');
    else if (TXID_PATTERNS[tx.network] && !TXID_PATTERNS[tx.network].test(tx.txnId)) {
      warnings.push(`Txid doesn't look like a valid ${tx.network} transaction hash`);
    }
    return warnings;
  }

  // Withdrawals
  if (user?.agentId && ['PENDING', 'PROCESSING'].includes(tx.status)) {
    const deposit = await Transaction.findOne({
      userId: tx.userId, type: 'DEPOSIT', status: 'SUCCESS', processedAt: { $gte: new Date(new Date(tx.createdAt).getTime() - 24 * HOUR) },
    }).sort({ processedAt: -1 }).select('amount processedAt').lean();
    if (deposit && tx.amount >= deposit.amount / 2) {
      const hours = Math.max(1, Math.round((new Date(tx.createdAt) - new Date(deposit.processedAt)) / HOUR));
      warnings.push(`This user came through an agent and deposited ${deposit.amount} USDT ${hours} hour${hours > 1 ? 's' : ''} before asking to withdraw. Repeating this earns the agent commission each time.`);
    }
  }
  if (tx.status === 'PENDING' && (wallet?.usdtAvailable ?? 0) < tx.amount) {
    warnings.push(`User's available balance (${(wallet?.usdtAvailable ?? 0).toFixed(2)} USDT) is lower than this request`);
  }
  const paidBefore = await Transaction.exists({ userId: tx.userId, type: 'SELL', status: 'SUCCESS', _id: { $ne: tx._id } });
  if (!paidBefore) warnings.push(`This is the user's first ${noun}`);

  // A crypto withdrawal has no bank account: its bankDetails only carry the chain and the
  // wallet address for display, so the bank and payee-name checks below would all misfire.
  if (isCryptoPayout(tx)) {
    const network = String(tx.network || '').toUpperCase();
    if (!tx.address) warnings.push('No wallet address on this request');
    // Only payouts: a deposit's address is the platform's own wallet, shared by everyone
    const otherUsers = tx.address
      ? await Transaction.distinct('userId', { type: 'SELL', address: tx.address, userId: { $ne: tx.userId } })
      : [];
    if (otherUsers.length) {
      warnings.push(`${otherUsers.length} other user${otherUsers.length > 1 ? 's have' : ' has'} withdrawn to this same wallet address`);
    }
    if (!CHAIN_PATTERNS[network]) warnings.push(`Unrecognised network "${tx.network || 'none'}" — check the address before sending`);
    return warnings;
  }

  const accountNo = tx.bankDetails?.accountNo;
  if (accountNo) {
    const card = await BankCard.findOne({ userId: tx.userId, accountNo }).select('createdAt').lean();
    const addedBefore = card?.createdAt ? new Date(tx.createdAt) - new Date(card.createdAt) : null;
    if (!card) warnings.push('The user has since removed this bank account from their profile');
    else if (addedBefore !== null && addedBefore >= 0 && addedBefore < 24 * HOUR) {
      const hours = Math.max(1, Math.round(addedBefore / HOUR));
      warnings.push(`Bank account was added only ${hours} hour${hours > 1 ? 's' : ''} before this request`);
    }
  }

  const payee = nameWords(tx.bankDetails?.payeeName);
  const holder = nameWords(user?.fullName);
  if (payee.length && holder.length && !payee.some((w) => holder.includes(w))) {
    warnings.push(`Payee name "${tx.bankDetails.payeeName}" doesn't match the account holder "${user.fullName}"`);
  }
  return warnings;
}

// Older requests have no history; rebuild what we can from their timestamps
function buildTimeline(tx) {
  const submitted = { status: 'SUBMITTED', at: tx.createdAt };
  if (tx.history?.length) return [submitted, ...tx.history];
  if (tx.status === 'PENDING') return [submitted];
  return [submitted, { status: tx.status, at: tx.processedAt || tx.updatedAt, by: tx.processedBy || undefined, note: tx.description || undefined }];
}

async function authorize(request, id) {
  const admin = await verifyAdminCookie(request);
  if (!admin) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (admin.role !== 'admin') return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  if (!mongoose.isValidObjectId(id)) return { error: NextResponse.json({ error: 'Request not found' }, { status: 404 }) };
  return { admin };
}

// GET /api/admin/requests/:id — everything the review panel needs
export async function GET(request, { params }) {
  const { id } = await params;
  const { admin, error } = await authorize(request, id);
  if (error) return error;

  try {
    await dbConnect();
    const tx = await Transaction.findById(id).lean();
    if (!tx || !['DEPOSIT', 'SELL'].includes(tx.type)) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    }

    const [user, wallet, totals] = await Promise.all([
      User.findById(tx.userId).select('fullName mobile email referralCode createdAt status suspension agentId').lean(),
      Wallet.findOne({ userId: tx.userId }).select('usdtAvailable usdtDeposited usdtWithdrawn').lean(),
      Transaction.aggregate([
        { $match: { userId: tx.userId, type: { $in: ['DEPOSIT', 'SELL'] } } },
        { $group: { _id: { type: '$type', status: '$status' }, count: { $sum: 1 }, amount: { $sum: '$amount' } } },
      ]),
    ]);

    const summary = { deposits: { approved: 0, rejected: 0, amount: 0 }, withdrawals: { paid: 0, rejected: 0, amount: 0 } };
    for (const t of totals) {
      const bucket = t._id.type === 'DEPOSIT' ? summary.deposits : summary.withdrawals;
      if (t._id.status === 'SUCCESS') {
        bucket[t._id.type === 'DEPOSIT' ? 'approved' : 'paid'] = t.count;
        bucket.amount = t.amount;
      } else if (t._id.status === 'FAILED') bucket.rejected = t.count;
    }

    // What the agent earns on this deposit: the saved commission, or a preview before approval
    let agentCommission = null;
    if (tx.type === 'DEPOSIT') {
      const saved = await AgentCommission.findOne({ transactionId: tx._id }).populate({ path: 'agentId', select: 'email' }).lean();
      if (saved) {
        agentCommission = { email: saved.agentId?.email, percent: saved.commissionPercent, amount: saved.amount, status: saved.status };
      } else if (tx.status === 'PENDING' && user?.agentId) {
        const agent = await Admin.findOne({ _id: user.agentId, 'agent.enabled': true, disabled: { $ne: true } }).select('email agent').lean();
        const percent = agent?.agent?.commissionPercent || 0;
        if (percent > 0 && user.status !== 'SUSPENDED') {
          agentCommission = { email: agent.email, percent, amount: Math.round((tx.amount * percent) / 100 * 1e6) / 1e6, status: 'PREVIEW' };
        }
      }
    }

    const { history, ...request_ } = tx;
    request_.kind = kindOf(tx);
    const { agentId: _agentId, ...userView } = user || {};
    return NextResponse.json({
      agentCommission,
      request: request_,
      user: user ? userView : user,
      wallet: wallet || { usdtAvailable: 0, usdtDeposited: 0, usdtWithdrawn: 0 },
      summary,
      warnings: await buildWarnings(tx, user, wallet),
      timeline: buildTimeline(tx),
    });
  } catch (err) {
    console.error('Error loading request:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// POST /api/admin/requests/:id  { action: approve|reject|claim|release|pay, reason?, note?, utr? }
export async function POST(request, { params }) {
  const { id } = await params;
  const { admin, error } = await authorize(request, id);
  if (error) return error;

  try {
    const { action, reason, note, utr, confirm } = await request.json();
    await dbConnect();
    const tx = await performAction(admin, id, action, { reason, note, utr, confirm }, request);
    return NextResponse.json({ success: true, status: tx.status });
  } catch (err) {
    if (err instanceof ActionError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('Request action error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
