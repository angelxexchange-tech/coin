import { NextResponse } from "next/server";
import { ownUserMasker } from "@/lib/agents";
import { normalizeMobile } from "@/lib/phone";
import { verifyStepUp } from "@/lib/adminSecurity";
import { logAudit } from "@/lib/audit";
import User from "@/lib/models/User";
import Wallet from "@/lib/models/Wallet";
import BankCard from "@/lib/models/BankCard";
import Transaction from "@/lib/models/Transaction";
import Referral from "@/lib/models/Referral";
import UserNote from "@/lib/models/UserNote";
import Admin from "@/lib/models/Admin";
import AgentCommission from "@/lib/models/AgentCommission";
import CryptoWallet from "@/lib/models/CryptoWallet";
import LedgerEntry from "@/lib/models/LedgerEntry";
import OtpRequest from "@/lib/models/OtpRequest";
import { guardUserRoute } from "./guard";
import { QUEUE_EXPR } from "@/lib/transactionChannel";

// Wiping an account touches a dozen collections; a cold start on the platform default would
// cut the request off mid-way.
export const maxDuration = 30;

const OPEN = { type: { $in: ["DEPOSIT", "SELL"] }, status: { $in: ["PENDING", "PROCESSING"] } };

// GET /api/admin/users/:id — everything the user page header and Overview tab show: profile,
// status, wallet, bank accounts (with what was paid out to each), referrer and activity counts
export async function GET(req, { params }) {
  const guard = await guardUserRoute(req, params, { read: true });
  if (guard.error) return guard.error;
  const { admin, userId } = guard;

  try {
    const user = await User.findById(userId).select("-otp -otpExpiry -otpSentAt -otpAttempts").lean();
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const [wallet, bankCards, payouts, referrer, referred, open, completed, commission, notes, lastTx] = await Promise.all([
      Wallet.findOne({ userId }).lean(),
      BankCard.find({ userId }).sort({ createdAt: -1 }).lean(),
      Transaction.aggregate([
        { $match: { userId, type: "SELL", status: "SUCCESS" } },
        { $addFields: { queue: QUEUE_EXPR } },
        // Bank payouts only: a crypto withdrawal's "account no" is a wallet address
        { $match: { queue: "SELL" } },
        { $group: { _id: "$bankDetails.accountNo", count: { $sum: 1 }, inr: { $sum: { $ifNull: ["$inrAmount", 0] } }, last: { $max: "$processedAt" } } },
      ]),
      user.referredBy ? User.findById(user.referredBy).select("fullName mobile email referralCode status").lean() : null,
      User.countDocuments({ referredBy: userId }),
      Transaction.aggregate([
        { $match: { userId, ...OPEN } },
        { $addFields: { queue: QUEUE_EXPR } },
        { $group: { _id: "$queue", count: { $sum: 1 }, amount: { $sum: "$amount" } } },
      ]),
      Transaction.aggregate([
        { $match: { userId, type: { $in: ["DEPOSIT", "SELL"] }, status: "SUCCESS" } },
        { $addFields: { queue: QUEUE_EXPR } },
        { $group: { _id: "$queue", count: { $sum: 1 }, amount: { $sum: "$amount" }, inr: { $sum: { $ifNull: ["$inrAmount", 0] } } } },
      ]),
      Referral.aggregate([{ $match: { userId, status: { $ne: 'REVERSED' } } }, { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: "$amount" } } }]),
      UserNote.countDocuments({ userId }),
      Transaction.findOne({ userId }).sort({ createdAt: -1 }).select("createdAt").lean(),
    ]);

    (await ownUserMasker(admin))(referrer);

    const { agentId, agentAssignedAt, agentSource, ...profile } = user;
    let agent = null;
    if (agentId) {
      const [record, earned] = await Promise.all([
        Admin.findById(agentId).select('email agent disabled').lean(),
        AgentCommission.aggregate([{ $match: { agentId, userId, status: 'EARNED' } }, { $group: { _id: null, amount: { $sum: '$amount' } } }]),
      ]);
      if (record) {
        agent = {
          _id: record._id, email: record.email, code: record.agent?.code, commissionPercent: record.agent?.commissionPercent || 0,
          active: Boolean(record.agent?.enabled && !record.disabled), source: agentSource, assignedAt: agentAssignedAt, earned: earned[0]?.amount || 0,
        };
      }
    }

    const of = (rows, key) => rows.find((r) => r._id === key) || { count: 0, amount: 0, inr: 0 };
    const pick = ({ count, amount, inr }) => ({ count, amount, inr });
    return NextResponse.json({
      user: {
        ...profile,
        agent,
        wallet: wallet || { usdtAvailable: 0, usdtDeposited: 0, usdtWithdrawn: 0 },
        bankCards: bankCards.map((card) => {
          const paid = payouts.find((p) => p._id === card.accountNo);
          return { ...card, payouts: { count: paid?.count || 0, inr: paid?.inr || 0, lastAt: paid?.last || null } };
        }),
        referrer,
        stats: {
          referred,
          openDeposits: pick(of(open, "DEPOSIT")),
          openSells: pick(of(open, "SELL")),
          openWithdrawals: pick(of(open, "WITHDRAW")),
          deposits: pick(of(completed, "DEPOSIT")),
          sells: pick(of(completed, "SELL")),
          withdrawals: pick(of(completed, "WITHDRAW")),
          commission: { count: commission[0]?.count || 0, amount: commission[0]?.amount || 0 },
          notes,
          lastActivityAt: lastTx?.createdAt || null,
        },
      },
    });
  } catch (err) {
    console.error("Error fetching user:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// PATCH /api/admin/users/:id { fullName?, email?, mobile?, confirm? } (admins). Login is by mobile,
// so changing the number needs the admin's password and signs the user out everywhere.
export async function PATCH(req, { params }) {
  const guard = await guardUserRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, id, userId } = guard;

  const body = await req.json().catch(() => ({}));
  try {
    const user = await User.findById(userId).select("fullName mobile email").lean();
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const set = {};
    const unset = {};
    const changes = {};
    const change = (field, value) => {
      if ((user[field] ?? null) === (value ?? null)) return;
      changes[field] = { from: user[field] ?? null, to: value ?? null };
      if (value === null) unset[field] = "";
      else set[field] = value;
    };
    if ("fullName" in body) change("fullName", String(body.fullName ?? "").trim().slice(0, 80) || null);
    if ("email" in body) {
      const email = String(body.email ?? "").trim().toLowerCase();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Please enter a valid email" }, { status: 400 });
      change("email", email || null);
    }
    if ("mobile" in body) {
      const mobile = normalizeMobile(body.mobile);
      if (!mobile) return NextResponse.json({ error: "Please enter a valid 10-digit mobile number" }, { status: 400 });
      change("mobile", mobile);
    }
    if (!Object.keys(changes).length) return NextResponse.json({ success: true, unchanged: true });

    if (changes.mobile) {
      const check = await verifyStepUp(admin.id, body.confirm, req);
      if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
      set.tokensValidFrom = new Date(Math.floor(Date.now() / 1000) * 1000);
    }
    await User.updateOne({ _id: userId }, {
      ...(Object.keys(set).length && { $set: set }),
      ...(Object.keys(unset).length && { $unset: unset }),
    });
    await logAudit(req, admin, {
      action: "USER_UPDATED", targetType: "user", targetId: id,
      summary: `Changed ${Object.keys(changes).join(", ")} of ${user.mobile ? `+91 ${user.mobile}` : user.email || id}`,
      changes,
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    if (err.code === 11000) {
      const field = err.keyPattern?.mobile ? "mobile number" : "email";
      return NextResponse.json({ error: `Another account already uses this ${field}` }, { status: 409 });
    }
    console.error("Error updating user:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// DELETE /api/admin/users/:id { confirm: { password, code }, mobile } (admins).
// Erases the account and everything belonging to it. Irreversible, so it needs the admin's
// password (and 2FA code when enabled) and the user's own mobile number typed back.
//
// Deliberately NOT deleted, because the rows are someone else's record, not this user's:
//   • audit logs       — what admins did, the accountability trail; it must survive its subject
//   • referrals and ledger entries where this user is `fromUserId` — another user's earnings,
//     already credited to their balance; removing them would misstate that user's history
//   • agent commissions — an agent's earnings, which payouts are reconciled against
// The response and the audit entry report how many such rows were kept.
//
// A deposit or payout still open would leave the queues holding work for an account that no
// longer exists, so those block the deletion and have to be settled first.
export async function DELETE(req, { params }) {
  const guard = await guardUserRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, id, userId } = guard;

  const body = await req.json().catch(() => ({}));
  try {
    const user = await User.findById(userId).select("fullName mobile email referralCode createdAt").lean();
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    // Typed back by the admin, so a misclick on the wrong user page cannot delete anyone.
    // Accounts from before mobile login have no number, so they are confirmed by email or id.
    const typed = String(body.mobile ?? "").trim();
    const expected = user.mobile || user.email || String(user._id);
    const matches = user.mobile
      ? normalizeMobile(typed) === user.mobile
      : typed.toLowerCase() === expected.toLowerCase();
    if (!matches) {
      return NextResponse.json({
        error: user.mobile
          ? "The mobile number you typed does not match this account"
          : "What you typed does not match this account",
      }, { status: 400 });
    }

    const open = await Transaction.countDocuments({ userId, ...OPEN });
    if (open) {
      return NextResponse.json({
        error: `This user has ${open} request${open > 1 ? "s" : ""} still open. Approve or reject ${open > 1 ? "them" : "it"} first.`,
      }, { status: 409 });
    }

    const check = await verifyStepUp(admin.id, body.confirm, req);
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

    const wallet = await Wallet.findOne({ userId }).select("usdtAvailable").lean();
    const [keptReferrals, keptLedger, keptCommissions] = await Promise.all([
      Referral.countDocuments({ fromUserId: userId }),
      LedgerEntry.countDocuments({ fromUserId: userId }),
      AgentCommission.countDocuments({ userId }),
    ]);

    // The user document goes last: if a step fails the account still exists, so the admin can
    // simply run the deletion again. Every delete here is idempotent.
    const [transactions, ledger, referrals, bankCards, cryptoWallets, notes] = await Promise.all([
      Transaction.deleteMany({ userId }),
      LedgerEntry.deleteMany({ userId }),
      Referral.deleteMany({ userId }),
      BankCard.deleteMany({ userId }),
      CryptoWallet.deleteMany({ userId }),
      UserNote.deleteMany({ userId }),
    ]);
    await Wallet.deleteOne({ userId });
    // Their referrals would otherwise point at an account that no longer exists
    const orphanedReferrals = await User.updateMany({ referredBy: userId }, { $set: { referredBy: null } });
    // Lets the same number sign up again straight away instead of waiting out the cooldown
    if (user.mobile) await OtpRequest.deleteOne({ mobile: user.mobile });
    await User.deleteOne({ _id: userId });

    const deleted = {
      transactions: transactions.deletedCount,
      ledgerEntries: ledger.deletedCount,
      referrals: referrals.deletedCount,
      bankCards: bankCards.deletedCount,
      cryptoWallets: cryptoWallets.deletedCount,
      notes: notes.deletedCount,
      referredUsersDetached: orphanedReferrals.modifiedCount,
    };
    const kept = { referralsEarnedByOthers: keptReferrals, ledgerEntriesOfOthers: keptLedger, agentCommissions: keptCommissions };

    await logAudit(req, admin, {
      action: "USER_DELETED",
      targetType: "user",
      targetId: id,
      summary: `Deleted ${user.fullName || "user"} ${user.mobile ? `+91 ${user.mobile}` : user.email || id}`
        + ` — balance ${wallet?.usdtAvailable ?? 0} USDT, ${deleted.transactions} transactions`,
      changes: {
        account: { from: { fullName: user.fullName ?? null, mobile: user.mobile ?? null, email: user.email ?? null, referralCode: user.referralCode ?? null, joined: user.createdAt ?? null }, to: null },
        balanceAtDeletion: { from: wallet?.usdtAvailable ?? 0, to: null },
        deleted: { from: null, to: deleted },
        kept: { from: null, to: kept },
      },
    });

    return NextResponse.json({ success: true, deleted, kept, balanceAtDeletion: wallet?.usdtAvailable ?? 0 });
  } catch (err) {
    console.error("Error deleting user:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
