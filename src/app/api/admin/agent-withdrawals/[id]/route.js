import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import Admin from '@/lib/models/Admin';
import AgentWithdrawal from '@/lib/models/AgentWithdrawal';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { agentBalances } from '@/lib/agents';
import { performAgentWithdrawalAction } from '@/lib/agentWithdrawals';
import { ActionError } from '@/lib/requestActions';

async function authorize(req, id) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (admin.role !== 'admin') return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  if (!mongoose.isValidObjectId(id)) return { error: NextResponse.json({ error: 'Withdrawal request not found' }, { status: 404 }) };
  return { admin };
}

async function buildWarnings(w, agent, balance) {
  const warnings = [];
  if (agent?.disabled) warnings.push('This agent account is disabled.');
  if (agent && agent.agent?.enabled === false) warnings.push('Agent mode is turned off for this account (withdrawals of already-earned commissions remain allowed).');

  const otherOpen = await AgentWithdrawal.countDocuments({
    agentId: w.agentId,
    status: { $in: ['PENDING', 'PROCESSING'] },
    _id: { $ne: w._id },
  });
  if (otherOpen) warnings.push(`Agent has ${otherOpen} other open withdrawal request${otherOpen > 1 ? 's' : ''}`);

  if (['PENDING', 'PROCESSING'].includes(w.status) && balance.owed < w.amount - 1e-9) {
    warnings.push(`Agent's payable balance (${Math.max(balance.owed, 0)} USDT) is lower than this request (${w.amount} USDT), likely due to a reversed commission.`);
  }

  if (w.channel === 'CRYPTO' && w.address) {
    const otherAgents = await AgentWithdrawal.distinct('agentId', { address: w.address, agentId: { $ne: w.agentId } });
    if (otherAgents.length) warnings.push(`${otherAgents.length} other agent${otherAgents.length > 1 ? 's have' : ' has'} used this same wallet address`);
  }
  return warnings;
}

// GET /api/admin/agent-withdrawals/:id — full detail for the review drawer
export async function GET(req, { params }) {
  const { id } = await params;
  const { error } = await authorize(req, id);
  if (error) return error;

  try {
    await dbConnect();
    const withdrawal = await AgentWithdrawal.findById(id).lean();
    if (!withdrawal) return NextResponse.json({ error: 'Withdrawal request not found' }, { status: 404 });

    const [agent, balances] = await Promise.all([
      Admin.findById(withdrawal.agentId).select('email disabled agent createdAt').lean(),
      agentBalances([withdrawal.agentId]),
    ]);

    const balance = balances[String(withdrawal.agentId)] || { earned: 0, held: 0, paid: 0, reversed: 0, reserved: 0, owed: 0, available: 0 };
    const { history, ...request_ } = withdrawal;
    const timeline = [{ status: 'SUBMITTED', at: withdrawal.createdAt }, ...(history || [])];

    return NextResponse.json({
      request: request_,
      agent: agent
        ? {
            _id: agent._id,
            email: agent.email,
            code: agent.agent?.code,
            commissionPercent: agent.agent?.commissionPercent || 0,
            enabled: Boolean(agent.agent?.enabled ?? true),
            disabled: Boolean(agent.disabled),
          }
        : null,
      balance,
      warnings: await buildWarnings(withdrawal, agent, balance),
      timeline,
    });
  } catch (err) {
    console.error('Error loading agent withdrawal:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// POST /api/admin/agent-withdrawals/:id { action: claim|release|pay|reject, reference?, reason?, note? }
export async function POST(req, { params }) {
  const { id } = await params;
  const { admin, error } = await authorize(req, id);
  if (error) return error;

  try {
    const body = await req.json().catch(() => ({}));
    await dbConnect();
    const result = await performAgentWithdrawalAction(admin, id, body.action, body, req);
    const status = result?.withdrawal?.status || result?.status;
    return NextResponse.json({ success: true, status });
  } catch (err) {
    if (err instanceof ActionError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('Agent withdrawal action error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
