import mongoose from 'mongoose';
import Transaction from './models/Transaction';
import Wallet from './models/Wallet';
import Referral from './models/Referral';
import AgentCommission from './models/AgentCommission';
import { verifyStepUp } from './adminSecurity';
import { distributeReferralCommission, reverseReferral } from './referralCommission';
import { logAudit } from './audit';
import { recordLedger } from './ledger';
import { recordAgentCommission } from './agents';
import { actorRef } from './models/Actor';
import { isCryptoPayout, paymentMethodOf, validatePayoutRef } from './transactionChannel';
import { isReferenceUsed } from './uniqueRef';

// Deposit and withdrawal (SELL) review actions, shared by the single-item and bulk endpoints.
//
// Every status change is one atomic findOneAndUpdate guarded by the expected current status,
// so two admins acting at once can't both succeed. Wallet changes happen after the status
// change and are rolled back with it if they fail.
//
// Both halves of type SELL go through the same flow, but finish differently: a sell is
// settled with a bank UTR, a crypto withdrawal with the on-chain transaction hash.
//
// The USDT leaves the user's available balance when they place the request, not here:
// /api/withdraw and /api/admin/selling-request both debit the wallet as the row is created,
// so it can't be spent twice while the request is open. Nothing below debits it again.
//
//   claim:   PENDING    -> PROCESSING  (reserves the request for one reviewer; no money moves)
//   pay:     PROCESSING -> SUCCESS     (UTR or Txid recorded, counted as withdrawn, referral commission paid)
//   reject:  PENDING|PROCESSING -> FAILED (the USDT is always returned, claimed or not)
//   release: PROCESSING -> PENDING     (back to the queue; the USDT stays locked, because the
//                                       request is still open and will be paid or rejected later)

export class ActionError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const historyEntry = (status, admin, note) => ({ status, at: new Date(), by: actorRef(admin), note: note || undefined });

// A sell is described in rupees, a withdrawal in USDT on its chain
const describeValue = (tx) =>
  isCryptoPayout(tx)
    ? `${tx.amount} USDT to ${tx.network || 'wallet'} (${tx.address || 'no address'})`
    : `${tx.amount} USDT (₹${(tx.inrAmount ?? 0).toLocaleString('en-IN')})`;
const noun = (tx) => (isCryptoPayout(tx) ? 'withdrawal' : 'sell');
const describeNote = (reason, note) => [reason, note].filter(Boolean).join(' — ');

async function loadRequest(admin, id, type) {
  if (!mongoose.isValidObjectId(id)) throw new ActionError('Request not found', 404);
  if (admin.role !== 'admin') throw new ActionError("You don't have permission to handle these requests", 403);
  const tx = await Transaction.findOne({ _id: id, type });
  if (!tx) throw new ActionError('Request not found', 404);
  return tx;
}

function requireReason(reason) {
  const text = String(reason || '').trim();
  if (!text) throw new ActionError('Choose or enter a reason for rejecting');
  return text.slice(0, 300);
}

const claimerFilter = () => ({});

function alreadyHandled(tx) {
  if (!tx) return new ActionError('Request not found', 404);
  if (tx.status === 'PROCESSING' && tx.claimedBy?.email) {
    return new ActionError(`Already being processed by ${tx.claimedBy.email}`, 409);
  }
  return new ActionError('This request was already processed', 409);
}

// ── Deposits ────────────────────────────────────────────────────────────

export async function approveDeposit(admin, id, req) {
  const tx = await loadRequest(admin, id, 'DEPOSIT');
  if (tx.status !== 'PENDING') throw alreadyHandled(tx);

  const done = await Transaction.findOneAndUpdate(
    { _id: tx._id, status: 'PENDING' },
    { $set: { status: 'SUCCESS', processedBy: actorRef(admin), processedAt: new Date() }, $push: { history: historyEntry('SUCCESS', admin) } },
    { returnDocument: 'after' }
  );
  if (!done) throw alreadyHandled(await Transaction.findById(tx._id));

  let wallet;
  try {
    wallet = await Wallet.findOneAndUpdate(
      { userId: tx.userId },
      { $inc: { usdtAvailable: tx.amount, usdtDeposited: tx.amount } },
      { upsert: true, setDefaultsOnInsert: true, returnDocument: 'after' }
    );
  } catch (err) {
    await Transaction.updateOne({ _id: tx._id }, { $set: { status: 'PENDING', processedBy: null, processedAt: null }, $pop: { history: 1 } });
    throw err;
  }
  await recordLedger(wallet, { kind: 'DEPOSIT', amount: tx.amount, transactionId: tx._id, actor: actorRef(admin) });

  await distributeReferralCommission(tx.userId, tx._id, tx.amount);
  await recordAgentCommission(tx);
  await logAudit(req, admin, {
    action: 'DEPOSIT_APPROVED', targetType: 'transaction', targetId: tx._id,
    summary: `Approved deposit of ${tx.amount} USDT${tx.network ? ` (${tx.network})` : ''}`,
  });
  return done;
}

