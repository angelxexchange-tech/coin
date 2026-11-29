import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { adminCan } from '@/lib/adminConstants';
import { isOwnUser } from '@/lib/agents';

// Shared by the routes under /api/admin/users/:id. Changes are for admins only; pass
// { read: true } on read-only routes to also allow moderators with the viewUsers permission.
// Returns { admin, id, userId } or { error } (a response to return as is).
export async function guardUserRoute(req, params, { read = false } = {}) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (admin.role !== 'admin') return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return { error: NextResponse.json({ error: 'User not found' }, { status: 404 }) };

  await dbConnect();
  const userId = new mongoose.Types.ObjectId(id);
  if (await isOwnUser(admin, userId)) {
    return { error: NextResponse.json({ error: 'This is one of your own users. Find them on My agent page.' }, { status: 403 }) };
  }
  return { admin, id, userId };
}

// ?page= for the paged lists on the user page
export function pageParams(req, pageSize = 25) {
  const page = Math.max(1, parseInt(new URL(req.url).searchParams.get('page')) || 1);
  return { page, pageSize, skip: (page - 1) * pageSize };
}
