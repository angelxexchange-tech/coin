import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import Referral from '@/lib/models/Referral';
import { actorRef } from '@/lib/models/Actor';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import { reverseReferral } from '@/lib/referralCommission';

// POST /api/admin/referrals/:id { reason } — take back one referral commission. The earner may
// have spent it, so this takes what's in their balance and reports how much that was.
export async function POST(req, { params }) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Commission not found' }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const reason = String(body.reason ?? '').trim().slice(0, 300);
  if (!reason) return NextResponse.json({ error: 'Give a reason for reversing this commission' }, { status: 400 });

  try {
    await dbConnect();
    const referral = await Referral.findById(id).lean();
    if (!referral) return NextResponse.json({ error: 'Commission not found' }, { status: 404 });
    const result = await reverseReferral(referral, reason, actorRef(admin));
    if (!result) return NextResponse.json({ error: 'This commission was already reversed' }, { status: 409 });
    await logAudit(req, admin, {
      action: 'REFERRAL_REVERSED', targetType: 'user', targetId: referral.userId,
      summary: `Reversed ${referral.amount} USDT referral commission, took back ${result.recovered} USDT: ${reason}`,
    });
    return NextResponse.json({ success: true, amount: referral.amount, recovered: result.recovered });
  } catch (err) {
    console.error('Error reversing referral commission:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
