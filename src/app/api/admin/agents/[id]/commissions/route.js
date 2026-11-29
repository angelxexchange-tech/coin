import { NextResponse } from 'next/server';
import { lastFour } from '@/lib/agents';
import AgentCommission from '@/lib/models/AgentCommission';
import '@/lib/models/User'; // registers the model used by populate
import { logAudit } from '@/lib/audit';
import { parseDateRange, toCsv, csvResponse, EXPORT_LIMIT } from '@/lib/listQuery';
import { guardAgentRoute, pageOf } from '../../guard';


// GET /api/admin/agents/:id/commissions ?from=&to= ?page= ?format=csv (admins) — newest first
export async function GET(req, { params }) {
  const guard = await guardAgentRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, agent, agentId, isAdmin } = guard;

  try {
    const { searchParams } = new URL(req.url);
    const { page, pageSize, skip } = pageOf(req);
    const range = parseDateRange(searchParams);
    const match = { agentId, ...(range && { createdAt: range }) };
    const csv = isAdmin && searchParams.get('format') === 'csv';

    const [items, total] = await Promise.all([
      AgentCommission.find(match).sort({ createdAt: -1, _id: -1 }).skip(csv ? 0 : skip).limit(csv ? EXPORT_LIMIT : pageSize)
        .populate({ path: 'userId', select: 'fullName mobile' }).lean(),
      AgentCommission.countDocuments(match),
    ]);
    const rows = items.map(({ userId, ...c }) => ({
      ...c,
      user: userId ? { _id: userId._id, fullName: userId.fullName, mobile: isAdmin ? userId.mobile : lastFour(userId.mobile) } : null,
    }));

    if (csv) {
      await logAudit(req, admin, { action: 'EXPORT_CSV', targetType: 'admin', targetId: agentId, summary: `Exported ${rows.length} commissions of agent ${agent.email}` });
      return csvResponse(`agent-commissions-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([
        { label: 'Date', value: (r) => r.createdAt },
        { label: 'User', value: (r) => r.user?.fullName || '' },
        { label: 'Mobile', value: (r) => (r.user?.mobile ? `+91 ${r.user.mobile}` : '') },
        { label: 'Deposit (USDT)', value: (r) => r.depositAmount },
        { label: 'Commission %', value: (r) => r.commissionPercent },
        { label: 'Commission (USDT)', value: (r) => r.amount },
        { label: 'Status', value: (r) => r.status },
        { label: 'Payable from', value: (r) => r.payableAt },
        { label: 'Reversal reason', value: (r) => r.reversal?.reason || '' },
      ], rows));
    }
    return NextResponse.json({ rows, total, page, pageSize });
  } catch (err) {
    console.error('Error loading agent commissions:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
