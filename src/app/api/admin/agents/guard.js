import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import Admin from '@/lib/models/Admin';
import { verifyAdminCookie } from '@/lib/adminAuth';

// For /api/admin/agents/:id. Admins can open any agent; an agent only their own, as "me".
// Returns { admin, agent, agentId, isAdmin } or { error } (a response to return as is).
export async function guardAgentRoute(req, params) {
  const admin = await verifyAdminCookie(req);
  if (!admin) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };

  const { id: raw } = await params;
  const id = raw === 'me' ? admin.id : raw;
  const isAdmin = admin.role === 'admin';
  if (!isAdmin && id !== admin.id) return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  if (!mongoose.isValidObjectId(id)) return { error: NextResponse.json({ error: 'Agent not found' }, { status: 404 }) };

  await dbConnect();
  const agent = await Admin.findOne({ _id: id, role: { $in: ['agent', 'moderator'] }, 'agent.code': { $type: 'string' } }).select('email disabled agent createdAt').lean();
  if (!agent) return { error: NextResponse.json({ error: 'Agent not found' }, { status: 404 }) };
  return { admin, agent, agentId: agent._id, isAdmin };
}

export function pageOf(req, pageSize = 25) {
  const page = Math.max(1, parseInt(new URL(req.url).searchParams.get('page')) || 1);
  return { page, pageSize, skip: (page - 1) * pageSize };
}
