import { NextResponse } from 'next/server';
import User from '@/lib/models/User';
import Transaction from '@/lib/models/Transaction';
import AgentCommission from '@/lib/models/AgentCommission';
import { cyclingUserIds, lastFour } from '@/lib/agents';
import { logAudit } from '@/lib/audit';
import { escapeRegex, parseDateRange, toCsv, csvResponse, userSearchFilter, EXPORT_LIMIT } from '@/lib/listQuery';
import { guardAgentRoute, pageOf } from '../../guard';


// GET /api/admin/agents/:id/users ?q= ?from=&to= ?page= ?format=csv (admins)
// Agents see their own users' names, the last 4 digits of their mobile and deposit totals,
// and can only search by name: anything more would let them look numbers up.
export async function GET(req, { params }) {
  const guard = await guardAgentRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, agent, agentId, isAdmin } = guard;

  try {
    const { searchParams } = new URL(req.url);
    const { page, pageSize, skip } = pageOf(req);
    const q = (searchParams.get('q') || '').trim().slice(0, 100);
    const range = parseDateRange(searchParams);
    const match = {
      agentId,
      ...(range && { createdAt: range }),
      ...(q && (isAdmin ? userSearchFilter(q) : { fullName: { $regex: escapeRegex(q), $options: 'i' } })),
    };

    const csv = isAdmin && searchParams.get('format') === 'csv';
    const [users, total] = await Promise.all([
      User.find(match).sort({ createdAt: -1, _id: -1 }).skip(csv ? 0 : skip).limit(csv ? EXPORT_LIMIT : pageSize).select('fullName mobile email status createdAt agentSource').lean(),
      User.countDocuments(match),
    ]);
    const ids = users.map((u) => u._id);
    const [deposits, commissions, cycling] = await Promise.all([
      Transaction.aggregate([
        { $match: { userId: { $in: ids }, type: 'DEPOSIT', status: 'SUCCESS' } },
        { $group: { _id: '$userId', count: { $sum: 1 }, amount: { $sum: '$amount' } } },
      ]),
      AgentCommission.aggregate([
        { $match: { agentId, userId: { $in: ids }, status: 'EARNED' } },
        { $group: { _id: '$userId', amount: { $sum: '$amount' } } },
      ]),
      isAdmin ? cyclingUserIds(ids) : new Set(),
    ]);

    const rows = users.map((u) => {
      const d = deposits.find((x) => String(x._id) === String(u._id));
      return {
        _id: u._id,
        fullName: u.fullName,
        mobile: isAdmin ? u.mobile : lastFour(u.mobile),
        ...(isAdmin && { email: u.email, source: u.agentSource, cycling: cycling.has(String(u._id)) }),
        status: u.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
        createdAt: u.createdAt,
        depositCount: d?.count || 0,
        depositAmount: d?.amount || 0,
        commission: commissions.find((x) => String(x._id) === String(u._id))?.amount || 0,
      };
    });

    if (csv) {
      await logAudit(req, admin, { action: 'EXPORT_CSV', targetType: 'admin', targetId: agentId, summary: `Exported ${rows.length} users of agent ${agent.email}` });
      return csvResponse(`agent-users-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([
        { label: 'Name', value: (r) => r.fullName || '' },
        { label: 'Mobile', value: (r) => (r.mobile ? `+91 ${r.mobile}` : '') },
        { label: 'Joined', value: (r) => r.createdAt },
        { label: 'Status', value: (r) => r.status },
        { label: 'Deposits', value: (r) => r.depositCount },
        { label: 'Deposited (USDT)', value: (r) => r.depositAmount },
        { label: 'Commission (USDT)', value: (r) => r.commission },
      ], rows));
    }
    return NextResponse.json({ rows, total, page, pageSize });
  } catch (err) {
    console.error('Error loading agent users:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
