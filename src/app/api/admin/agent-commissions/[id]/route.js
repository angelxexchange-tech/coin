import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import AgentCommission from '@/lib/models/AgentCommission';
import { actorRef } from '@/lib/models/Actor';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';

// POST /api/admin/agent-commissions/:id { reason } — cancel a commission. If it was already
// paid, the agent's balance drops, which comes off their next payout.
export async function POST(req, { params }) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Commission not found' }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const reason = String(body.reason ?? '').trim().slice(0, 300);
  if (!reason) return NextResponse.json({ error: 'Give a reason for reversing this commission' }, { status: 400 });

  try {
    await dbConnect();
    const commission = await AgentCommission.findOneAndUpdate(
      { _id: id, status: 'EARNED' },
      { $set: { status: 'REVERSED', reversal: { reason, at: new Date(), by: actorRef(admin) } } },
      { returnDocument: 'after' }
    ).lean();
    if (!commission) {
      const exists = await AgentCommission.exists({ _id: id });
      return exists
        ? NextResponse.json({ error: 'This commission was already reversed' }, { status: 409 })
        : NextResponse.json({ error: 'Commission not found' }, { status: 404 });
    }
    await logAudit(req, admin, {
      action: 'AGENT_COMMISSION_REVERSED', targetType: 'admin', targetId: commission.agentId,
      summary: `Reversed ${commission.amount} USDT commission on a ${commission.depositAmount} USDT deposit: ${reason}`,
    });
    return NextResponse.json({ success: true, commission });
  } catch (err) {
    console.error('Error reversing commission:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
