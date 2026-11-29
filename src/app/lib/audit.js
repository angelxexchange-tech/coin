import AuditLog from './models/AuditLog';

export function clientIp(req) {
  const forwarded = req?.headers?.get?.('x-forwarded-for');
  const ip = (forwarded ? forwarded.split(',')[0].trim() : req?.headers?.get?.('x-real-ip')) || null;
  // "::ffff:1.2.3.4" is how IPv6 sockets report a plain IPv4 address
  return ip ? ip.replace(/^::ffff:/, '') : null;
}

// Records an admin/moderator action. Never throws: a failed audit write must not undo
// or block the action itself, but it is logged loudly so it gets noticed.
export async function logAudit(req, actor, { action, targetType = null, targetId = null, summary = '', changes } = {}) {
  try {
    await AuditLog.create({
      actorId: actor?.id || null,
      actorEmail: actor?.email || '',
      actorRole: actor?.role || '',
      action,
      targetType,
      targetId: targetId != null ? String(targetId) : null,
      summary,
      changes,
      ip: clientIp(req),
    });
  } catch (err) {
    console.error('⚠️ Audit log write failed:', action, err.message);
  }
}

// { field: { from, to } } for the fields whose values differ. Long values (uploaded QR
// images are data URLs) are summarised so they don't bloat the log.
export function diffChanges(before = {}, after = {}, fields) {
  const show = (v) => {
    if (typeof v === 'string' && v.startsWith('data:')) return '[uploaded image]';
    if (typeof v === 'string' && v.length > 200) return `${v.slice(0, 200)}…`;
    return v ?? null;
  };
  const changes = {};
  for (const field of fields) {
    const from = before?.[field];
    const to = after?.[field];
    if (JSON.stringify(from ?? null) !== JSON.stringify(to ?? null)) {
      changes[field] = { from: show(from), to: show(to) };
    }
  }
  return changes;
}
