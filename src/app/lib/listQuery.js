import User from './models/User';

// Shared pattern for admin list endpoints:
//   ?page=&pageSize=&sort=-createdAt&q=&from=YYYY-MM-DD&to=YYYY-MM-DD&format=csv

export const EXPORT_LIMIT = 10000;

// Admins work in India, so dates from the filters are whole days in IST
const IST_OFFSET = '+05:30';

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseDateRange(searchParams) {
  const range = {};
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  if (/^\d{4}-\d{2}-\d{2}$/.test(from || '')) range.$gte = new Date(`${from}T00:00:00.000${IST_OFFSET}`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(to || '')) range.$lte = new Date(`${to}T23:59:59.999${IST_OFFSET}`);
  return Object.keys(range).length ? range : null;
}

export function parseListParams(searchParams, { sortable = ['createdAt'], defaultSort = '-createdAt', maxPageSize = 100 } = {}) {
  const page = Math.max(1, parseInt(searchParams.get('page')) || 1);
  const pageSize = Math.min(maxPageSize, Math.max(1, parseInt(searchParams.get('pageSize')) || 20));

  const requested = searchParams.get('sort') || defaultSort;
  const desc = requested.startsWith('-');
  const key = requested.replace(/^-/, '');
  const sortKey = sortable.includes(key) ? key : defaultSort.replace(/^-/, '');
  const sortDesc = sortable.includes(key) ? desc : defaultSort.startsWith('-');

  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
    // _id as a tiebreaker keeps pages stable when many rows share the same value
    sort: { [sortKey]: sortDesc ? -1 : 1, _id: sortDesc ? -1 : 1 },
    q: (searchParams.get('q') || '').trim().slice(0, 100),
    dateRange: parseDateRange(searchParams),
    csv: searchParams.get('format') === 'csv',
  };
}

// Matches users by mobile, name, email or referral code
export function userSearchFilter(q) {
  const or = [
    { fullName: { $regex: escapeRegex(q), $options: 'i' } },
    { email: { $regex: escapeRegex(q), $options: 'i' } },
    { referralCode: q.toUpperCase() },
  ];
  // Only phone-like text ("98765", "+91 98765 43210") searches mobiles; otherwise the digits
  // inside a Txid or ID would match unrelated users
  const digits = q.replace(/\D/g, '');
  if (/^[+\d\s()-]+$/.test(q) && digits.length >= 3) or.push({ mobile: { $regex: escapeRegex(digits.slice(-10)) } });
  return { $or: or };
}

export async function findMatchingUserIds(q) {
  const users = await User.find(userSearchFilter(q)).select('_id').limit(1000).lean();
  return users.map((u) => u._id);
}

// Spreadsheet apps execute cells that start with = + - @; prefix those so exported data stays data
function csvCell(value) {
  if (value == null) return '';
  let text = value instanceof Date ? value.toISOString() : String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// columns: [{ label, value: (row) => any }]
export function toCsv(columns, rows) {
  const header = columns.map((c) => csvCell(c.label)).join(',');
  const lines = rows.map((row) => columns.map((c) => csvCell(c.value(row))).join(','));
  return [header, ...lines].join('\r\n');
}

export function csvResponse(filename, csv) {
  // BOM so Excel opens UTF-8 (₹, names) correctly
  return new Response('﻿' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
