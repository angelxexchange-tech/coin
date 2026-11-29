import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import BankCard from '@/lib/models/BankCard';
import { logAudit } from '@/lib/audit';
import { guardUserRoute } from '../../guard';

// DELETE /api/admin/users/:id/bank-cards/:cardId { reason } — remove a bad bank account. Open
// withdrawals keep the details they were requested with. If it was the default, the newest
// remaining account takes over.
export async function DELETE(req, { params }) {
  const guard = await guardUserRoute(req, params);
  if (guard.error) return guard.error;
  const { admin, id, userId } = guard;

  const { cardId } = await params;
  if (!mongoose.isValidObjectId(cardId)) return NextResponse.json({ error: 'Bank account not found' }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const reason = String(body.reason ?? '').trim().slice(0, 300);
  if (!reason) return NextResponse.json({ error: 'Give a reason for removing this bank account' }, { status: 400 });

  try {
    const card = await BankCard.findOneAndDelete({ _id: cardId, userId }).lean();
    if (!card) return NextResponse.json({ error: 'Bank account not found' }, { status: 404 });
    if (card.isSelected) {
      await BankCard.findOneAndUpdate({ userId }, { $set: { isSelected: true } }, { sort: { createdAt: -1 } });
    }
    await logAudit(req, admin, {
      action: 'USER_BANK_REMOVED', targetType: 'user', targetId: id,
      summary: `Removed ${card.bankName} account ending ${String(card.accountNo).slice(-4)} (${card.payeeName}): ${reason}`,
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Error removing bank account:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