export async function rejectDeposit(admin, id, { reason, note } = {}, req) {
  const why = requireReason(reason);
  const tx = await loadRequest(admin, id, 'DEPOSIT');
  if (tx.status !== 'PENDING') throw alreadyHandled(tx);

  const remark = describeNote(why, note);
  const done = await Transaction.findOneAndUpdate(
    { _id: tx._id, status: 'PENDING' },
    {
      $set: { status: 'FAILED', rejectionReason: why, description: remark, processedBy: actorRef(admin), processedAt: new Date() },
      $push: { history: historyEntry('FAILED', admin, remark) },
    },
    { returnDocument: 'after' }
  );
  if (!done) throw alreadyHandled(await Transaction.findById(tx._id));

  await logAudit(req, admin, {
    action: 'DEPOSIT_REJECTED', targetType: 'transaction', targetId: tx._id,
    summary: `Rejected deposit of ${tx.amount} USDT: ${remark}`,
  });
  return done;
}

// Take back an approved deposit (admins, with their password). The user must still have the
// money. Referral commission paid on it is taken from the earners' balances as far as it goes,
// and the agent's commission is reversed, so a paid one comes off their next payout.
export async function reverseDeposit(admin, id, { reason, confirm } = {}, req) {
  if (admin.role !== 'admin') throw new ActionError('Only an admin can reverse a deposit', 403);
  const why = String(reason || '').trim().slice(0, 300);
  if (!why) throw new ActionError('Give a reason for reversing this deposit');
  const tx = await loadRequest(admin, id, 'DEPOSIT');
  if (tx.status !== 'SUCCESS') throw new ActionError('Only an approved deposit can be reversed', 409);
  const check = await verifyStepUp(admin.id, confirm, req);
  if (!check.ok) throw new ActionError(check.error, check.status);

  const by = actorRef(admin);
  const done = await Transaction.findOneAndUpdate(
    { _id: tx._id, status: 'SUCCESS' },
    { $set: { status: 'REVERSED', reversal: { reason: why, at: new Date(), by } }, $push: { history: historyEntry('REVERSED', admin, why) } },
    { returnDocument: 'after' }
  );
  if (!done) throw new ActionError('This deposit was already reversed', 409);

  const undo = () => Transaction.updateOne({ _id: tx._id, status: 'REVERSED' }, { $set: { status: 'SUCCESS', reversal: null }, $pop: { history: 1 } });
  let wallet;
  try {
    wallet = await Wallet.findOneAndUpdate(
      { userId: tx.userId, usdtAvailable: { $gte: tx.amount } },
      { $inc: { usdtAvailable: -tx.amount, usdtDeposited: -tx.amount } },
      { returnDocument: 'after' }
    );
  } catch (err) {
    await undo();
    throw err;
  }
  if (!wallet) {
    await undo();
    const current = await Wallet.findOne({ userId: tx.userId }).select('usdtAvailable').lean();
    throw new ActionError(`The user only has ${current?.usdtAvailable ?? 0} USDT available, so ${tx.amount} USDT can't be taken back. Debit what's left with a wallet adjustment instead.`, 409);
  }
  await recordLedger(wallet, { kind: 'DEPOSIT_REVERSED', amount: -tx.amount, transactionId: tx._id, note: why, actor: by });

  let shortfall = 0;
  const referrals = await Referral.find({ transactionId: tx._id, status: { $ne: 'REVERSED' } }).lean();
  for (const referral of referrals) {
    const result = await reverseReferral(referral, `Deposit reversed: ${why}`, by);
    if (result) shortfall += referral.amount - result.recovered;
  }
  await AgentCommission.updateOne(
    { transactionId: tx._id, status: 'EARNED' },
    { $set: { status: 'REVERSED', reversal: { reason: `Deposit reversed: ${why}`, at: new Date(), by } } }
  );

  shortfall = Math.round(shortfall * 1e6) / 1e6;
  await logAudit(req, admin, {
    action: 'DEPOSIT_REVERSED', targetType: 'transaction', targetId: tx._id,
    summary: `Reversed deposit of ${tx.amount} USDT: ${why}${shortfall ? ` (${shortfall} USDT of referral commission was already spent)` : ''}`,
  });
  return done;
}

