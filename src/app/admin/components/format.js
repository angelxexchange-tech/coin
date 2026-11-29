// Display helpers shared by the admin pages

export const fmtUsdt = (n) => `${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })} USDT`;

export const fmtInr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// What a withdrawal pays, at the rate locked in when it was requested: "₹2,200 at ₹110/USDT".
// Very old withdrawals didn't save these, and today's rate would be a guess, so they say so.
export const NO_RATE_TEXT = 'Rate not recorded';
export function payoutText(tx) {
  if (tx.inrAmount == null) return NO_RATE_TEXT;
  const rate = tx.rate ?? (tx.amount ? tx.inrAmount / tx.amount : null);
  return rate ? `${fmtInr(tx.inrAmount)} at ${fmtInr(rate)}/USDT` : fmtInr(tx.inrAmount);
}

export const fmtDateTime = (d) => (d
  ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  : '—');

export function timeAgo(d) {
  if (!d) return '';
  const seconds = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

// Pending items older than this are highlighted in the queues
export const STALE_MS = 60 * 60 * 1000;
export const isStale = (d) => d && Date.now() - new Date(d).getTime() > STALE_MS;

export const shortId = (id) => `#${String(id || '').slice(-8)}`;

export const shortHash = (h) => (h && h.length > 16 ? `${h.slice(0, 8)}…${h.slice(-6)}` : h || '—');

export const maskAccount = (acc) => (acc ? `•••• ${String(acc).slice(-4)}` : '—');

// Compact figures for stat tiles. Rupees use lakh/crore (₹1.98L, ₹12.3Cr); USDT and counts
// use K/M from 1,00,000. Below that the full figure: whole numbers from 1,000, cents under.
export function compact(n, { inr = false } = {}) {
  const v = Number(n || 0);
  // 2 decimals under 10, 1 under 100, whole numbers above
  const round = (x) => Number(x.toFixed(Math.abs(x) < 10 ? 2 : Math.abs(x) < 100 ? 1 : 0));
  // [unit, suffix, smallest value shown this way]; rounding first means 99,99,500 is "1Cr", not "100L"
  const steps = inr ? [[1e7, 'Cr', 1e7], [1e5, 'L', 1e5]] : [[1e6, 'M', 1e6], [1e3, 'K', 1e5]];
  for (const [unit, suffix, min] of steps) {
    const x = round(v / unit);
    if (Math.abs(x) * unit >= min) return `${x}${suffix}`;
  }
  return v.toLocaleString('en-IN', { maximumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2 });
}

// Short tick for chart axes: 0, 500, 1K, 2.5K, 1M
export function axisTick(n) {
  const v = Number(n || 0);
  const abs = Math.abs(v);
  if (abs >= 1e6) return `${Number((v / 1e6).toFixed(1))}M`;
  if (abs >= 1e3) return `${Number((v / 1e3).toFixed(1))}K`;
  return String(Number(v.toFixed(2)));
}

// Labels for analytics buckets: "2026-10-30" -> "30 Oct", "2026-10-30 14:00" -> "14:00"
export function bucketLabel(key) {
  if (!key) return '';
  if (key.length > 10) return key.slice(11);
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
