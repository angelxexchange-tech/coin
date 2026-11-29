import LedgerEntry from './models/LedgerEntry';

// Records a change to a user's available balance. `wallet` is the wallet document returned by
// the atomic update *after* the change (returnDocument: 'after'), so balanceAfter is exact.
// Never throws: the balance has already changed, and a missing line is visible in the
// running balance rather than failing the action that moved the money.
export async function recordLedger(wallet, { kind, amount, transactionId = null, fromUserId = null, category = null, note = null, actor = null }) {
  try {
    await LedgerEntry.create({
      userId: wallet.userId,
      kind,
      amount,
      balanceAfter: wallet.usdtAvailable,
      transactionId,
      fromUserId,
      category,
      note,
      actor,
    });
  } catch (err) {
    console.error('⚠️ Ledger write failed:', kind, String(wallet?.userId), err.message);
  }
}
