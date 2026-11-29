import mongoose from "mongoose";
import dbConnect from "@/lib/db";
import Transaction from "@/lib/models/Transaction";
import CryptoWallet from "@/lib/models/CryptoWallet";
import Wallet from "@/lib/models/Wallet";
import { getSettings } from "@/lib/settings";
import { recordLedger } from "@/lib/ledger";
import { newTransactionId } from "@/lib/transactionIds";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

// A cold start opens the Mongo connection before this handler does any work, which on the
// platform's 10s default can leave too little room to finish. The wallet is debited before
// the transaction row is written, and the rollback only runs if the handler is still alive,
// so being killed mid-request is what this budget is protecting against.
export const maxDuration = 30;

export async function GET(req) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await dbConnect();
    const settings = await getSettings();
    const wallet = await Wallet.findOne({ userId: user._id }).lean();
    const available = wallet?.usdtAvailable || 0;

    return NextResponse.json({
      available,
      withdrawMin: settings.withdrawMin || 10,
      withdrawMax: settings.withdrawMax || 0,
      fee: Number(settings.withdrawFee) || 0,
      feePercent: Number(settings.withdrawFeePercent) || 0,
    });
  } catch (err) {
    console.error("GET /api/withdraw error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }

    const body = await req.json();
    const amount = Number(body.amount);
    let address = String(body.address || "").trim();
    let currency = String(body.currency || "USDT").toUpperCase();
    let network = String(body.network || "TRC20").toUpperCase();

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Please enter a valid amount." }, { status: 400 });
    }

    await dbConnect();

    // If walletId is provided, look up the saved crypto wallet
    if (body.walletId && mongoose.isValidObjectId(body.walletId)) {
      const saved = await CryptoWallet.findOne({ _id: body.walletId, userId: user._id }).lean();
      if (saved) {
        address = saved.address;
        currency = (saved.currency || currency).toUpperCase();
        network = (saved.network || network).toUpperCase();
      }
    }

    if (!address) {
      return NextResponse.json({ error: "Please enter or select a wallet address." }, { status: 400 });
    }

    // Basic address check
    if (network === "TRC20" && (!address.startsWith("T") || address.length < 30 || address.length > 36)) {
      return NextResponse.json(
        { error: "Invalid TRC20 wallet address. TRC20 addresses start with 'T'." },
        { status: 400 }
      );
    }

    const settings = await getSettings();
    const minWithdraw = settings.withdrawMin || 10;
    const maxWithdraw = settings.withdrawMax || 0;

    if (amount < minWithdraw) {
      return NextResponse.json(
        { error: `Minimum withdrawal amount is ${minWithdraw} ${currency}.` },
        { status: 400 }
      );
    }
    if (maxWithdraw > 0 && amount > maxWithdraw) {
      return NextResponse.json(
        { error: `Maximum withdrawal amount is ${maxWithdraw} ${currency}.` },
        { status: 400 }
      );
    }

    const flatFee = Number(settings.withdrawFee) || 0;
    const percentFee = Number(settings.withdrawFeePercent) || 0;
    const calculatedPercent = (amount * percentFee) / 100;
    const totalFee = Math.round((flatFee + calculatedPercent) * 100) / 100;
    const netAmount = Math.max(0, Math.round((amount - totalFee) * 100) / 100);

    if (amount <= totalFee) {
      return NextResponse.json({
        error: `Withdrawal amount (${amount} ${currency}) must be greater than withdrawal fee (${totalFee} ${currency}).`
      }, { status: 400 });
    }

    // Atomically deduct USDT balance immediately upon request submission
    const updatedWallet = await Wallet.findOneAndUpdate(
      { userId: user._id, usdtAvailable: { $gte: amount } },
      { $inc: { usdtAvailable: -amount } },
      { returnDocument: "after" }
    );

    if (!updatedWallet) {
      const current = await Wallet.findOne({ userId: user._id }).lean();
      return NextResponse.json(
        { error: `Insufficient available balance. Available: ${(current?.usdtAvailable || 0).toFixed(2)} ${currency}.` },
        { status: 400 }
      );
    }

    // A withdrawal returns USDT to a wallet; it is not an INR sale, so it gets its own id
    // prefix and carries no rate or INR payout (which would otherwise be counted as INR paid out)
    const depositId = newTransactionId("WDR");
    const rate = null;
    const inrAmount = null;

    let transaction;
    try {
      transaction = await Transaction.create({
        userId: user._id,
        depositId,
        type: "SELL",
        amount,
        fee: totalFee,
        netAmount,
        rate,
        inrAmount,
        currency,
        network,
        address,
        bankDetails: {
          payeeName: `${currency} (${network})`,
          accountNo: address,
          bankName: `${network} Wallet`,
          ifsc: network,
        },
        status: "PENDING",
        description: `Withdrawal of ${amount} ${currency} to ${address}${totalFee > 0 ? ` (Fee: ${totalFee} ${currency})` : ""}`,
      });

      await recordLedger(updatedWallet, {
        kind: "WITHDRAWAL",
        amount: -amount,
        transactionId: transaction._id,
        note: `Withdrawal of ${amount} ${currency} to ${network} (${address})${totalFee > 0 ? ` (Fee: ${totalFee} ${currency}, Net: ${netAmount} ${currency})` : ""}`
      });
    } catch (txErr) {
      // Roll back deduction if transaction creation failed
      await Wallet.updateOne({ userId: user._id }, { $inc: { usdtAvailable: amount } });
      throw txErr;
    }

    return NextResponse.json({
      success: true,
      message: "Withdrawal request submitted successfully!",
      transaction,
      withdrawal: {
        id: transaction._id.toString(),
        referenceId: depositId,
        amount,
        fee: totalFee,
        netAmount,
        currency,
        network,
        address,
        status: "PENDING",
      },
    });
  } catch (err) {
    console.error("POST /api/withdraw error:", err);
    return NextResponse.json({ error: "Server error. Please try again." }, { status: 500 });
  }
}
