import { NextResponse } from 'next/server';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { cancelAgentWithdrawal } from '@/lib/agentWithdrawals';
import { ActionError } from '@/lib/requestActions';

// POST /api/admin/agents/me/withdrawals/:withdrawalId/cancel — Agent cancels their own PENDING request
export async function POST(req, { params }) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { withdrawalId } = await params;
    const withdrawal = await cancelAgentWithdrawal(admin, withdrawalId, req);
    return NextResponse.json({ success: true, withdrawal });
  } catch (err) {
    if (err instanceof ActionError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('Error cancelling agent withdrawal:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
