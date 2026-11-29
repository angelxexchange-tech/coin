import dbConnect from "@/lib/db";
import Wallet from "@/lib/models/Wallet";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req) {
  const user = await getCurrentUser(req);

  if (!user) {
    return new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 });
  }

  try {
    await dbConnect();

    // Create the wallet if it doesn't exist; an upsert avoids a duplicate-key error
    // when two requests for a new user arrive at the same time
    const wallet = await Wallet.findOneAndUpdate(
      { userId: user._id },
      { $setOnInsert: { usdtAvailable: 0, usdtDeposited: 0, usdtWithdrawn: 0 } },
      { upsert: true, returnDocument: "after" }
    );

    return new Response(JSON.stringify(wallet), { status: 200 });
  } catch (err) {
    console.error("Wallet fetch error:", err);
    return new Response(JSON.stringify({ message: "Server error" }), { status: 500 });
  }
}
