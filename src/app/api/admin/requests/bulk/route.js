import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import Transaction from '@/lib/models/Transaction';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { performAction, ActionError, BULK_ACTIONS } from '@/lib/requestActions';

const MAX_ITEMS = 100;

// POST /api/admin/requests/bulk  { ids: [], action, reason?, note? }
// Runs the action on each request in turn and reports the outcome per request, so one
// already-processed item doesn't stop the rest.
export async function POST(request) {
  const admin = await verifyAdminCookie(request);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { ids, action, reason, note } = await request.json();
    const unique = [...new Set(Array.isArray(ids) ? ids.map(String) : [])].filter((id) => mongoose.isValidObjectId(id));
    if (!unique.length) return NextResponse.json({ error: 'Select at least one request' }, { status: 400 });
    if (unique.length > MAX_ITEMS) return NextResponse.json({ error: `Select at most ${MAX_ITEMS} requests at a time` }, { status: 400 });
    if (action === 'reject' && !String(reason || '').trim()) {
      return NextResponse.json({ error: 'Choose or enter a reason for rejecting' }, { status: 400 });
    }

    await dbConnect();
    // All selected requests must be of one type that supports this action in bulk
    const types = await Transaction.distinct('type', { _id: { $in: unique } });
    if (types.length !== 1 || !BULK_ACTIONS[types[0]]?.includes(action)) {
      return NextResponse.json({ error: `"${action}" can't be applied to this selection in bulk` }, { status: 400 });
    }

    const results = [];
    for (const id of unique) {
      try {
        await performAction(admin, id, action, { reason, note }, request);
        results.push({ id, ok: true });
      } catch (err) {
        if (!(err instanceof ActionError)) console.error('Bulk action error:', id, err);
        results.push({ id, ok: false, error: err instanceof ActionError ? err.message : 'Server error' });
      }
    }
    const succeeded = results.filter((r) => r.ok).length;
    return NextResponse.json({ succeeded, failed: results.length - succeeded, results });
  } catch (err) {
    console.error('Bulk action error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
