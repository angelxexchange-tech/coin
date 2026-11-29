import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import Admin from '@/lib/models/Admin';
import AgentPayout from '@/lib/models/AgentPayout';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import { escapeRegex, parseDateRange, toCsv, csvResponse, EXPORT_LIMIT } from '@/lib/listQuery';

const PAGE_SIZE = 25;

// GET /api/admin/agents/payouts ?agent=<id> ?q=(reference or note) ?from=&to= ?page= ?format=csv
// Payouts to every agent, newest first, with the total for the filters
export async function GET(req) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    await dbConnect();
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page')) || 1);
    const csv = searchParams.get('format') === 'csv';
    const q = (searchParams.get('q') || '').trim().slice(0, 100);
    const agent = searchParams.get('agent');
    const range = parseDateRange(searchParams);
    if (agent && !mongoose.isValidObjectId(agent)) return NextResponse.json({ error: 'Agent not found' }, { status: 404 });

    const match = {
      ...(agent && { agentId: new mongoose.Types.ObjectId(agent) }),
      ...(range && { createdAt: range }),
      ...(q && { $or: [{ reference: { $regex: escapeRegex(q), $options: 'i' } }, { originalReference: { $regex: escapeRegex(q), $options: 'i' } }, { note: { $regex: escapeRegex(q), $options: 'i' } }] }),
    };
    const [payouts, total, sum] = await Promise.all([
      AgentPayout.find(match).sort({ createdAt: -1, _id: -1 }).skip(csv ? 0 : (page - 1) * PAGE_SIZE).limit(csv ? EXPORT_LIMIT : PAGE_SIZE).lean(),
      AgentPayout.countDocuments(match),
      AgentPayout.aggregate([{ $match: { ...match, status: { $ne: 'VOIDED' } } }, { $group: { _id: null, amount: { $sum: '$amount' } } }]),
    ]);
    const agents = await Admin.find({ _id: { $in: payouts.map((p) => p.agentId) } }).select('email agent.code').lean();
    const rows = payouts.map((p) => {
      const record = agents.find((a) => String(a._id) === String(p.agentId));
      return { ...p, agent: record ? { _id: record._id, email: record.email, code: record.agent?.code } : null };
    });

    if (csv) {
      await logAudit(req, admin, { action: 'EXPORT_CSV', targetType: 'admin', summary: `Exported ${rows.length} agent payouts` });
      return csvResponse(`agent-payouts-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([
        { label: 'Date', value: (r) => r.createdAt },
        { label: 'Agent', value: (r) => r.agent?.email || '' },
        { label: 'Code', value: (r) => r.agent?.code || '' },
        { label: 'Amount (USDT)', value: (r) => r.amount },
        { label: 'Bank reference', value: (r) => r.originalReference || r.reference },
        { label: 'Status', value: (r) => (r.status === 'VOIDED' ? 'Voided' : 'Paid') },
        { label: 'Void reason', value: (r) => r.void?.reason || '' },
        { label: 'Note', value: (r) => r.note || '' },
        { label: 'Paid by', value: (r) => r.paidBy?.email || '' },
      ], rows));
    }
    return NextResponse.json({ rows, total, page, pageSize: PAGE_SIZE, totalAmount: sum[0]?.amount || 0 });
  } catch (err) {
    console.error('Error loading agent payouts:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
