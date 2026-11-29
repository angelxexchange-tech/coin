import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Transaction from '@/lib/models/Transaction';
import User from '@/lib/models/User';
import Wallet from '@/lib/models/Wallet';
import Referral from '@/lib/models/Referral';
import AgentCommission from '@/lib/models/AgentCommission';
import AgentPayout from '@/lib/models/AgentPayout';
import { verifyAdminCookie } from '@/lib/adminAuth';
import { QUEUE_EXPR } from '@/lib/transactionChannel';

// Dashboard analytics: headline numbers for a period vs the period before it, daily
// (or hourly) series, request outcomes, top users, and things that need attention.
//
// GET /api/admin/analytics ?range=today|7d|30d|90d|custom ?from=YYYY-MM-DD&to=YYYY-MM-DD
//
// Days are India days (IST, no DST). Money counts when it was approved/paid (processedAt,
// or updatedAt for requests completed before processedAt existed), not when requested.
// The series is hourly up to 2 days, daily up to 31 days, then weekly (7-day buckets
// counted from the start date, so only the last one can be short).

const IST_OFFSET_MS = 330 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const PRESET_DAYS = { today: 1, '7d': 7, '30d': 30, '90d': 90 };
const STEP = { hour: HOUR, day: DAY, week: 7 * DAY };
const STALE_MS = HOUR;

const istDay = (date) => new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
const istMidnight = (ymd) => new Date(`${ymd}T00:00:00.000+05:30`);

// YYYY-MM-DD -> IST midnight, or null for anything else (including dates like 2026-02-30)
function parseDay(ymd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd || '')) return null;
  const d = istMidnight(ymd);
  return !Number.isNaN(d.getTime()) && istDay(d) === ymd ? d : null;
}

function resolveRange(searchParams, now) {
  const range = searchParams.get('range') || '7d';
  let from;
  let to = now;
  let days;
  if (range === 'custom') {
    from = parseDay(searchParams.get('from'));
    const lastDay = parseDay(searchParams.get('to'));
    if (!from || !lastDay) return { error: 'Choose a start and an end date' };
    const end = lastDay.getTime() + DAY;
    if (from > now) return { error: 'The start date is in the future' };
    if (end <= from.getTime()) return { error: 'The end date is before the start date' };
    days = Math.round((end - from.getTime()) / DAY);
    if (days > 366) return { error: 'Choose a range of a year or less' };
    to = new Date(Math.min(now.getTime(), end - 1));
  } else {
    days = PRESET_DAYS[range];
    if (!days) return { error: 'Unknown range' };
    from = new Date(istMidnight(istDay(now)).getTime() - (days - 1) * DAY);
  }
  // Compare with the same stretch shifted back by the range's length in days, so "today so
  // far" is compared with "yesterday up to this time" and weekdays line up
  const shift = days * DAY;
  return {
    range, from, to,
    prevFrom: new Date(from.getTime() - shift),
    prevTo: new Date(to.getTime() - shift),
    bucket: to - from <= 2 * DAY ? 'hour' : to - from <= 31 * DAY ? 'day' : 'week',
  };
}

// The buckets between from and to: { start, key } with keys like "2026-10-30" or "2026-10-30 14:00"
function buckets(from, to, bucket) {
  const list = [];
  for (let start = from.getTime(); start <= to.getTime(); start += STEP[bucket]) {
    const iso = new Date(start + IST_OFFSET_MS).toISOString();
    list.push({ start, key: bucket === 'hour' ? `${iso.slice(0, 10)} ${iso.slice(11, 13)}:00` : iso.slice(0, 10) });
  }
  return list;
}

