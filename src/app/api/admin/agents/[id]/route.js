import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import dbConnect from '@/lib/db';
import Admin from '@/lib/models/Admin';
import User from '@/lib/models/User';
import AgentCommission from '@/lib/models/AgentCommission';
import { agentBalances, newAgentCode } from '@/lib/agents';
import { getSettings } from '@/lib/settings';
import { logAudit, diffChanges } from '@/lib/audit';
import { guardAgentRoute } from '../guard';

const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;
const WEEKS = 12;
const IST = 5.5 * 60 * 60 * 1000;
const istDay = (ms) => new Date(ms + IST).toISOString().slice(0, 10);

// Commission earned per 7-day period, IST, with the last period ending today
async function earningsSeries(agentId) {
  const today = Math.floor((Date.now() + IST) / DAY) * DAY - IST;
  const first = today + DAY - WEEKS * WEEK;
  const from = new Date(first);
  const totals = await AgentCommission.aggregate([
    { $match: { agentId, status: 'EARNED', createdAt: { $gte: from } } },
    { $group: { _id: { $floor: { $divide: [{ $subtract: ['$createdAt', from] }, WEEK] } }, amount: { $sum: '$amount' } } },
  ]);
  const byWeek = new Map(totals.map((t) => [t._id, t.amount]));
  return Array.from({ length: WEEKS }, (_, i) => ({
    key: istDay(first + i * WEEK),
    end: istDay(first + (i + 1) * WEEK - DAY),
    earned: byWeek.get(i) || 0,
  }));
}

// GET /api/admin/agents/:id (or "me") — code, commission, balance, totals and earnings over time
export async function GET(req, { params }) {
  const guard = await guardAgentRoute(req, params);
  if (guard.error) return guard.error;
  const { agent, agentId, isAdmin } = guard;

  try {
    const [users, deposits, balances, settings, series] = await Promise.all([
      User.countDocuments({ agentId }),
      AgentCommission.aggregate([
        { $match: { agentId, status: 'EARNED' } },
        { $group: { _id: null, count: { $sum: 1 }, volume: { $sum: '$depositAmount' } } },
      ]),
      agentBalances([agentId]),
      getSettings(),
      earningsSeries(agentId),
    ]);
    return NextResponse.json({
      agent: {
        _id: agentId,
        email: agent.email,
        code: agent.agent.code,
        commissionPercent: agent.agent.commissionPercent || 0,
        enabled: Boolean(agent.agent.enabled ?? true),
        disabled: Boolean(agent.disabled),
        payoutDestination: agent.agent?.payoutDestination || null,
      },
      balance: balances[String(agentId)],
      stats: { users, deposits: deposits[0]?.count || 0, volume: deposits[0]?.volume || 0 },
      series,
      holdDays: settings.agentHoldDays,
      withdrawMin: settings.agentWithdrawMin ?? 10,
      withdrawMax: settings.agentWithdrawMax ?? 0,
      rate: settings.rate,
      rateTiers: settings.rateTiers,
      ...(isAdmin && { maxCommission: settings.agentMaxCommission }),
      isAdmin,
    });
  } catch (err) {
    console.error('Error loading agent:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// PATCH /api/admin/agents/:id — Admin updates an agent
export async function PATCH(req, { params }) {
  const guard = await guardAgentRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, agent, agentId, isAdmin } = guard;

  if (!isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const audit = (action, summary, changes) => logAudit(req, admin, { action, targetType: 'admin', targetId: agentId, summary, changes });
    const tokenVersion = (agent.tokenVersion || 0) + 1;
    let update = {};

    if (body.action === 'disable') {
      update = { disabled: true, tokenVersion };
      await audit('AGENT_DISABLED', `Disabled agent ${agent.email}`);
    } else if (body.action === 'enable') {
      update = { disabled: false };
      await audit('AGENT_ENABLED', `Enabled agent ${agent.email}`);
    } else if (body.action === 'agent-code') {
      const newCode = await newAgentCode();
      update = { 'agent.code': newCode };
      await audit('AGENT_CODE_CHANGED', `Generated new code ${newCode} for agent ${agent.email} (old code: ${agent.agent.code})`);
    } else if (body.action === 'reset-password') {
      const password = String(body.password ?? '');
      if (password.length < 8) return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
      update = { password: await bcrypt.hash(password, 10), tokenVersion, failedLogins: 0, lockUntil: null };
      await audit('AGENT_PASSWORD_RESET', `Reset password for agent ${agent.email}`);
    } else if (body.commissionPercent !== undefined || body.agent?.commissionPercent !== undefined) {
      const rawPercent = body.commissionPercent !== undefined ? body.commissionPercent : body.agent?.commissionPercent;
      const percent = Number(rawPercent);
      const { agentMaxCommission } = await getSettings();
      if (!Number.isFinite(percent) || percent < 0 || percent > agentMaxCommission) {
        return NextResponse.json({ error: `Commission must be between 0% and ${agentMaxCommission}%` }, { status: 400 });
      }
      const before = { commissionPercent: agent.agent?.commissionPercent || 0 };
      const after = { commissionPercent: percent };
      update = { 'agent.commissionPercent': percent };
      if (body.agent?.enabled !== undefined) {
        update['agent.enabled'] = Boolean(body.agent.enabled);
      }
      const changes = diffChanges(before, after, ['commissionPercent']);
      if (Object.keys(changes).length) {
        await audit('AGENT_UPDATED', `Changed commission rate for agent ${agent.email} to ${percent}%`, changes);
      }
    } else {
      return NextResponse.json({ error: 'Unknown action or missing parameters' }, { status: 400 });
    }

    const updated = await Admin.findByIdAndUpdate(agentId, { $set: update }, { returnDocument: 'after' }).lean();
    return NextResponse.json({
      success: true,
      agent: {
        _id: updated._id,
        email: updated.email,
        code: updated.agent?.code,
        commissionPercent: updated.agent?.commissionPercent || 0,
        enabled: Boolean(updated.agent?.enabled ?? true),
        disabled: Boolean(updated.disabled),
      },
    });
  } catch (err) {
    console.error('Error updating agent:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// DELETE /api/admin/agents/:id — Admin deletes an agent
export async function DELETE(req, { params }) {
  const guard = await guardAgentRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, agent, agentId, isAdmin } = guard;

  if (!isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const [userCount, balances] = await Promise.all([
      User.countDocuments({ agentId }),
      agentBalances([agentId]),
    ]);

    const balance = balances[String(agentId)] || {};
    if (userCount > 0 || (balance.owed && balance.owed > 0) || (balance.held && balance.held > 0) || (balance.reserved && balance.reserved > 0)) {
      return NextResponse.json({
        error: 'This agent still has recruited users, unpaid commission, or open withdrawal requests. Disable the agent instead of deleting.',
      }, { status: 409 });
    }

    await Admin.findByIdAndDelete(agentId);
    await logAudit(req, admin, {
      action: 'AGENT_DELETED',
      targetType: 'admin',
      targetId: agentId,
      summary: `Deleted agent ${agent.email} (${agent.agent?.code || 'no code'})`,
    });

    return NextResponse.json({ success: true, message: 'Agent deleted' });
  } catch (err) {
    console.error('Error deleting agent:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
