import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import Transaction from "@/lib/models/Transaction";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { verifyWalletIntegrity } from "@/lib/walletSecurity";
import { newTransactionId } from "@/lib/transactionIds";
import { validateTxid } from "@/lib/transactionChannel";
import { isReferenceUsed } from "@/lib/uniqueRef";

// DEP and 14 digits. The deposit page shows the ID it will submit, so that one is kept; anything
// else (such as a page left open from an older version) gets a new one.
const DEPOSIT_ID = /^DEP\d{14}$/;

// A cold start opens the Mongo connection before this handler does any work; on the
// platform's 10s default the request can be killed and the client gets an HTML error page
// instead of JSON, which it can only report as a blank failure.
export const maxDuration = 30;

export async function POST(req) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { network, txid } = body;
    const depositId = DEPOSIT_ID.test(body.depositId) ? body.depositId : newTransactionId("DEP");
    const amount = Number(body.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const chain = String(network || '').toUpperCase();
    const txCheck = validateTxid(txid, chain);
    if (!txCheck.ok) {
      return NextResponse.json({ error: txCheck.error }, { status: 400 });
    }

    await dbConnect();
    const settings = await getSettings();

    const integrity = verifyWalletIntegrity(settings);
    if (!integrity.valid) {
      return NextResponse.json({
        error: "Deposits are temporarily suspended for security verification. Please contact support."
      }, { status: 503 });
    }

    if (amount < settings.depositMin) {
      return NextResponse.json({ error: `Minimum deposit amount is ${settings.depositMin} USDT.` }, { status: 400 });
    }

    // Record the platform address configured for this network, not whatever the client sent.
    // The network is checked against the list first: looking it up straight in an object
    // would accept inherited keys such as "constructor" and hand back a function.
    const addresses = { TRC20: settings.trc20Address, ERC20: settings.erc20Address };
    const address = Object.hasOwn(addresses, chain) ? addresses[chain] : null;
    if (!address) {
      return NextResponse.json({ error: "Deposits are not available for this network" }, { status: 400 });
    }

    if (await isReferenceUsed(txCheck.txid)) {
      return NextResponse.json({ error: "This Transaction ID has already been used" }, { status: 409 });
    }

    const transaction = await Transaction.create({
      userId: user._id,
      depositId,
      txnId: txCheck.txid,
      type: "DEPOSIT",
      amount,
      network: chain,
      address,
      status: "PENDING",
    });

    return NextResponse.json({ success: true, transaction });
  } catch (err) {
    console.error("Deposit error:", err);
    if (err.code === 11000) {
      if (err.keyPattern?.txnId) {
        return NextResponse.json({ error: "Transaction ID already used" }, { status: 400 });
      }
      if (err.keyPattern?.depositId) {
        return NextResponse.json({ error: "Deposit request already submitted" }, { status: 400 });
      }
      return NextResponse.json({ error: "Duplicate entry" }, { status: 400 });
    }
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
