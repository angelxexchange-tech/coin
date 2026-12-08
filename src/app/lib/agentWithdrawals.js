import mongoose from 'mongoose';
import Admin from './models/Admin';
import AgentPayout from './models/AgentPayout';
import AgentWithdrawal from './models/AgentWithdrawal';
import { actorRef } from './models/Actor';
import { agentBalances } from './agents';
import { verifyStepUp } from './adminSecurity';
import { logAudit } from './audit';
import { getSettings } from './settings';
import { effectiveRate, inrPayout } from './rates';
import { newTransactionId } from './transactionIds';
import { validatePayoutRef } from './transactionChannel';
import { isReferenceUsed } from './uniqueRef';
import { ActionError } from './requestActions';

const round = (n) => Math.round(n * 1e6) / 1e6;
const zeroOr = (v) => ((v || 0) === 0 ? { $in: [0, null] } : v);
const historyEntry = (status, actor, note) => ({
  status,
  at: new Date(),
  by: actorRef(actor),
  note: note || undefined,
});

export function validateAgentWithdrawalRef(withdrawal, reference) {
  return validatePayoutRef(
    { network: withdrawal?.channel === 'CRYPTO' ? (withdrawal?.network || 'TRC20') : 'BANK' },
    reference
  );
}

export function describeDestination(w) {
  if (w.channel === 'CRYPTO') return `${w.network || 'USDT'} (${w.address || 'no address'})`;
  const acc = w.bankDetails?.accountNo ? `•••• ${String(w.bankDetails.accountNo).slice(-4)}` : 'bank';
  return `${w.bankDetails?.bankName || 'Bank'} ${acc}`;
}

export function validateDestination({ channel, network, address, bankDetails } = {}) {
  const ch = String(channel || '').toUpperCase();
  if (ch === 'CRYPTO') {
    const net = String(network || 'TRC20').toUpperCase();
    const addr = String(address || '').trim();
    if (!['TRC20', 'ERC20'].includes(net)) {
      throw new ActionError('Select TRC20 or ERC20 network');
    }
    if (!addr) throw new ActionError('Enter a wallet address');
    if (net === 'TRC20' && !/^T[A-Za-z0-9]{29,35}$/.test(addr)) {
      throw new ActionError("Invalid TRC20 wallet address. TRC20 addresses start with 'T'.");
    }
    if (net === 'ERC20' && !/^0x[0-9a-fA-F]{40}$/.test(addr)) {
      throw new ActionError("Invalid ERC20 wallet address. ERC20 addresses start with '0x' followed by 40 hex characters.");
    }
    return { channel: 'CRYPTO', network: net, address: addr, bankDetails: null };
  }

  if (ch === 'BANK') {
    const payeeName = String(bankDetails?.payeeName ?? '').trim().slice(0, 100);
    const accountNo = String(bankDetails?.accountNo ?? '').replace(/\s/g, '');
    const bankName = String(bankDetails?.bankName ?? '').trim().slice(0, 100);
    const ifsc = String(bankDetails?.ifsc ?? '').trim().toUpperCase();
    if (!payeeName || !accountNo || !bankName || !ifsc) {
      throw new ActionError('Enter all bank account details (account holder, account number, bank name, IFSC)');
    }
    if (!/^\d{9,18}$/.test(accountNo)) {
      throw new ActionError('Account number must be 9 to 18 digits');
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      throw new ActionError('Enter a valid IFSC code (e.g. SBIN0001234)');
    }
    return { channel: 'BANK', network: null, address: null, bankDetails: { payeeName, accountNo, bankName, ifsc } };
  }

  throw new ActionError('Choose a withdrawal method (CRYPTO or BANK)');
}

function alreadyHandled(w) {
  if (!w) return new ActionError('Withdrawal request not found', 404);
  if (w.status === 'PROCESSING' && w.claimedBy?.email) {
    return new ActionError(`Already being processed by ${w.claimedBy.email}`, 409);
  }
  return new ActionError('This withdrawal request was already processed', 409);
}

