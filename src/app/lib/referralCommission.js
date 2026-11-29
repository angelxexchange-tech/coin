import dbConnect from './db';
import User from './models/User';
import Wallet from './models/Wallet';
import { getSettings } from './settings';
import Referral from './models/Referral';
import { recordLedger } from './ledger';

/**
 * Distribute referral commissions up the referral chain (up to 5 levels).
 * Called when a deposit or sell transaction is confirmed by admin.
 *
 * @param {string} userId - The user whose transaction was confirmed
 * @param {string} transactionId - The confirmed transaction's _id
 * @param {number} amount - The transaction amount in USDT
 */
export async function distributeReferralCommission(userId, transactionId, amount) {
  try {
    await dbConnect();

    // Same rates (including defaults) that the invite page shows to users
    const settings = await getSettings();

    const rates = [
      settings.referralLevel1 || 0,
      settings.referralLevel2 || 0,
      settings.referralLevel3 || 0,
      settings.referralLevel4 || 0,
      settings.referralLevel5 || 0,
    ];

    // Walk up the referral chain
    let currentUserId = userId;
    // Stop at any repeat so a referral loop can never pay someone twice or pay the user themselves
    const visited = new Set([userId.toString()]);

    for (let level = 0; level < 5; level++) {
      const currentUser = await User.findById(currentUserId);
      if (!currentUser || !currentUser.referredBy) break;

      const referrerId = currentUser.referredBy;
      if (visited.has(referrerId.toString())) break;
      visited.add(referrerId.toString());
      const commissionPercent = rates[level];

      if (commissionPercent <= 0) {
        currentUserId = referrerId;
        continue;
      }

      const commissionAmount = parseFloat((amount * (commissionPercent / 100)).toFixed(6));

      if (commissionAmount <= 0) {
        currentUserId = referrerId;
        continue;
      }

      // Claim the commission before paying it. The record is unique per earner per
      // transaction, so if this transaction was already paid out the insert fails here and
      // nobody is credited twice. Paying first and recording after would double-credit on
      // any repeat call.
      try {
        await Referral.create({
          userId: referrerId,
          fromUserId: userId,
          transactionId,
          level: level + 1,
          commissionPercent,
          amount: commissionAmount,
        });
      } catch (err) {
        if (err.code === 11000) {
          console.warn(`Referral commission for transaction ${transactionId} was already paid to ${referrerId}; skipping`);
          currentUserId = referrerId;
          continue;
        }
        throw err;
      }

      // Credit referrer's wallet
      const wallet = await Wallet.findOneAndUpdate(
        { userId: referrerId },
        { $inc: { usdtAvailable: commissionAmount } },
        { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
      );
      await recordLedger(wallet, {
        kind: 'REFERRAL', amount: commissionAmount, transactionId, fromUserId: userId,
        note: `Level ${level + 1} · ${commissionPercent}% of ${amount} USDT`,
      });

      console.log(
        `Referral commission: Level ${level + 1}, ${commissionPercent}% of ${amount} = ${commissionAmount} USDT credited to user ${referrerId}`
      );

      // Move up the chain
      currentUserId = referrerId;
    }
  } catch (err) {
    console.error('Error distributing referral commissions:', err);
    // Don't throw — commission errors should not break the main transaction flow
  }
}

/**
 * Take back a referral commission. The earner may have spent it already, so this takes what's in
 * their balance, down to zero, and never leaves it negative.
 *
 * @returns {Promise<{recovered: number}|null>} null if it was already reversed
 */
export async function reverseReferral(referral, reason, actor) {
  const claimed = await Referral.findOneAndUpdate(
    { _id: referral._id, status: { $ne: 'REVERSED' } },
    { $set: { status: 'REVERSED', reversal: { reason, at: new Date(), by: actor, recovered: 0 } } }
  );
  if (!claimed) return null;

  const before = await Wallet.findOneAndUpdate(
    { userId: referral.userId },
    [{ $set: { usdtAvailable: { $max: [0, { $subtract: ['$usdtAvailable', referral.amount] }] } } }],
    { returnDocument: 'before', updatePipeline: true }
  );
  const recovered = Math.round(Math.min(before?.usdtAvailable ?? 0, referral.amount) * 1e6) / 1e6;
  if (recovered > 0) {
    await recordLedger({ userId: referral.userId, usdtAvailable: before.usdtAvailable - recovered }, {
      kind: 'REFERRAL_REVERSED', amount: -recovered, transactionId: referral.transactionId, fromUserId: referral.fromUserId, note: reason, actor,
    });
  }
  await Referral.updateOne({ _id: referral._id }, { $set: { 'reversal.recovered': recovered } });
  return { recovered };
}