// ── Withdrawals ─────────────────────────────────────────────────────────

async function claim(admin, tx) {
  const claimed = await Transaction.findOneAndUpdate(
    { _id: tx._id, status: 'PENDING' },
    { $set: { status: 'PROCESSING', claimedBy: actorRef(admin), claimedAt: new Date() }, $push: { history: historyEntry('PROCESSING', admin) } },
    { returnDocument: 'after' }
  );
  if (!claimed) throw alreadyHandled(await Transaction.findById(tx._id));
  return claimed;
}

export async function claimWithdrawal(admin, id, req) {
  const tx = await loadRequest(admin, id, 'SELL');
  if (tx.status !== 'PENDING') throw alreadyHandled(tx);
  const claimed = await claim(admin, tx);
  await logAudit(req, admin, {
    action: isCryptoPayout(tx) ? 'WITHDRAWAL_CLAIMED' : 'SELL_CLAIMED', targetType: 'transaction', targetId: tx._id,
    summary: `Started processing ${noun(tx)} of ${describeValue(tx)}`,
  });
  return claimed;
}

async function refund(tx, admin, note) {
  const wallet = await Wallet.findOneAndUpdate(
    { userId: tx.userId },
    { $inc: { usdtAvailable: tx.amount } },
    { upsert: true, setDefaultsOnInsert: true, returnDocument: 'after' }
  );
  await recordLedger(wallet, { kind: 'WITHDRAWAL_RETURNED', amount: tx.amount, transactionId: tx._id, note, actor: actorRef(admin) });
}

export async function releaseWithdrawal(admin, id, req) {
  const tx = await loadRequest(admin, id, 'SELL');
  if (tx.status !== 'PROCESSING') throw new ActionError('Only requests being processed can be released', 409);

  const released = await Transaction.findOneAndUpdate(
    { _id: tx._id, status: 'PROCESSING', ...claimerFilter(admin) },
    { $set: { status: 'PENDING', claimedBy: null, claimedAt: null }, $push: { history: historyEntry('PENDING', admin, 'Released back to the queue') } },
    { returnDocument: 'after' }
  );
  if (!released) {
    throw alreadyHandled(await Transaction.findById(tx._id));
  }

  await logAudit(req, admin, {
    action: isCryptoPayout(tx) ? 'WITHDRAWAL_RELEASED' : 'SELL_RELEASED', targetType: 'transaction', targetId: tx._id,
    summary: `Released ${noun(tx)} of ${tx.amount} USDT back to the queue (was claimed by ${tx.claimedBy?.email || 'unknown'})`,
  });
  return released;
}

