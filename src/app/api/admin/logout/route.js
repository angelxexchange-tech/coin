import { NextResponse } from "next/server";
import { verifyAdminCookie } from "@/lib/adminAuth";
import { logAudit } from "@/lib/audit";

export async function POST(req) {
  // Sign out even when the session can't be checked (database unreachable)
  const admin = await verifyAdminCookie(req).catch(() => null);
  if (admin) await logAudit(req, admin, { action: "ADMIN_LOGOUT", targetType: "admin", targetId: admin.id });

  const response = NextResponse.json({ message: "Logged out" });
  response.cookies.set("adminToken", "", { maxAge: 0, path: "/" });
  return response;
}
