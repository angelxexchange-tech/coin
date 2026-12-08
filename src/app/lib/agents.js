import crypto from 'crypto';
import mongoose from 'mongoose';
import Admin from './models/Admin';
import User from './models/User';
import Transaction from './models/Transaction';
import AgentCommission from './models/AgentCommission';
import AgentPayout from './models/AgentPayout';
import AgentWithdrawal from './models/AgentWithdrawal';
import { getSettings } from './settings';

// Agents are moderators with agent mode on. Users who register with an agent's code are listed
// under that agent, who earns a percentage of each of their approved deposits.

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // nothing that reads like another character
const CYCLE_WINDOW_MS = 24 * 60 * 60 * 1000;
const CYCLE_LOOKBACK_MS = 30 * 24 * 60 * 60 * 1000;
const round = (n) => Math.round(n * 1e6) / 1e6;

export const normalizeCode = (code) => String(code ?? '').trim().toUpperCase().replace(/\s/g, '').slice(0, 20);

export async function newAgentCode() {
  for (;;) {
    const code = `AG${Array.from(crypto.randomBytes(6), (b) => CODE_LETTERS[b % CODE_LETTERS.length]).join('')}`;
    if (!(await Admin.exists({ 'agent.code': code }))) return code;
  }
}

// What a code at registration refers to: { agent } or { referrer }, or null if it's neither.
// Disabled agents' codes stop working.
export async function resolveSignupCode(raw) {
  const code = normalizeCode(raw);
  if (!code) return null;
  const agent = await Admin.findOne({ role: { $in: ['agent', 'moderator'] }, 'agent.code': code, 'agent.enabled': { $ne: false }, disabled: { $ne: true } }).select('_id').lean();
  if (agent) return { agent };
  const referrer = await User.findOne({ referralCode: { $in: [code, String(raw).trim()] } });
  return referrer ? { referrer } : null;
}

// Called when a deposit is approved. Never throws: the deposit is already credited, and a
// missing commission can be seen and fixed, unlike a failed approval.
export async function recordAgentCommission(tx) {
  try {
    const user = await User.findById(tx.userId).select('agentId status').lean();
    if (!user?.agentId || user.status === 'SUSPENDED') return;
    const agent = await Admin.findOne({ _id: user.agentId, role: { $in: ['agent', 'moderator'] }, 'agent.enabled': { $ne: false }, disabled: { $ne: true } }).select('agent').lean();
    const percent = agent?.agent?.commissionPercent || 0;
    if (percent <= 0) return;
    const amount = round((tx.amount * percent) / 100);
    if (amount <= 0) return;
    const { agentHoldDays } = await getSettings();
    await AgentCommission.create({
      agentId: agent._id,
      userId: tx.userId,
      transactionId: tx._id,
      depositAmount: tx.amount,
      commissionPercent: percent,
      amount,
      payableAt: new Date(Date.now() + agentHoldDays * 24 * 60 * 60 * 1000),
    });
  } catch (err) {
    if (err.code !== 11000) console.error('⚠️ Agent commission failed:', String(tx._id), err.message);
  }
}

