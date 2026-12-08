import { NextResponse } from 'next/server';
import Admin from '@/lib/models/Admin';
import AgentPayout from '@/lib/models/AgentPayout';
import { actorRef } from '@/lib/models/Actor';
import { logAudit } from '@/lib/audit';
import { agentBalances } from '@/lib/agents';
import { UTR_PATTERN } from '@/lib/adminConstants';
import { isValidAnyTxid, normalizeTxid } from '@/lib/transactionChannel';
import { isReferenceUsed } from '@/lib/uniqueRef';
import { guardAgentRoute, pageOf } from '../../guard';

const zeroOr = (v) => ((v || 0) === 0 ? { $in: [0, null] } : v);
function normalizePayoutRef(raw) {
  const lower = normalizeTxid(raw);
  if (isValidAnyTxid(lower)) return lower;
  return String(raw ?? '').replace(/\s/g, '').toUpperCase();
}
function isValidPayoutRef(ref) {
  return UTR_PATTERN.test(ref) || isValidAnyTxid(ref);
}

// GET /api/admin/agents/:id/payouts ?page=
export async function GET(req, { params }) {
  const guard = await guardAgentRoute(req, params);
  if (guard.error) return guard.error;
  const { page, pageSize, skip } = pageOf(req);
  try {
    const [rows, total] = await Promise.all([
      AgentPayout.find({ agentId: guard.agentId }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(pageSize).lean(),
      AgentPayout.countDocuments({ agentId: guard.agentId }),
    ]);
    // Agents see what they were paid, not which admin recorded it
    const shown = guard.isAdmin ? rows : rows.map(({ paidBy, void: voided, ...row }) => ({ ...row, void: voided ? { reason: voided.reason, at: voided.at } : null }));
    return NextResponse.json({ rows: shown, total, page, pageSize });
  } catch (err) {
    console.error('Error loading payouts:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// POST /api/admin/agents/:id/payouts { amount, reference, note? } — admins record a transfer.
// Can't exceed what's available (owed minus open withdrawal requests). agent.paidTotal and
// agent.reservedTotal act as an optimistic lock so concurrent payouts or withdrawals can't race.
export async function POST(req, { params }) {
  const guard = await guardAgentRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, agent, agentId, isAdmin } = guard;
  if (!isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const amount = Math.round(Number(body.amount) * 1e6) / 1e6;
  const reference = normalizePayoutRef(body.reference);
  const note = String(body.note ?? '').trim().slice(0, 300);
  if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: 'Enter the amount paid' }, { status: 400 });
  if (!isValidPayoutRef(reference)) return NextResponse.json({ error: 'Enter a valid bank reference (6–30 letters/digits) or TRC20/ERC20 transaction hash' }, { status: 400 });

  try {
    if (await isReferenceUsed(reference)) return NextResponse.json({ error: 'This reference was already used for a payout' }, { status: 409 });
    const { available, reserved } = (await agentBalances([agentId]))[String(agentId)];
    if (amount > available + 1e-9) {
      const extra = reserved > 0 ? ` (${reserved} USDT is currently reserved by open withdrawal requests)` : '';
      return NextResponse.json({ error: `That's more than the ${Math.max(available, 0)} USDT available right now${extra}` }, { status: 400 });
    }

    const paidTotal = agent.agent.paidTotal || 0;
    const reservedTotal = agent.agent.reservedTotal || 0;
    const locked = await Admin.updateOne(
      { _id: agentId, 'agent.paidTotal': zeroOr(paidTotal), 'agent.reservedTotal': zeroOr(reservedTotal) },
      { $inc: { 'agent.paidTotal': amount } }
    );
    if (locked.modifiedCount !== 1) return NextResponse.json({ error: 'Balance changed or another payout was just recorded. Check the balance and try again.' }, { status: 409 });

    let payout;
    try {
      payout = await AgentPayout.create({ agentId, amount, reference, note: note || null, paidBy: actorRef(admin) });
    } catch (err) {
      await Admin.updateOne({ _id: agentId }, { $inc: { 'agent.paidTotal': -amount } });
      if (err.code === 11000) return NextResponse.json({ error: 'This reference was already used for a payout' }, { status: 409 });
      throw err;
    }
    await logAudit(req, admin, {
      action: 'AGENT_PAYOUT', targetType: 'admin', targetId: agentId,
      summary: `Paid agent ${agent.email} ${amount} USDT · ref ${reference}${note ? `: ${note}` : ''}`,
    });
    return NextResponse.json({ payout }, { status: 201 });
  } catch (err) {
    console.error('Error recording payout:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
