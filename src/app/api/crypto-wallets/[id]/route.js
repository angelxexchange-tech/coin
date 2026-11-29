import dbConnect from "@/lib/db";
import CryptoWallet from "@/lib/models/CryptoWallet";
import { getCurrentUser } from "@/lib/auth";
import { NextResponse } from "next/server";
import mongoose from "mongoose";

export async function GET(req, { params }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid wallet id" }, { status: 400 });
    }

    await dbConnect();
    const wallet = await CryptoWallet.findOne({ _id: id, userId: user._id }).lean();
    if (!wallet) {
      return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
    }

    return NextResponse.json({
      wallet: {
        id: wallet._id.toString(),
        address: wallet.address,
        network: wallet.network || "TRC20",
        currency: wallet.currency || "USDT",
        label: wallet.label || "",
        isSelected: Boolean(wallet.isSelected),
        createdAt: wallet.createdAt,
      },
    }, { status: 200 });
  } catch (err) {
    console.error("GET /api/crypto-wallets/[id] error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PUT(req, { params }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid wallet id" }, { status: 400 });
    }

    const body = await req.json();
    const updateData = {};

    if (body.address !== undefined) {
      const cleanAddress = String(body.address || "").trim();
      if (!cleanAddress) {
        return NextResponse.json({ error: "Address cannot be empty" }, { status: 400 });
      }
      if (!/^T[A-Za-z0-9]{33}$/.test(cleanAddress)) {
        return NextResponse.json({ error: "Please enter a valid TRC20 wallet address." }, { status: 400 });
      }
      updateData.address = cleanAddress;
    }

    if (body.network !== undefined) {
      updateData.network = String(body.network || "TRC20").toUpperCase();
    }
    if (body.currency !== undefined) {
      updateData.currency = String(body.currency || "USDT").toUpperCase();
    }
    if (body.label !== undefined) {
      updateData.label = String(body.label || "").trim();
    }
    if (body.isSelected !== undefined) {
      updateData.isSelected = Boolean(body.isSelected);
    }

    await dbConnect();

    // If setting as selected, deselect others for this user
    if (updateData.isSelected) {
      await CryptoWallet.updateMany({ userId: user._id }, { $set: { isSelected: false } });
    }

    const updated = await CryptoWallet.findOneAndUpdate(
      { _id: id, userId: user._id },
      { $set: updateData },
      { returnDocument: "after" }
    );

    if (!updated) {
      return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Wallet updated successfully",
      wallet: {
        id: updated._id.toString(),
        address: updated.address,
        network: updated.network,
        currency: updated.currency,
        label: updated.label,
        isSelected: updated.isSelected,
      },
    }, { status: 200 });
  } catch (err) {
    console.error("PUT /api/crypto-wallets/[id] error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(req, ctx) {
  return PUT(req, ctx);
}

export async function DELETE(req, { params }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid wallet id" }, { status: 400 });
    }

    await dbConnect();
    const result = await CryptoWallet.findOneAndDelete({ _id: id, userId: user._id });

    if (!result) {
      return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Wallet deleted successfully" }, { status: 200 });
  } catch (err) {
    console.error("DELETE /api/crypto-wallets/[id] error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
