import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import Admin from "@/lib/models/Admin";
import { verifyAdminCookie, signAdminToken, setAdminCookie } from "@/lib/adminAuth";
import { logAudit } from "@/lib/audit";
import { verifyStepUp } from "@/lib/adminSecurity";
import bcrypt from "bcryptjs";

export async function GET(req) {
  try {
    const admin = await verifyAdminCookie(req);
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await dbConnect();
    const record = await Admin.findOne({ email: admin.email });
    if (!record) return NextResponse.json({ error: "Admin not found" }, { status: 404 });

    return NextResponse.json({ 
      success: true, 
      admin: { email: record.email, id: record._id, role: record.role || 'admin' } 
    });
  } catch (err) {
    console.error("Error fetching admin profile:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const admin = await verifyAdminCookie(req);
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const { currentPassword, newPassword, newEmail, code } = body || {};

    if (!currentPassword) {
      return NextResponse.json({ error: "Current password is required" }, { status: 400 });
    }

    await dbConnect();
    const check = await verifyStepUp(admin.id, { password: currentPassword, code }, req);
    if (!check.ok) return NextResponse.json({ error: check.error, twoFactorRequired: check.twoFactorRequired }, { status: check.status });
    const record = check.record;

    const updateData = {};

    // Agents can only change password, not email
    if (record.role !== 'admin') {
      if (newEmail && newEmail !== record.email) {
        return NextResponse.json({ error: "Agents cannot change their email" }, { status: 403 });
      }
      if (!newPassword) {
        return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
      }
      if (newPassword.length < 8) {
        return NextResponse.json({ error: "New password must be at least 8 characters" }, { status: 400 });
      }
      updateData.password = await bcrypt.hash(newPassword, 10);
      updateData.tokenVersion = (record.tokenVersion || 0) + 1;
    } else {
      // Admin can change both email and password
      if (newPassword) {
        if (newPassword.length < 8) return NextResponse.json({ error: "New password must be at least 8 characters" }, { status: 400 });
        updateData.password = await bcrypt.hash(newPassword, 10);
        updateData.tokenVersion = (record.tokenVersion || 0) + 1;
      }
      if (newEmail) {
        const email = String(newEmail).trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return NextResponse.json({ error: "Please enter a valid email" }, { status: 400 });
        }
        if (email !== record.email.toLowerCase()) updateData.email = email;
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    const updated = await Admin.findByIdAndUpdate(record._id, updateData, { returnDocument: "after" });

    const changedEmail = updated.email !== record.email;

    if (updateData.password) {
      await logAudit(req, admin, { action: 'PASSWORD_CHANGED', targetType: 'admin', targetId: admin.id, summary: 'Changed own password; other sessions signed out' });
    }
    if (changedEmail) {
      await logAudit(req, admin, {
        action: 'EMAIL_CHANGED', targetType: 'admin', targetId: admin.id,
        summary: `Changed login email to ${updated.email}`,
        changes: { email: { from: record.email, to: updated.email } },
      });
    }

    const response = NextResponse.json({ success: true, admin: { email: updated.email }, emailChanged: changedEmail });
    // A password change invalidates every other session; keep this one signed in
    if (updateData.tokenVersion !== undefined) setAdminCookie(response, signAdminToken(updated));
    return response;
  } catch (err) {
    console.error("Error updating admin profile:", err);
    // MongoDB duplicate key error code is 11000
    if (err?.code === 11000) {
      return NextResponse.json({ error: "Email already in use" }, { status: 400 });
    }
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
