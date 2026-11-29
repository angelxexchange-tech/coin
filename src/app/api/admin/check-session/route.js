import { NextResponse } from "next/server";
import { verifyAdminCookie } from "@/lib/adminAuth";

export async function GET(req) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return NextResponse.json({ valid: false }, { status: 401 });

  return NextResponse.json({ valid: true, email: admin.email, role: admin.role, permissions: admin.permissions, amountLimit: admin.amountLimit, agent: admin.agent });
}
