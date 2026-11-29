import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import AuditLog from '@/lib/models/AuditLog';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { logAudit } from '@/lib/audit';
import { parseListParams, escapeRegex, toCsv, csvResponse, EXPORT_LIMIT } from '@/lib/listQuery';
import { AUDIT_ACTIONS } from '@/lib/adminConstants';

// GET /api/admin/audit-logs ?role=admin|moderator ?action=ACTION ?q= ?from=&to= ?page= ?format=csv
// Admin only.
export async function GET(request) {
  const admin = await verifyAdminCookie(request);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip, sort, q, dateRange, csv } = parseListParams(searchParams, { maxPageSize: 100 });

    const filter = {};
    const role = searchParams.get('role');
    if (['admin', 'agent', 'moderator'].includes(role)) filter.actorRole = role;
    const action = searchParams.get('action');
    if (AUDIT_ACTIONS[action]) filter.action = action;
    if (dateRange) filter.createdAt = dateRange;
    if (q) {
      filter.$or = [
        { actorEmail: { $regex: escapeRegex(q), $options: 'i' } },
        { summary: { $regex: escapeRegex(q), $options: 'i' } },
        { targetId: q },
        { ip: q },
      ];
    }

    if (csv) {
      const rows = await AuditLog.find(filter).sort(sort).limit(EXPORT_LIMIT).lean();
      await logAudit(request, admin, { action: 'EXPORT_CSV', targetType: 'audit', summary: `Exported ${rows.length} audit log entries` });
      return csvResponse(`audit-log-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([
        { label: 'Time', value: (r) => r.createdAt },
        { label: 'Actor', value: (r) => r.actorEmail },
        { label: 'Role', value: (r) => r.actorRole },
        { label: 'Action', value: (r) => AUDIT_ACTIONS[r.action]?.label || r.action },
        { label: 'Target', value: (r) => (r.targetType ? `${r.targetType} ${r.targetId || ''}`.trim() : '') },
        { label: 'Details', value: (r) => r.summary },
        { label: 'Changes', value: (r) => (r.changes ? JSON.stringify(r.changes) : '') },
        { label: 'IP', value: (r) => r.ip || '' },
      ], rows));
    }

    const [rows, total] = await Promise.all([
      AuditLog.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
      AuditLog.countDocuments(filter),
    ]);
    return NextResponse.json({ rows, total, page, pageSize });
  } catch (err) {
    console.error('Audit log list error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
