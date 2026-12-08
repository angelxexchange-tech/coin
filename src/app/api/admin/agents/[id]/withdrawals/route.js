import { NextResponse } from 'next/server';
import AgentWithdrawal from '@/lib/models/AgentWithdrawal';
import { createAgentWithdrawal } from '@/lib/agentWithdrawals';
import { ActionError } from '@/lib/requestActions';
import { guardAgentRoute, pageOf } from '../../guard';

const stripInternalActor = (entry) => (entry ? { status: entry.status, at: entry.at, note: entry.note } : entry);

// GET /api/admin/agents/:id/withdrawals ?status= ?page=
export async function GET(req, { params }) {
  const guard = await guardAgentRoute(req, params);
  if (guard.error) return guard.error;
  const { page, pageSize, skip } = pageOf(req);

  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const match = {
      agentId: guard.agentId,
      ...(status && status !== 'all' ? { status } : {}),
    };

    const [rows, total] = await Promise.all([
      AgentWithdrawal.find(match).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(pageSize).lean(),
      AgentWithdrawal.countDocuments(match),
    ]);

    const shown = guard.isAdmin
      ? rows
      : rows.map(({ claimedBy, processedBy, history, ...row }) => ({
          ...row,
          history: (history || []).map(stripInternalActor),
        }));

    return NextResponse.json({ rows: shown, total, page, pageSize });
  } catch (err) {
    console.error('Error loading agent withdrawals:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// POST /api/admin/agents/:id/withdrawals — Agent submits a withdrawal request (only for self)
export async function POST(req, { params }) {
  const guard = await guardAgentRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, agentId } = guard;

  if (String(agentId) !== String(admin.id)) {
    return NextResponse.json({ error: 'Only the agent can submit their own withdrawal request' }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const withdrawal = await createAgentWithdrawal(admin, body, req);
    return NextResponse.json({ success: true, withdrawal }, { status: 201 });
  } catch (err) {
    if (err instanceof ActionError) {
      return NextResponse.json(
        { error: err.message, ...(err.twoFactorRequired !== undefined && { twoFactorRequired: err.twoFactorRequired }) },
        { status: err.status }
      );
    }
    console.error('Error creating agent withdrawal:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
