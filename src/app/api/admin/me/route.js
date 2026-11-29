import { verifyAdminCookie } from "@/lib/adminAuth";
import { NextResponse } from "next/server";

export async function GET(req) {
  try {
    const admin = await verifyAdminCookie(req);
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    return NextResponse.json({ admin: { id: admin.id, email: admin.email, role: admin.role } });
  } catch (err) {
    console.error("Admin me error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