// { [agentId]: { earned, held, paid, reversed, reserved, owed, available } } in USDT.
// owed can go below zero when an already-paid commission gets reversed; the next payouts make up
// for it. reserved is the sum of PENDING / PROCESSING agent withdrawal requests, so available is
// what can currently be withdrawn or paid directly.
export async function agentBalances(agentIds) {
  if (!agentIds.length) return {};
  const ids = agentIds.map((id) => new mongoose.Types.ObjectId(id));
  const now = new Date();
  const [commissions, payouts, withdrawals] = await Promise.all([
    AgentCommission.aggregate([
      { $match: { agentId: { $in: ids } } },
      {
        $group: {
          _id: '$agentId',
          earned: { $sum: { $cond: [{ $eq: ['$status', 'EARNED'] }, '$amount', 0] } },
          reversed: { $sum: { $cond: [{ $eq: ['$status', 'REVERSED'] }, '$amount', 0] } },
          held: { $sum: { $cond: [{ $and: [{ $eq: ['$status', 'EARNED'] }, { $gt: ['$payableAt', now] }] }, '$amount', 0] } },
        },
      },
    ]),
    AgentPayout.aggregate([
      { $match: { agentId: { $in: ids }, status: { $ne: 'VOIDED' } } },
      { $group: { _id: '$agentId', paid: { $sum: '$amount' } } },
    ]),
    AgentWithdrawal.aggregate([
      { $match: { agentId: { $in: ids }, status: { $in: ['PENDING', 'PROCESSING'] } } },
      { $group: { _id: '$agentId', reserved: { $sum: '$amount' } } },
    ]),
  ]);
  return Object.fromEntries(ids.map((id) => {
    const c = commissions.find((x) => String(x._id) === String(id)) || { earned: 0, reversed: 0, held: 0 };
    const paid = payouts.find((x) => String(x._id) === String(id))?.paid || 0;
    const reserved = withdrawals.find((x) => String(x._id) === String(id))?.reserved || 0;
    const owed = round(c.earned - c.held - paid);
    return [String(id), {
      earned: round(c.earned),
      reversed: round(c.reversed),
      held: round(c.held),
      paid: round(paid),
      reserved: round(reserved),
      owed,
      available: round(owed - reserved),
    }];
  }));
}

// Agents only see the end of their users' numbers
export const lastFour = (mobile) => (mobile ? `•••• ${String(mobile).slice(-4)}` : '—');

// An agent doesn't handle anything for the users they earn from: no requests, no wallet changes
// and no user page, which would also show them the user's mobile number and bank accounts
export async function isOwnUser(admin, userId) {
  if (admin.role !== 'moderator') return false;
  return Boolean(await User.exists({ _id: userId, agentId: admin.id }));
}

// Query clause on transactions, hiding those users' requests from an agent's lists and search
export async function hideOwnRequests(admin) {
  if (admin.role !== 'moderator') return {};
  const own = await User.distinct('_id', { agentId: admin.id });
  return own.length ? { $nor: [{ userId: { $in: own } }] } : {};
}

// Query clause on users, leaving an agent's own users out of the users list and search
export function notOwnUsers(admin) {
  return admin.role === 'moderator' ? { agentId: { $ne: new mongoose.Types.ObjectId(admin.id) } } : {};
}

// For people listed on someone else's page (a referrer, a friend): returns a function that masks
// a person in place if they are one of this agent's users
export async function ownUserMasker(admin) {
  if (admin.role !== 'moderator') return () => {};
  const own = new Set((await User.distinct('_id', { agentId: admin.id })).map(String));
  return (person) => {
    if (!person || !own.has(String(person._id))) return;
    person.mobile = lastFour(person.mobile);
    delete person.email;
  };
}

// Users who took out at least half of a deposit within a day of it, in the last 30 days.
// Cycling money like that earns the agent commission each time round.
export async function cyclingUserIds(userIds) {
  if (!userIds.length) return new Set();
  const since = new Date(Date.now() - CYCLE_LOOKBACK_MS);
  const rows = await Transaction.find({
    userId: { $in: userIds },
    createdAt: { $gte: since },
    $or: [{ type: 'DEPOSIT', status: 'SUCCESS' }, { type: 'SELL', status: { $in: ['PENDING', 'PROCESSING', 'SUCCESS'] } }],
  }).select('userId type amount createdAt processedAt updatedAt').lean();
  const flagged = new Set();
  for (const deposit of rows.filter((r) => r.type === 'DEPOSIT')) {
    const at = new Date(deposit.processedAt || deposit.updatedAt).getTime();
    const out = rows.some((r) => r.type === 'SELL' && String(r.userId) === String(deposit.userId) && r.amount >= deposit.amount / 2
      && new Date(r.createdAt).getTime() >= at && new Date(r.createdAt).getTime() - at <= CYCLE_WINDOW_MS);
    if (out) flagged.add(String(deposit.userId));
  }
  return flagged;
}
