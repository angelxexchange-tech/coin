import mongoose from "mongoose";
import dbConnect from "@/lib/db";
import Transaction from "@/lib/models/Transaction";
import BankCard from "@/lib/models/BankCard";
import Wallet from "@/lib/models/Wallet";
import { getSettings } from "@/lib/settings";
import { effectiveRate, inrPayout } from "@/lib/rates";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { newTransactionId } from "@/lib/transactionIds";
import { recordLedger } from "@/lib/ledger";
import { normalizePaymentMethod } from "@/lib/transactionChannel";

// A cold start opens the Mongo connection before this handler does any work, which on the
// platform's 10s default can leave too little room to finish. The wallet is debited before
// the transaction row is written, and the rollback only runs if the handler is still alive,
// so being killed mid-request is what this budget is protecting against.
export const maxDuration = 30;

export async function POST(req) {
  try {
    const body = await req.json();
    const {
      bank,
      amount: rawAmount,
      destinationType,
      cryptoAddress,
      network: requestedNetwork,
      paymentMethod: rawPaymentMethod,
    } = body;

    // Loads the account, so deleted and suspended users can't sell with an old token
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = user._id;

    const amount = Number(rawAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Please enter a valid amount." }, { status: 400 });
    }

    await dbConnect();
    const settings = await getSettings();

    if (settings.withdrawMin > 0 && amount < settings.withdrawMin) {
      return NextResponse.json({ error: `Minimum withdrawal/sell amount is ${settings.withdrawMin} USDT.` }, { status: 400 });
    }

    if (settings.withdrawMax > 0 && amount > settings.withdrawMax) {
      return NextResponse.json({ error: `Maximum withdrawal/sell amount is ${settings.withdrawMax} USDT.` }, { status: 400 });
    }

    // Calculate withdrawal charges (flat fee + percentage fee)
    const flatFee = Number(settings.withdrawFee) || 0;
    const percentFee = Number(settings.withdrawFeePercent) || 0;
    const calculatedPercent = (amount * percentFee) / 100;
    const totalFee = Math.round((flatFee + calculatedPercent) * 100) / 100;
    const netAmount = Math.max(0, Math.round((amount - totalFee) * 100) / 100);

    if (amount <= totalFee) {
      return NextResponse.json({
        error: `Withdrawal amount (${amount} USDT) must be greater than withdrawal fee (${totalFee} USDT).`
      }, { status: 400 });
    }

    const isCrypto = destinationType === "CRYPTO" || Boolean(cryptoAddress);
    let bankDetails = null;
    let network = "BANK";
    let paymentMethod = null;
    let address = "";

    if (isCrypto) {
      const cleanAddr = String(cryptoAddress || "").trim();
      if (!cleanAddr) {
        return NextResponse.json({ error: "Please provide a recipient crypto wallet address." }, { status: 400 });
      }

      network = String(requestedNetwork || "").toUpperCase();
      if (!network || !["TRC20", "ERC20"].includes(network)) {
        network = cleanAddr.startsWith("0x") ? "ERC20" : "TRC20";
      }

      const pattern = network === "TRC20" ? /^T[1-9A-HJ-NP-Za-km-z]{33}$/ : /^0x[0-9a-fA-F]{40}$/;
      if (!pattern.test(cleanAddr)) {
        return NextResponse.json({ error: `Invalid ${network} wallet address format.` }, { status: 400 });
      }

      address = cleanAddr;
    } else {
      const hasPaymentMethod = rawPaymentMethod !== undefined && rawPaymentMethod !== null && String(rawPaymentMethod).trim() !== "";
      const normalizedMethod = normalizePaymentMethod(rawPaymentMethod);
      if (hasPaymentMethod && !normalizedMethod) {
        return NextResponse.json({ error: "Invalid payment method. Please select NEFT or IMPS." }, { status: 400 });
      }
      paymentMethod = normalizedMethod || "IMPS";

      const bankId = bank?.id || bank?._id;
      if (!mongoose.isValidObjectId(bankId)) {
        return NextResponse.json({ error: "Please select a bank account." }, { status: 400 });
      }

      // Use the bank card stored for this user rather than details sent by the client
      const bankCard = await BankCard.findOne({ _id: bankId, userId }).lean();
      if (!bankCard) {
        return NextResponse.json({ error: "Bank account not found." }, { status: 400 });
      }

      bankDetails = {
        id: bankCard._id.toString(),
        accountNo: bankCard.accountNo,
        bankName: bankCard.bankName,
        ifsc: bankCard.ifsc,
        payeeName: bankCard.payeeName,
      };
      network = "BANK";
      address = bankCard.accountNo;
    }

    // Atomically deduct USDT balance immediately upon request submission
    // to prevent double-spending or creating multiple sell orders with the same balance
    const updatedWallet = await Wallet.findOneAndUpdate(
      { userId, usdtAvailable: { $gte: amount } },
      { $inc: { usdtAvailable: -amount } },
      { returnDocument: "after" }
    );

    if (!updatedWallet) {
      const current = await Wallet.findOne({ userId }).lean();
      return NextResponse.json({
        error: `Insufficient available balance. Available: ${(current?.usdtAvailable || 0).toFixed(2)} USDT.`
      }, { status: 400 });
    }

    let transaction;
    try {
      const inrValue = isCrypto ? null : inrPayout(netAmount, settings);
      transaction = await Transaction.create({
        userId,
        // Crypto payouts are withdrawals, not sells, and are labelled as such
        depositId: newTransactionId(isCrypto ? "WDR" : "SELL"),
        type: "SELL",
        amount,
        fee: totalFee,
        netAmount,
        rate: isCrypto ? null : effectiveRate(netAmount, settings),
        inrAmount: inrValue,
        currency: "USDT",
        network,
        paymentMethod,
        address,
        bankDetails,
        status: "PENDING",
      });

      const feeNotice = totalFee > 0 ? ` (Fee: ${totalFee} USDT, Net: ${netAmount} USDT)` : "";
      await recordLedger(updatedWallet, {
        kind: "WITHDRAWAL",
        amount: -amount,
        transactionId: transaction._id,
        note: isCrypto
          ? `Withdrawal of ${amount} USDT to ${network} (${address})${feeNotice}`
          : `Sell request placed for ${amount} USDT (₹${(inrValue ?? 0).toFixed(2)}) via ${paymentMethod}${feeNotice}`
      });
    } catch (txErr) {
      // Roll back the deduction if transaction creation failed
      await Wallet.updateOne({ userId }, { $inc: { usdtAvailable: amount } });
      throw txErr;
    }

    return NextResponse.json({
      success: true,
      transaction,
      fee: totalFee,
      netAmount,
      availableBalance: updatedWallet.usdtAvailable
    });
  } catch (err) {
    console.error("Error creating selling request:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