export async function GET(request) {
  const admin = await verifyAdminCookie(request);
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (admin.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const now = new Date();
  const { searchParams } = new URL(request.url);
  const r = resolveRange(searchParams, now);
  if (r.error) return NextResponse.json({ error: r.error }, { status: 400 });
  const { from, to, prevFrom, prevTo, bucket } = r;
  // Bucket number of a date, counted from the range start (an IST midnight, so hours and
  // days line up with IST)
  const bucketOf = (field) => ({ $floor: { $divide: [{ $subtract: [field, from] }, STEP[bucket]] } });

  try {
    await dbConnect();
    const doneAt = { $ifNull: ['$processedAt', '$updatedAt'] };
    const queueTypes = { $in: ['DEPOSIT', 'SELL'] };
    const between = (field, a, b) => ({ [field]: { $gte: a, $lte: b } });
    const inPeriods = (field) => ({ $or: [between(field, prevFrom, prevTo), between(field, from, to)] });
    const completedIn = (statuses, { withPrev = false } = {}) => [
      // updatedAt is never earlier than doneAt, so this indexed prefilter can't drop a match
      { $match: { type: queueTypes, status: { $in: statuses }, updatedAt: { $gte: withPrev ? prevFrom : from } } },
      { $addFields: { doneAt, queue: QUEUE_EXPR } },
      { $match: withPrev ? inPeriods('doneAt') : between('doneAt', from, to) },
    ];
    const period = (field) => ({ $cond: [{ $gte: [field, from] }, 'cur', 'prev'] });
    const olderThan = new Date(now.getTime() - STALE_MS);

    const [txTotals, txSeries, userTotals, userSeries, referralTotals, open, wallets, topUsers, oldestPending, staleDeposits, staleWithdrawals, staleProcessing] = await Promise.all([
      Transaction.aggregate([
        ...completedIn(['SUCCESS', 'FAILED'], { withPrev: true }),
        { $group: { _id: { period: period('$doneAt'), type: '$queue', status: '$status' }, count: { $sum: 1 }, amount: { $sum: '$amount' }, inr: { $sum: { $ifNull: ['$inrAmount', 0] } } } },
      ]),
      Transaction.aggregate([
        ...completedIn(['SUCCESS']),
        { $group: { _id: { i: bucketOf('$doneAt'), type: '$queue' }, amount: { $sum: '$amount' } } },
      ]),
      User.aggregate([
        { $match: inPeriods('createdAt') },
        { $group: { _id: period('$createdAt'), count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $match: between('createdAt', from, to) },
        { $group: { _id: bucketOf('$createdAt'), count: { $sum: 1 } } },
      ]),
      Referral.aggregate([
        { $match: { status: { $ne: 'REVERSED' }, ...inPeriods('createdAt') } },
        { $group: { _id: period('$createdAt'), amount: { $sum: '$amount' } } },
      ]),
      Transaction.aggregate([
        { $match: { type: queueTypes, status: { $in: ['PENDING', 'PROCESSING'] } } },
        { $addFields: { queue: QUEUE_EXPR } },
        { $group: { _id: { type: '$queue', status: '$status' }, count: { $sum: 1 }, amount: { $sum: '$amount' }, inr: { $sum: { $ifNull: ['$inrAmount', 0] } } } },
      ]),
      Wallet.aggregate([
        { $group: { _id: null, total: { $sum: '$usdtAvailable' }, holders: { $sum: { $cond: [{ $gt: ['$usdtAvailable', 0] }, 1, 0] } } } },
      ]),
      Transaction.aggregate([
        ...completedIn(['SUCCESS']),
        {
          $group: {
            _id: '$userId',
            deposits: { $sum: { $cond: [{ $eq: ['$type', 'DEPOSIT'] }, '$amount', 0] } },
            withdrawals: { $sum: { $cond: [{ $eq: ['$queue', 'WITHDRAW'] }, '$amount', 0] } },
            sells: { $sum: { $cond: [{ $eq: ['$queue', 'SELL'] }, '$amount', 0] } },
          },
        },
        { $addFields: { volume: { $add: ['$deposits', '$withdrawals', '$sells'] } } },
        { $sort: { volume: -1, _id: 1 } },
        { $limit: 5 },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
        { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
        { $project: { deposits: 1, withdrawals: 1, sells: 1, volume: 1, 'user.fullName': 1, 'user.mobile': 1 } },
      ]),
      Transaction.findOne({ type: queueTypes, status: 'PENDING' }).sort({ createdAt: 1 }).select('type amount createdAt').lean(),
      Transaction.countDocuments({ type: 'DEPOSIT', status: 'PENDING', createdAt: { $lt: olderThan } }),
      Transaction.aggregate([
        { $match: { type: 'SELL', status: 'PENDING', createdAt: { $lt: olderThan } } },
        { $addFields: { queue: QUEUE_EXPR } },
        { $group: { _id: '$queue', count: { $sum: 1 } } },
      ]),
      Transaction.aggregate([
        { $match: { type: 'SELL', status: 'PROCESSING', claimedAt: { $lt: olderThan } } },
        { $addFields: { queue: QUEUE_EXPR } },
        { $group: { _id: '$queue', count: { $sum: 1 } } },
      ]),
    ]);

    const tx = (p, type, status, field = 'amount') => txTotals.find((t) => t._id.period === p && t._id.type === type && t._id.status === status)?.[field] || 0;
    const both = (fn) => ({ cur: fn('cur'), prev: fn('prev') });
    const totalFor = (rows, p, field) => rows.find((x) => x._id === p)?.[field] || 0;
    const openOf = (type, status, field = 'count') => open.find((o) => o._id.type === type && o._id.status === status)?.[field] || 0;

    const deposits = both((p) => tx(p, 'DEPOSIT', 'SUCCESS'));
    // Sells (paid in INR) and withdrawals (sent in USDT) both take USDT off the platform
    const sells = both((p) => tx(p, 'SELL', 'SUCCESS'));
    const cryptoWithdrawals = both((p) => tx(p, 'WITHDRAW', 'SUCCESS'));
    const withdrawals = { cur: sells.cur + cryptoWithdrawals.cur, prev: sells.prev + cryptoWithdrawals.prev };
    const rejections = both((p) => tx(p, 'DEPOSIT', 'FAILED', 'count') + tx(p, 'SELL', 'FAILED', 'count') + tx(p, 'WITHDRAW', 'FAILED', 'count'));

    const [agentTotals, agentReady, agentPaid] = await Promise.all([
      AgentCommission.aggregate([
        { $match: { status: 'EARNED', ...inPeriods('createdAt') } },
        { $group: { _id: period('$createdAt'), amount: { $sum: '$amount' } } },
      ]),
      AgentCommission.aggregate([
        { $match: { status: 'EARNED', payableAt: { $lte: now } } },
        { $group: { _id: null, amount: { $sum: '$amount' } } },
      ]),
      AgentPayout.aggregate([{ $match: { status: { $ne: 'VOIDED' } } }, { $group: { _id: null, amount: { $sum: '$amount' } } }]),
    ]);

    const kpis = {
      depositVolume: deposits,
      withdrawalVolume: withdrawals,
      sellVolume: sells,
      cryptoWithdrawalVolume: cryptoWithdrawals,
      inrPaid: both((p) => tx(p, 'SELL', 'SUCCESS', 'inr')),
      netFlow: { cur: deposits.cur - withdrawals.cur, prev: deposits.prev - withdrawals.prev },
      newUsers: both((p) => totalFor(userTotals, p, 'count')),
      commissions: both((p) => totalFor(referralTotals, p, 'amount')),
      agentCommissions: both((p) => totalFor(agentTotals, p, 'amount')),
      rejections,
    };

    const snapshot = {
      pendingInr: openOf('SELL', 'PENDING', 'inr') + openOf('SELL', 'PROCESSING', 'inr'),
      openSells: openOf('SELL', 'PENDING') + openOf('SELL', 'PROCESSING'),
      openWithdrawals: openOf('WITHDRAW', 'PENDING') + openOf('WITHDRAW', 'PROCESSING'),
      pendingDeposits: openOf('DEPOSIT', 'PENDING'),
      pendingDepositUsdt: openOf('DEPOSIT', 'PENDING', 'amount'),
      userBalances: wallets[0]?.total || 0,
      agentOwed: (agentReady[0]?.amount || 0) - (agentPaid[0]?.amount || 0),
      balanceHolders: wallets[0]?.holders || 0,
    };

    const outcomes = {
      DEPOSIT: { completed: tx('cur', 'DEPOSIT', 'SUCCESS', 'count'), rejected: tx('cur', 'DEPOSIT', 'FAILED', 'count'), open: snapshot.pendingDeposits },
      SELL: { completed: tx('cur', 'SELL', 'SUCCESS', 'count'), rejected: tx('cur', 'SELL', 'FAILED', 'count'), open: snapshot.openSells },
      WITHDRAW: { completed: tx('cur', 'WITHDRAW', 'SUCCESS', 'count'), rejected: tx('cur', 'WITHDRAW', 'FAILED', 'count'), open: snapshot.openWithdrawals },
    };

    const series = buckets(from, to, bucket).map(({ start, key }, i) => ({
      key,
      // Last day of a weekly bucket, for labels like "2 Aug – 8 Aug"
      ...(bucket === 'week' && { end: istDay(new Date(Math.min(start + STEP.week - 1, to.getTime()))) }),
      deposits: txSeries.find((x) => x._id.i === i && x._id.type === 'DEPOSIT')?.amount || 0,
      withdrawals: (txSeries.find((x) => x._id.i === i && x._id.type === 'SELL')?.amount || 0)
        + (txSeries.find((x) => x._id.i === i && x._id.type === 'WITHDRAW')?.amount || 0),
      signups: userSeries.find((x) => x._id === i)?.count || 0,
    }));

    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    const attention = [];
    const staleOf = (rows, queue) => rows.find((x) => x._id === queue)?.count || 0;
    for (const [queue, word, path] of [['SELL', 'sell', '/admin/sells'], ['WITHDRAW', 'withdrawal', '/admin/withdrawals']]) {
      const claimed = staleOf(staleProcessing, queue);
      const waiting = staleOf(staleWithdrawals, queue);
      if (claimed) attention.push({ level: 'critical', text: `${plural(claimed, word)} claimed over an hour ago but not finished`, href: `${path}?status=PROCESSING` });
      if (waiting) attention.push({ level: 'warning', text: `${plural(waiting, word)} waiting over an hour`, href: path });
    }
    if (staleDeposits) attention.push({ level: 'warning', text: `${plural(staleDeposits, 'deposit')} waiting over an hour`, href: '/admin/deposits' });
    // A spike: at least 3 rejections and at least double the previous period
    if (rejections.cur >= 3 && rejections.cur >= 2 * Math.max(rejections.prev, 1)) {
      attention.push({ level: 'warning', text: `Rejections are up: ${rejections.cur} vs ${rejections.prev} in the previous period`, href: '/admin/transactions?status=FAILED' });
    }

    return NextResponse.json({
      range: { range: r.range, from, to, prevFrom, prevTo, bucket },
      kpis,
      snapshot,
      outcomes,
      series,
      topUsers,
      attention,
      oldestPending,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('Analytics error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
