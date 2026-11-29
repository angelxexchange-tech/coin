import { NextResponse } from 'next/server';
import { ownUserMasker } from '@/lib/agents';
import LedgerEntry from '@/lib/models/LedgerEntry';
import Wallet from '@/lib/models/Wallet';
import '@/lib/models/Transaction'; // registers the models used by populate
import '@/lib/models/User';
import { guardUserRoute, pageParams } from '../guard';

const EPS = 1e-6;
const round = (n) => Math.round(n * 1e6) / 1e6;

// GET /api/admin/users/:id/ledger ?page= — the user's balance changes, newest first, each with
// the balance after it. Lines chain: each starts where the previous one ended. When they don't
// (a change made before the ledger existed, or a line that failed to save) the row carries the
// unrecorded amount in gapBefore.
export async function GET(req, { params }) {
  const guard = await guardUserRoute(req, params, { read: true });
  if (guard.error) return guard.error;
  const { userId } = guard;
  const { page, pageSize, skip } = pageParams(req);

  try {
    const [entries, total, wallet] = await Promise.all([
      // One extra (older) line to check the chain across the page boundary
      LedgerEntry.find({ userId }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(pageSize + 1)
        .populate({ path: 'transactionId', select: 'type status depositId amount' })
        .populate({ path: 'fromUserId', select: 'fullName mobile' })
        .lean(),
      LedgerEntry.countDocuments({ userId }),
      Wallet.findOne({ userId }).select('usdtAvailable').lean(),
    ]);

    const mask = await ownUserMasker(guard.admin);
    entries.forEach((entry) => mask(entry.fromUserId));

    const rows = entries.slice(0, pageSize).map((entry, i) => {
      const older = entries[i + 1];
      const gap = older ? entry.balanceAfter - entry.amount - older.balanceAfter : 0;
      return { ...entry, gapBefore: Math.abs(gap) > EPS ? round(gap) : 0 };
    });

    const currentBalance = wallet?.usdtAvailable ?? 0;
    const lastPage = skip + rows.length >= total;
    const oldest = lastPage ? rows[rows.length - 1] : null;
    return NextResponse.json({
      rows,
      total,
      page,
      pageSize,
      currentBalance,
      // Balance before the first recorded line (non-zero for balances older than the ledger)
      openingBalance: oldest ? round(oldest.balanceAfter - oldest.amount) : null,
      // Change since the newest line that no line accounts for
      unrecorded: page === 1 ? round(currentBalance - (rows[0]?.balanceAfter ?? 0)) : 0,
    });
  } catch (err) {
    console.error('Error loading ledger:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