export async function payWithdrawal(admin, id, { utr, note } = {}, req) {
  // The request has to be loaded first: what counts as a valid reference depends on where
  // the money went. A sell needs a bank UTR; a crypto withdrawal needs the transaction hash,
  // which is 64+ characters and could never pass the UTR check.
  let tx = await loadRequest(admin, id, 'SELL');
  const rule = validatePayoutRef(tx, utr);
  const ref = rule.ref;
  if (!rule.ok) throw new ActionError(rule.error);

  if (await isReferenceUsed(ref, { excludeTransactionId: tx._id })) {
    throw new ActionError(`This ${rule.field} was already used for another transaction`, 409);
  }
  // Paying straight from the queue claims it first in the same step
  if (tx.status === 'PENDING') tx = await claim(admin, tx);
  else if (tx.status !== 'PROCESSING') throw alreadyHandled(tx);

  const remark = [`${rule.field} ${ref}`, note].filter(Boolean).join(' — ');
  let paid;
  try {
    paid = await Transaction.findOneAndUpdate(
      { _id: tx._id, status: 'PROCESSING', ...claimerFilter(admin) },
      {
        $set: { status: 'SUCCESS', payoutRef: ref, description: remark, processedBy: actorRef(admin), processedAt: new Date() },
        $push: { history: historyEntry('SUCCESS', admin, remark) },
      },
      { returnDocument: 'after' }
    );
  } catch (err) {
    if (err.code === 11000) throw new ActionError(`This ${rule.field} was already used for another payout`, 409);
    throw err;
  }
  if (!paid) {
    throw alreadyHandled(await Transaction.findById(tx._id));
  }

  // The USDT already left the available balance when the user placed the sell/withdrawal; now it counts as withdrawn
  await Wallet.updateOne({ userId: tx.userId }, { $inc: { usdtWithdrawn: tx.amount } });
  await distributeReferralCommission(tx.userId, tx._id, tx.amount);
  const method = paymentMethodOf(paid);
  await logAudit(req, admin, {
    action: isCryptoPayout(tx) ? 'WITHDRAWAL_SENT' : 'SELL_PAID', targetType: 'transaction', targetId: tx._id,
    summary: isCryptoPayout(tx)
      ? `Sent ${tx.amount} USDT to ${tx.network || 'wallet'} (${tx.address || 'no address'}) · Txid ${ref}`
      : `Paid ₹${(tx.inrAmount ?? 0).toLocaleString('en-IN')} for ${tx.amount} USDT${method ? ` via ${method}` : ''} · UTR ${ref}`,
  });
  return paid;
}

export async function rejectWithdrawal(admin, id, { reason, note } = {}, req) {
  const why = requireReason(reason);
  const tx = await loadRequest(admin, id, 'SELL');
  if (!['PENDING', 'PROCESSING'].includes(tx.status)) throw alreadyHandled(tx);

  const remark = describeNote(why, note);
  const wasClaimed = tx.status === 'PROCESSING';
  const done = await Transaction.findOneAndUpdate(
    { _id: tx._id, status: tx.status, ...(wasClaimed ? claimerFilter(admin) : {}) },
    {
      $set: { status: 'FAILED', rejectionReason: why, description: remark, processedBy: actorRef(admin), processedAt: new Date() },
      $push: { history: historyEntry('FAILED', admin, remark) },
    },
    { returnDocument: 'after' }
  );
  if (!done) {
    throw alreadyHandled(await Transaction.findById(tx._id));
  }

  // The USDT was auto-deducted upon request creation; always refund it on rejection
  try {
    await refund(tx, admin, `Rejected: ${remark}`);
  } catch (err) {
    await Transaction.updateOne(
      { _id: tx._id, status: 'FAILED' },
      { $set: { status: tx.status, rejectionReason: null, description: tx.description, processedBy: null, processedAt: null }, $pop: { history: 1 } }
    );
    throw err;
  }

  await logAudit(req, admin, {
    action: isCryptoPayout(tx) ? 'WITHDRAWAL_REJECTED' : 'SELL_REJECTED', targetType: 'transaction', targetId: tx._id,
    summary: `Rejected ${noun(tx)} of ${tx.amount} USDT (${tx.amount} USDT returned to the user): ${remark}`,
  });
  return done;
}

// ── Dispatch ────────────────────────────────────────────────────────────

const ACTIONS = {
  DEPOSIT: {
    approve: (admin, id, body, req) => approveDeposit(admin, id, req),
    reject: (admin, id, body, req) => rejectDeposit(admin, id, body, req),
    reverse: (admin, id, body, req) => reverseDeposit(admin, id, body, req),
  },
  SELL: {
    claim: (admin, id, body, req) => claimWithdrawal(admin, id, req),
    release: (admin, id, body, req) => releaseWithdrawal(admin, id, req),
    pay: (admin, id, body, req) => payWithdrawal(admin, id, body, req),
    reject: (admin, id, body, req) => rejectWithdrawal(admin, id, body, req),
  },
};

// Bulk payouts aren't offered: each payout needs its own UTR
export const BULK_ACTIONS = { DEPOSIT: ['approve', 'reject'], SELL: ['claim', 'reject'] };

export async function performAction(admin, id, action, body, req) {
  if (!mongoose.isValidObjectId(id)) throw new ActionError('Request not found', 404);
  const found = await Transaction.findById(id).select('type').lean();
  const handler = found && ACTIONS[found.type]?.[action];
  if (!found) throw new ActionError('Request not found', 404);
  if (!handler) throw new ActionError(`"${action}" is not available for this request`);
  return handler(admin, id, body || {}, req);
}
