import dbConnect from "@/lib/db";
import CryptoWallet from "@/lib/models/CryptoWallet";
import { getCurrentUser } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function GET(req) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await dbConnect();
    const wallets = await CryptoWallet.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .lean();

    const mapped = wallets.map((w) => ({
      id: w._id.toString(),
      address: w.address,
      network: w.network || "TRC20",
      currency: w.currency || "USDT",
      label: w.label || "",
      isSelected: Boolean(w.isSelected),
      createdAt: w.createdAt,
    }));

    return NextResponse.json({ wallets: mapped }, { status: 200 });
  } catch (err) {
    console.error("GET /api/crypto-wallets error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { address, network = "TRC20", currency = "USDT", label = "" } = await req.json();

    if (!address || !address.trim()) {
      return NextResponse.json({ error: "Please enter wallet address." }, { status: 400 });
    }

    const cleanAddress = address.trim();
    if (!/^T[A-Za-z0-9]{33}$/.test(cleanAddress)) {
      return NextResponse.json({ error: "Please enter a valid TRC20 wallet address." }, { status: 400 });
    }

    await dbConnect();

    // Check if exists
    const existing = await CryptoWallet.findOne({ userId: user._id, address: cleanAddress });
    if (existing) {
      return NextResponse.json({ error: "This wallet address is already added." }, { status: 400 });
    }

    const newWallet = await CryptoWallet.create({
      userId: user._id,
      address: cleanAddress,
      network: network.toUpperCase(),
      currency: currency.toUpperCase(),
      label: label.trim(),
    });

    return NextResponse.json({
      success: true,
      wallet: {
        id: newWallet._id.toString(),
        address: newWallet.address,
        network: newWallet.network,
        currency: newWallet.currency,
        label: newWallet.label,
      },
    });
  } catch (err) {
    console.error("POST /api/crypto-wallets error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