// Agent submits a withdrawal request from their available (non-held, non-reserved) commission balance.
export async function createAgentWithdrawal(agentSession, body, req) {
  const agentId = new mongoose.Types.ObjectId(agentSession.id);
  const amount = round(Number(body?.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ActionError('Enter a valid withdrawal amount');
  }

  const dest = validateDestination(body);
  const note = String(body?.note ?? '').trim().slice(0, 300);

  // Re-confirm agent identity via password (+ 2FA code if enabled)
  const check = await verifyStepUp(agentId, body?.confirm, req);
  if (!check.ok) {
    const err = new ActionError(check.error, check.status);
    err.twoFactorRequired = check.twoFactorRequired;
    throw err;
  }

  const agent = check.record;
  if (agent.disabled || !['agent', 'moderator'].includes(agent.role) || !agent.agent?.code) {
    throw new ActionError('Agent account is not active', 403);
  }

  const settings = await getSettings();
  const minW = Number(settings.agentWithdrawMin) || 0;
  const maxW = Number(settings.agentWithdrawMax) || 0;
  if (minW > 0 && amount < minW) {
    throw new ActionError(`Minimum withdrawal amount is ${minW} USDT`);
  }
  if (maxW > 0 && amount > maxW) {
    throw new ActionError(`Maximum withdrawal amount is ${maxW} USDT`);
  }

  let rate = null;
  let inrAmount = null;
  if (dest.channel === 'BANK') {
    rate = effectiveRate(amount, settings);
    inrAmount = inrPayout(amount, settings);
    if (!Number.isFinite(inrAmount) || inrAmount <= 0) {
      throw new ActionError('INR payout amount is not valid for the current rate');
    }
  }

  const paidTotal = agent.agent?.paidTotal || 0;
  const reservedTotal = agent.agent?.reservedTotal || 0;
  const { available } = (await agentBalances([agentId]))[String(agentId)];
  if (amount > available + 1e-9) {
    throw new ActionError(`That's more than the ${Math.max(available, 0)} USDT available to withdraw right now`);
  }

  // Optimistic lock on both paidTotal and reservedTotal so concurrent requests or admin payouts cannot double-spend
  const locked = await Admin.updateOne(
    {
      _id: agentId,
      'agent.paidTotal': zeroOr(paidTotal),
      'agent.reservedTotal': zeroOr(reservedTotal),
    },
    {
      $inc: { 'agent.reservedTotal': amount },
      ...(body?.saveDestination ? { $set: { 'agent.payoutDestination': dest } } : {}),
    }
  );
  if (locked.modifiedCount !== 1) {
    throw new ActionError('Your balance just changed. Please check your balance and try again.', 409);
  }

  let withdrawal;
  try {
    withdrawal = await AgentWithdrawal.create({
      agentId,
      requestId: newTransactionId('AGW'),
      amount,
      rate,
      inrAmount,
      ...dest,
      note: note || null,
      status: 'PENDING',
    });
  } catch (err) {
    await Admin.updateOne({ _id: agentId }, { $inc: { 'agent.reservedTotal': -amount } });
    throw err;
  }

  await logAudit(req, agentSession, {
    action: 'AGENT_WITHDRAWAL_REQUESTED',
    targetType: 'admin',
    targetId: agentId,
    summary: `Requested withdrawal ${withdrawal.requestId} of ${amount} USDT to ${describeDestination(withdrawal)}`,
  });

  return withdrawal;
}

// Agent cancels their own PENDING withdrawal before an admin claims or processes it.
export async function cancelAgentWithdrawal(agentSession, id, req) {
  if (!mongoose.isValidObjectId(id)) throw new ActionError('Withdrawal request not found', 404);
  const agentId = new mongoose.Types.ObjectId(agentSession.id);

  const updated = await AgentWithdrawal.findOneAndUpdate(
    { _id: id, agentId, status: 'PENDING' },
    {
      $set: { status: 'CANCELLED', processedBy: actorRef(agentSession), processedAt: new Date() },
      $push: { history: historyEntry('CANCELLED', agentSession, 'Cancelled by agent') },
    },
    { returnDocument: 'after' }
  );
  if (!updated) {
    const existing = await AgentWithdrawal.findOne({ _id: id, agentId }).select('status claimedBy').lean();
    if (!existing) throw new ActionError('Withdrawal request not found', 404);
    throw alreadyHandled(existing);
  }

  await Admin.updateOne({ _id: agentId }, { $inc: { 'agent.reservedTotal': -updated.amount } });
  await logAudit(req, agentSession, {
    action: 'AGENT_WITHDRAWAL_CANCELLED',
    targetType: 'admin',
    targetId: agentId,
    summary: `Cancelled withdrawal ${updated.requestId} of ${updated.amount} USDT`,
  });
  return updated;
}

async function loadAdminWithdrawal(admin, id) {
  if (admin.role !== 'admin') throw new ActionError("You don't have permission to manage agent withdrawals", 403);
  if (!mongoose.isValidObjectId(id)) throw new ActionError('Withdrawal request not found', 404);
  const w = await AgentWithdrawal.findById(id);
  if (!w) throw new ActionError('Withdrawal request not found', 404);
  return w;
}

async function claim(admin, w) {
  const claimed = await AgentWithdrawal.findOneAndUpdate(
    { _id: w._id, status: 'PENDING' },
    {
      $set: { status: 'PROCESSING', claimedBy: actorRef(admin), claimedAt: new Date() },
      $push: { history: historyEntry('PROCESSING', admin) },
    },
    { returnDocument: 'after' }
  );
  if (!claimed) throw alreadyHandled(await AgentWithdrawal.findById(w._id));
  return claimed;
}

export async function claimAgentWithdrawal(admin, id, req) {
  const w = await loadAdminWithdrawal(admin, id);
  if (w.status !== 'PENDING') throw alreadyHandled(w);
  const claimed = await claim(admin, w);
  await logAudit(req, admin, {
    action: 'AGENT_WITHDRAWAL_CLAIMED',
    targetType: 'admin',
    targetId: w.agentId,
    summary: `Started processing agent withdrawal ${w.requestId} of ${w.amount} USDT to ${describeDestination(w)}`,
  });
  return claimed;
}

export async function releaseAgentWithdrawal(admin, id, req) {
  const w = await loadAdminWithdrawal(admin, id);
  if (w.status !== 'PROCESSING') throw new ActionError('Only requests being processed can be released', 409);

  const released = await AgentWithdrawal.findOneAndUpdate(
    { _id: w._id, status: 'PROCESSING' },
    {
      $set: { status: 'PENDING', claimedBy: null, claimedAt: null },
      $push: { history: historyEntry('PENDING', admin, 'Released back to the queue') },
    },
    { returnDocument: 'after' }
  );
  if (!released) throw alreadyHandled(await AgentWithdrawal.findById(w._id));

  await logAudit(req, admin, {
    action: 'AGENT_WITHDRAWAL_RELEASED',
    targetType: 'admin',
    targetId: w.agentId,
    summary: `Released agent withdrawal ${w.requestId} of ${w.amount} USDT back to the queue`,
  });
  return released;
}

export async function payAgentWithdrawal(admin, id, { reference, note } = {}, req) {
  let w = await loadAdminWithdrawal(admin, id);
  if (!['PENDING', 'PROCESSING'].includes(w.status)) throw alreadyHandled(w);

  const rule = validateAgentWithdrawalRef(w, reference);
  const ref = rule.ref;
  if (!rule.ok) throw new ActionError(rule.error);

  if (await isReferenceUsed(ref, { excludeWithdrawalId: w._id })) {
    throw new ActionError(`This ${rule.field} was already used for another payout`, 409);
  }

  // Ensure commission reversals since submission haven't dropped owed below the withdrawal amount
  const { owed } = (await agentBalances([w.agentId]))[String(w.agentId)];
  if (w.amount > owed + 1e-9) {
    throw new ActionError(
      `Agent's payable balance (${Math.max(owed, 0)} USDT) is lower than this request (${w.amount} USDT), likely due to a reversed commission. Reject this request instead.`,
      409
    );
  }

  if (w.status === 'PENDING') w = await claim(admin, w);

  const noteText = String(note ?? '').trim().slice(0, 300);
  const remark = [`${rule.field} ${ref}`, noteText].filter(Boolean).join(' — ');
  const by = actorRef(admin);

  let paid;
  try {
    paid = await AgentWithdrawal.findOneAndUpdate(
      { _id: w._id, status: 'PROCESSING' },
      {
        $set: { status: 'PAID', payoutRef: ref, processedBy: by, processedAt: new Date() },
        $push: { history: historyEntry('PAID', admin, remark) },
      },
      { returnDocument: 'after' }
    );
  } catch (err) {
    if (err.code === 11000) throw new ActionError(`This ${rule.field} was already used for another payout`, 409);
    throw err;
  }
  if (!paid) throw alreadyHandled(await AgentWithdrawal.findById(w._id));

  let payout;
  try {
    payout = await AgentPayout.create({
      agentId: w.agentId,
      withdrawalId: w._id,
      channel: w.channel,
      destination: describeDestination(w),
      amount: w.amount,
      reference: ref,
      note: noteText || `Withdrawal ${w.requestId}`,
      paidBy: by,
    });
  } catch (err) {
    await AgentWithdrawal.updateOne(
      { _id: w._id, status: 'PAID' },
      { $set: { status: 'PROCESSING', processedBy: null, processedAt: null }, $unset: { payoutRef: 1 }, $pop: { history: 1 } }
    );
    if (err.code === 11000) throw new ActionError(`This ${rule.field} was already used for another payout`, 409);
    throw err;
  }

  await AgentWithdrawal.updateOne({ _id: w._id }, { $set: { payoutId: payout._id } });
  await Admin.updateOne(
    { _id: w.agentId },
    { $inc: { 'agent.paidTotal': w.amount, 'agent.reservedTotal': -w.amount } }
  );

  const agent = await Admin.findById(w.agentId).select('email').lean();
  await logAudit(req, admin, {
    action: 'AGENT_WITHDRAWAL_PAID',
    targetType: 'admin',
    targetId: w.agentId,
    summary: `Paid agent ${agent?.email || w.agentId} ${w.amount} USDT for ${w.requestId} · ${rule.field} ${ref}${noteText ? `: ${noteText}` : ''}`,
  });

  paid.payoutId = payout._id;
  return { withdrawal: paid, payout };
}

export async function rejectAgentWithdrawal(admin, id, { reason, note } = {}, req) {
  const why = String(reason || '').trim().slice(0, 300);
  if (!why) throw new ActionError('Choose or enter a reason for rejecting');

  const w = await loadAdminWithdrawal(admin, id);
  if (!['PENDING', 'PROCESSING'].includes(w.status)) throw alreadyHandled(w);

  const noteText = String(note ?? '').trim().slice(0, 300);
  const remark = [why, noteText].filter(Boolean).join(' — ');
  const done = await AgentWithdrawal.findOneAndUpdate(
    { _id: w._id, status: w.status },
    {
      $set: { status: 'FAILED', rejectionReason: why, processedBy: actorRef(admin), processedAt: new Date() },
      $push: { history: historyEntry('FAILED', admin, remark) },
    },
    { returnDocument: 'after' }
  );
  if (!done) throw alreadyHandled(await AgentWithdrawal.findById(w._id));

  await Admin.updateOne({ _id: w.agentId }, { $inc: { 'agent.reservedTotal': -w.amount } });
  const agent = await Admin.findById(w.agentId).select('email').lean();
  await logAudit(req, admin, {
    action: 'AGENT_WITHDRAWAL_REJECTED',
    targetType: 'admin',
    targetId: w.agentId,
    summary: `Rejected agent withdrawal ${w.requestId} (${w.amount} USDT) for ${agent?.email || w.agentId}: ${remark}`,
  });

  return done;
}

const ADMIN_ACTIONS = {
  claim: (admin, id, _body, req) => claimAgentWithdrawal(admin, id, req),
  release: (admin, id, _body, req) => releaseAgentWithdrawal(admin, id, req),
  pay: (admin, id, body, req) => payAgentWithdrawal(admin, id, body, req),
  reject: (admin, id, body, req) => rejectAgentWithdrawal(admin, id, body, req),
};

export async function performAgentWithdrawalAction(admin, id, action, body, req) {
  const handler = ADMIN_ACTIONS[action];
  if (!handler) throw new ActionError(`"${action}" is not available for agent withdrawals`);
  return handler(admin, id, body || {}, req);
}
