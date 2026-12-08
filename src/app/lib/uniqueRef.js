import Transaction from './models/Transaction';
import AgentPayout from './models/AgentPayout';
import AgentWithdrawal from './models/AgentWithdrawal';
import { escapeRegex } from './listQuery';

// Checks case-insensitively across deposits, user withdrawals/sells, agent withdrawals, and
// non-voided agent payouts so one TxID or payout reference can only ever be used once.
export async function isReferenceUsed(ref, { excludeTransactionId = null, excludeWithdrawalId = null } = {}) {
  const clean = String(ref || '').trim();
  if (!clean) return false;
  const exactInsensitive = new RegExp(`^${escapeRegex(clean)}$`, 'i');

  const txFilter = {
    $or: [{ txnId: exactInsensitive }, { payoutRef: exactInsensitive }],
    ...(excludeTransactionId ? { _id: { $ne: excludeTransactionId } } : {}),
  };
  const wdFilter = {
    payoutRef: exactInsensitive,
    ...(excludeWithdrawalId ? { _id: { $ne: excludeWithdrawalId } } : {}),
  };

  const [inTx, inWithdrawal, inPayout] = await Promise.all([
    Transaction.exists(txFilter),
    AgentWithdrawal.exists(wdFilter),
    AgentPayout.exists({ reference: exactInsensitive }),
  ]);

  return Boolean(inTx || inWithdrawal || inPayout);
}
