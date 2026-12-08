import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import dbConnect from '@/lib/db';
import Admin from '@/lib/models/Admin';
import User from '@/lib/models/User';
import AgentCommission from '@/lib/models/AgentCommission';
import AgentWithdrawal from '@/lib/models/AgentWithdrawal';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import { agentBalances, newAgentCode } from '@/lib/agents';
import { getSettings } from '@/lib/settings';
import { parseDateRange, toCsv, csvResponse } from '@/lib/listQuery';

// GET /api/admin/agents ?from=&to= ?format=csv — every agent with their users, deposit volume,
// commission, and what they're owed right now.
export async function GET(req) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    await dbConnect();
    const { searchParams } = new URL(req.url);
    const range = parseDateRange(searchParams);
    const agents = await Admin.find({ role: { $in: ['agent', 'moderator'] }, 'agent.code': { $type: 'string' } }).select('email disabled agent').sort({ email: 1 }).lean();
    const ids = agents.map((a) => a._id);

    const [users, commissions, balances, pendingWithdrawals, settings] = await Promise.all([
      User.aggregate([
        { $match: { agentId: { $in: ids }, ...(range && { createdAt: range }) } },
        { $group: { _id: '$agentId', count: { $sum: 1 } } },
      ]),
      AgentCommission.aggregate([
        { $match: { agentId: { $in: ids }, status: 'EARNED', ...(range && { createdAt: range }) } },
        { $group: { _id: '$agentId', volume: { $sum: '$depositAmount' }, earned: { $sum: '$amount' }, deposits: { $sum: 1 } } },
      ]),
      agentBalances(ids),
      AgentWithdrawal.aggregate([
        { $match: { agentId: { $in: ids }, status: { $in: ['PENDING', 'PROCESSING'] } } },
        { $group: { _id: '$agentId', count: { $sum: 1 } } },
      ]),
      getSettings(),
    ]);

    const rows = agents.map((a) => {
      const c = commissions.find((x) => String(x._id) === String(a._id));
      return {
        _id: a._id,
        email: a.email,
        code: a.agent.code,
        commissionPercent: a.agent.commissionPercent || 0,
        active: Boolean((a.agent.enabled ?? true) && !a.disabled),
        users: users.find((x) => String(x._id) === String(a._id))?.count || 0,
        deposits: c?.deposits || 0,
        volume: c?.volume || 0,
        earned: c?.earned || 0,
        pendingWithdrawals: pendingWithdrawals.find((x) => String(x._id) === String(a._id))?.count || 0,
        balance: balances[String(a._id)],
      };
    });

    if (searchParams.get('format') === 'csv') {
      await logAudit(req, admin, { action: 'EXPORT_CSV', targetType: 'admin', summary: `Exported ${rows.length} agents` });
      return csvResponse(`agents-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([
        { label: 'Agent', value: (r) => r.email },
        { label: 'Code', value: (r) => r.code },
        { label: 'Commission %', value: (r) => r.commissionPercent },
        { label: 'Status', value: (r) => (r.active ? 'Active' : 'Inactive') },
        { label: 'Users', value: (r) => r.users },
        { label: 'Deposits', value: (r) => r.deposits },
        { label: 'Deposit volume (USDT)', value: (r) => r.volume },
        { label: 'Commission earned (USDT)', value: (r) => r.earned },
        { label: 'Owed now (USDT)', value: (r) => r.balance.owed },
        { label: 'Available to withdraw (USDT)', value: (r) => r.balance.available },
        { label: 'Pending withdrawal (USDT)', value: (r) => r.balance.reserved },
        { label: 'On hold (USDT)', value: (r) => r.balance.held },
        { label: 'Paid (USDT)', value: (r) => r.balance.paid },
      ], rows));
    }

    const sum = (key) => rows.reduce((total, r) => total + (r.balance?.[key] || 0), 0);
    return NextResponse.json({
      rows,
      totals: { owed: sum('owed'), available: sum('available'), reserved: sum('reserved'), held: sum('held'), paid: sum('paid') },
      pendingWithdrawals: rows.reduce((total, r) => total + (r.pendingWithdrawals || 0), 0),
      holdDays: settings.agentHoldDays,
      maxCommission: settings.agentMaxCommission,
      withdrawMin: settings.agentWithdrawMin,
      withdrawMax: settings.agentWithdrawMax,
    });
  } catch (err) {
    console.error('Error loading agents:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// POST /api/admin/agents { email, password, commissionPercent } — Admin creates a new agent
export async function POST(req) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const { email, password, commissionPercent } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }
    if (String(password).length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
    }
    const normalized = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });
    }

    const percent = Number(commissionPercent);
    const { agentMaxCommission } = await getSettings();
    if (!Number.isFinite(percent) || percent < 0 || percent > agentMaxCommission) {
      return NextResponse.json({ error: `Commission must be between 0% and ${agentMaxCommission}%` }, { status: 400 });
    }

    await dbConnect();
    const existing = await Admin.findOne({ email: normalized });
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const code = await newAgentCode();

    const agent = await Admin.create({
      email: normalized,
      password: hashedPassword,
      role: 'agent',
      disabled: false,
      agent: {
        enabled: true,
        code,
        commissionPercent: percent,
        paidTotal: 0,
      },
    });

    await logAudit(req, admin, {
      action: 'AGENT_CREATED',
      targetType: 'admin',
      targetId: agent._id,
      summary: `Created agent ${agent.email} with code ${code} and commission rate ${percent}%`,
    });

    return NextResponse.json({
      success: true,
      agent: {
        _id: agent._id,
        email: agent.email,
        code: agent.agent.code,
        commissionPercent: agent.agent.commissionPercent,
        active: true,
      },
    });
  } catch (err) {
    console.error('Error creating agent:', err);
    if (err?.code === 11000) {
      return NextResponse.json({ error: 'Email already in use' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
