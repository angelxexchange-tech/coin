import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import Admin from '@/lib/models/Admin';
import AgentWithdrawal from '@/lib/models/AgentWithdrawal';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import { escapeRegex, parseListParams, toCsv, csvResponse, EXPORT_LIMIT } from '@/lib/listQuery';

// GET /api/admin/agents/withdrawals ?status= ?channel= ?agent= ?q= ?from=&to= ?page= ?counts=1 ?format=csv
export async function GET(req) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    await dbConnect();
    const { searchParams } = new URL(req.url);
    const { page, pageSize, skip, sort, q, dateRange, csv } = parseListParams(searchParams, {
      sortable: ['createdAt', 'amount'],
      defaultSort: '-createdAt',
      maxPageSize: 100,
    });
    const status = searchParams.get('status');
    const channel = searchParams.get('channel');
    const agent = searchParams.get('agent');
    if (agent && !mongoose.isValidObjectId(agent)) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    const baseMatch = {
      ...(agent && { agentId: new mongoose.Types.ObjectId(agent) }),
      ...(channel && ['CRYPTO', 'BANK'].includes(channel) && { channel }),
      ...(dateRange && { createdAt: dateRange }),
    };

    if (q) {
      const re = { $regex: escapeRegex(q), $options: 'i' };
      const matchingAgents = await Admin.find({
        role: { $in: ['agent', 'moderator'] },
        $or: [{ email: re }, { 'agent.code': re }],
      }).select('_id').lean();
      const agentIds = matchingAgents.map((a) => a._id);
      baseMatch.$or = [
        { requestId: re },
        { payoutRef: re },
        { address: re },
        { 'bankDetails.accountNo': re },
        { 'bankDetails.payeeName': re },
        { note: re },
        ...(agentIds.length ? [{ agentId: { $in: agentIds } }] : []),
      ];
    }

    const match = {
      ...baseMatch,
      ...(status && status !== 'all' && { status }),
    };

    const [rowsRaw, total, groupedCounts] = await Promise.all([
      AgentWithdrawal.find(match).sort(sort).skip(csv ? 0 : skip).limit(csv ? EXPORT_LIMIT : pageSize).lean(),
      AgentWithdrawal.countDocuments(match),
      searchParams.get('counts') === '1'
        ? AgentWithdrawal.aggregate([
            { $match: baseMatch },
            { $group: { _id: '$status', count: { $sum: 1 } } },
          ])
        : Promise.resolve([]),
    ]);

    const agents = await Admin.find({ _id: { $in: rowsRaw.map((r) => r.agentId) } }).select('email agent.code').lean();
    const rows = rowsRaw.map((w) => {
      const a = agents.find((x) => String(x._id) === String(w.agentId));
      return { ...w, agent: a ? { _id: a._id, email: a.email, code: a.agent?.code } : null };
    });

    if (csv) {
      await logAudit(req, admin, { action: 'EXPORT_CSV', targetType: 'admin', summary: `Exported ${rows.length} agent withdrawals` });
      return csvResponse(
        `agent-withdrawals-${new Date().toISOString().slice(0, 10)}.csv`,
        toCsv([
          { label: 'Date', value: (r) => r.createdAt },
          { label: 'Request ID', value: (r) => r.requestId },
          { label: 'Agent', value: (r) => r.agent?.email || '' },
          { label: 'Code', value: (r) => r.agent?.code || '' },
          { label: 'Amount (USDT)', value: (r) => r.amount },
          { label: 'Channel', value: (r) => r.channel },
          { label: 'Destination', value: (r) => (r.channel === 'CRYPTO' ? `${r.network} ${r.address}` : `${r.bankDetails?.bankName || ''} ${r.bankDetails?.accountNo || ''}`) },
          { label: 'INR quote', value: (r) => r.inrAmount ?? '' },
          { label: 'Status', value: (r) => r.status },
          { label: 'Payout ref', value: (r) => r.payoutRef || '' },
          { label: 'Reason / Note', value: (r) => r.rejectionReason || r.note || '' },
        ], rows)
      );
    }

    const statusCounts = Object.fromEntries(groupedCounts.map((g) => [g._id, g.count]));
    return NextResponse.json({ rows, total, page, pageSize, statusCounts });
  } catch (err) {
    console.error('Error loading agent withdrawal queue:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
