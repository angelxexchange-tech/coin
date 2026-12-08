import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import Admin from '@/lib/models/Admin';
import AgentPayout from '@/lib/models/AgentPayout';
import AgentWithdrawal from '@/lib/models/AgentWithdrawal';
import { actorRef } from '@/lib/models/Actor';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';

// POST /api/admin/agent-payouts/:id { reason } — cancel a payout recorded by mistake, which puts
// the amount back in what the agent is owed. It stays listed as voided, and its reference is
// freed so the transfer can be recorded again correctly.
export async function POST(req, { params }) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Payout not found' }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const reason = String(body.reason ?? '').trim().slice(0, 300);
  if (!reason) return NextResponse.json({ error: 'Give a reason for voiding this payout' }, { status: 400 });

  try {
    await dbConnect();
    const payout = await AgentPayout.findById(id).lean();
    if (!payout) return NextResponse.json({ error: 'Payout not found' }, { status: 404 });
    const voided = await AgentPayout.findOneAndUpdate(
      { _id: id, status: { $ne: 'VOIDED' } },
      {
        $set: {
          status: 'VOIDED',
          reference: `${payout.reference}-VOID-${String(payout._id).slice(-6)}`,
          originalReference: payout.reference,
          void: { reason, at: new Date(), by: actorRef(admin) },
        },
      },
      { returnDocument: 'after' }
    ).lean();
    if (!voided) return NextResponse.json({ error: 'This payout was already voided' }, { status: 409 });

    const agent = await Admin.findOneAndUpdate({ _id: payout.agentId }, { $inc: { 'agent.paidTotal': -payout.amount } }).select('email').lean();
    if (payout.withdrawalId) {
      const by = actorRef(admin);
      await AgentWithdrawal.updateOne(
        { _id: payout.withdrawalId, status: 'PAID' },
        {
          $set: { status: 'VOIDED', rejectionReason: reason, processedBy: by, processedAt: new Date() },
          $unset: { payoutRef: 1 },
          $push: { history: { status: 'VOIDED', at: new Date(), by, note: `Payout voided: ${reason}` } },
        }
      );
    }
    await logAudit(req, admin, {
      action: 'AGENT_PAYOUT_VOIDED', targetType: 'admin', targetId: payout.agentId,
      summary: `Voided ${payout.amount} USDT payout to ${agent?.email || 'agent'} · ref ${payout.reference}: ${reason}`,
    });
    return NextResponse.json({ success: true, payout: voided });
  } catch (err) {
    console.error('Error voiding payout:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
