import bcrypt from "bcryptjs";
import dbConnect from "@/lib/db";
import Admin from "@/lib/models/Admin";
import { signAdminToken, setAdminCookie } from "@/lib/adminAuth";
import { logAudit } from "@/lib/audit";
import { actorOf, clearFailedAttempts, isLocked, registerFailedAttempt, verifySecondFactor } from "@/lib/adminSecurity";
import { NextResponse } from "next/server";

// Ensure JWT secret exists
if (!process.env.ADMIN_JWT_SECRET) console.warn("⚠️ ADMIN_JWT_SECRET is not set! Admin login will fail.");

// Same message whether the email or the password is wrong, so emails can't be probed
const invalidCredentials = () =>
  NextResponse.json({ error: "Invalid email or password" }, { status: 400 });

// POST { email, password, code? }. With two-factor on, a correct password without a code
// answers { twoFactorRequired: true } and no session; the page then sends all three.
export async function POST(req) {
  try {
    const { email, password, code } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    await dbConnect();

    // Case-insensitive: moderators are stored lowercased, older admins may not be
    const admin = await Admin.findOne({ email: String(email).trim() })
      .collation({ locale: "en", strength: 2 });

    if (!admin) return invalidCredentials();

    const actor = actorOf(admin);

    if (isLocked(admin)) {
      return NextResponse.json(
        { error: "Too many failed attempts. Try again in 15 minutes." },
        { status: 429 }
      );
    }

    // Verify password
    const valid = await bcrypt.compare(String(password), admin.password);
    if (!valid) {
      await registerFailedAttempt(admin, req, "Wrong password");
      return invalidCredentials();
    }

    // Only after the password, so this doesn't reveal which accounts exist
    if (admin.disabled) {
      return NextResponse.json({ error: "This account has been disabled. Contact an administrator." }, { status: 403 });
    }

    if (admin.totp?.enabled) {
      if (!String(code || "").trim()) return NextResponse.json({ twoFactorRequired: true });
      if (!(await verifySecondFactor(admin, code, req))) {
        await registerFailedAttempt(admin, req, "Wrong two-factor code");
        return NextResponse.json({ error: "That code is not valid", twoFactorRequired: true }, { status: 400 });
      }
    }

    await clearFailedAttempts(admin);
    await logAudit(req, actor, { action: "ADMIN_LOGIN", targetType: "admin", targetId: actor.id });

    const response = NextResponse.json(
      { message: "Login successful" },
      { status: 200 }
    );
    setAdminCookie(response, signAdminToken(admin));

    return response;
  } catch (err) {
    console.error("🔥 Admin login error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// Optional GET for debugging or testing
export function GET() {
  return NextResponse.json(
    { message: "Use POST to login. This endpoint is for admins only." },
    { status: 200 }
  );
}
