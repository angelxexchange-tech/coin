import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import User from '@/lib/models/User';
import Admin from '@/lib/models/Admin';
import { logAudit } from '@/lib/audit';
import { guardUserRoute } from '../guard';

// POST /api/admin/users/:id/agent { agentId | null } — put a user under an agent, move them or
// remove them. Only affects their future deposits; commission already earned stays put.
export async function POST(req, { params }) {
  const guard = await guardUserRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, id, userId } = guard;

  const body = await req.json().catch(() => ({}));
  const agentId = body.agentId || null;
  if (agentId && !mongoose.isValidObjectId(agentId)) return NextResponse.json({ error: 'Agent not found' }, { status: 404 });

  try {
    const agent = agentId
      ? await Admin.findOne({ _id: agentId, role: { $in: ['agent', 'moderator'] }, 'agent.enabled': { $ne: false }, disabled: { $ne: true } }).select('email').lean()
      : null;
    if (agentId && !agent) return NextResponse.json({ error: 'That agent is not active' }, { status: 400 });

    const before = await User.findById(userId).select('agentId mobile email').lean();
    if (!before) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    if (String(before.agentId || '') === String(agentId || '')) return NextResponse.json({ success: true, unchanged: true });

    const previous = before.agentId ? await Admin.findById(before.agentId).select('email').lean() : null;
    await User.updateOne({ _id: userId }, {
      $set: { agentId: agent ? agent._id : null, agentAssignedAt: agent ? new Date() : null, agentSource: agent ? 'ADMIN' : null },
    });
    await logAudit(req, admin, {
      action: 'USER_AGENT_CHANGED', targetType: 'user', targetId: id,
      summary: `${before.mobile ? `+91 ${before.mobile}` : before.email || id}: agent ${previous?.email || 'none'} → ${agent?.email || 'none'}`,
      changes: { agent: { from: previous?.email || null, to: agent?.email || null } },
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Error changing agent:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
