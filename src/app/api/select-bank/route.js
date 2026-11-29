import mongoose from "mongoose";
import dbConnect from "@/lib/db";
import BankCard from "@/lib/models/BankCard";
import { getCurrentUser } from "@/lib/auth";

// Marks one of the current user's bank cards as their default payout account
export async function POST(req) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 });
    }

    const { bankId } = await req.json();
    if (!mongoose.isValidObjectId(bankId)) {
      return new Response(JSON.stringify({ message: "Bank not found" }), { status: 404 });
    }

    await dbConnect();

    const bankCard = await BankCard.findOne({ _id: bankId, userId: user._id });
    if (!bankCard) {
      return new Response(JSON.stringify({ message: "Bank not found" }), { status: 404 });
    }

    await BankCard.updateMany({ userId: user._id, _id: { $ne: bankCard._id } }, { $set: { isSelected: false } });
    await BankCard.updateOne({ _id: bankCard._id }, { $set: { isSelected: true } });

    return new Response(JSON.stringify({ message: "Bank selected" }), { status: 200 });
  } catch (error) {
    console.error("Error selecting bank:", error);
    return new Response(JSON.stringify({ message: "Internal Server Error" }), { status: 500 });
  }
}
