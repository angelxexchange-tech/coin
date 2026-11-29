import { NextResponse } from 'next/server';
import AuditLog from '@/lib/models/AuditLog';
import { guardAgentRoute, pageOf } from '../../guard';

// GET /api/admin/agents/:id/history ?page= (admins) — everything done to this agent: commission
// and code changes, payouts, reversals, and users moved to or from them. Newest first.
export async function GET(req, { params }) {
  const guard = await guardAgentRoute(req, params);
  if (guard.error) return guard.error;
  const { agent, agentId, isAdmin } = guard;
  if (!isAdmin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { page, pageSize, skip } = pageOf(req);
  const filter = {
    $or: [
      { targetType: 'admin', targetId: String(agentId) },
      { action: 'USER_AGENT_CHANGED', 'changes.agent.from': agent.email },
      { action: 'USER_AGENT_CHANGED', 'changes.agent.to': agent.email },
    ],
  };
  try {
    const [rows, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(pageSize)
        .select('action actorEmail actorRole targetType targetId summary changes createdAt').lean(),
      AuditLog.countDocuments(filter),
    ]);
    return NextResponse.json({ rows, total, page, pageSize });
  } catch (err) {
    console.error('Error loading agent history:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
