// /app/api/admin/users/route.js
import { NextResponse } from "next/server";
import { notOwnUsers } from "@/lib/agents";
import mongoose from "mongoose";
import dbConnect from "@/lib/db";
import User from "@/lib/models/User";
import Transaction from "@/lib/models/Transaction";
import { verifyAdminCookie } from "@/lib/adminAuth";
import { logAudit } from "@/lib/audit";
import { adminCan } from "@/lib/adminConstants";
import Admin from "@/lib/models/Admin";
import { parseListParams, userSearchFilter, toCsv, csvResponse, EXPORT_LIMIT } from "@/lib/listQuery";

const OPEN = { type: { $in: ["DEPOSIT", "SELL"] }, status: { $in: ["PENDING", "PROCESSING"] } };
const joinWallet = [
  { $lookup: { from: "wallets", localField: "_id", foreignField: "userId", as: "wallet" } },
  { $unwind: { path: "$wallet", preserveNullAndEmptyArrays: true } },
];
const countOpen = [
  {
    $lookup: {
      from: "transactions",
      let: { id: "$_id" },
      pipeline: [{ $match: { $expr: { $eq: ["$userId", "$$id"] }, ...OPEN } }, { $count: "n" }],
      as: "open",
    },
  },
  { $addFields: { openRequests: { $ifNull: [{ $arrayElemAt: ["$open.n", 0] }, 0] } } },
];

// GET /api/admin/users
//   ?q= (mobile, name, email or referral code) ?status=active|suspended ?balance=positive|zero
//   ?pending=1 (has an open deposit or withdrawal) ?referrer=<user id> ?referred=yes|no
//   ?agent=<agent id>|none (admins only)
//   ?from=&to= (joined) ?sort=-createdAt|createdAt|fullName|-fullName|balance|-balance
//   ?page= ?pageSize= ?format=csv
export async function GET(req) {
  try {
    const admin = await verifyAdminCookie(req);
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (admin.role !== 'admin') return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    await dbConnect();
    const { searchParams } = new URL(req.url);
    const { page, pageSize, skip, sort, q, dateRange, csv } = parseListParams(searchParams, {
      sortable: ['createdAt', 'fullName', 'balance'],
    });
    const status = searchParams.get("status");
    const balance = searchParams.get("balance");
    const referrer = searchParams.get("referrer");
    const referred = searchParams.get("referred");

    const match = {
      ...notOwnUsers(admin),
      ...(q && userSearchFilter(q)),
      ...(dateRange && { createdAt: dateRange }),
      ...(status === "suspended" && { status: "SUSPENDED" }),
      ...(status === "active" && { status: { $ne: "SUSPENDED" } }),
    };
    if (referrer) {
      if (!mongoose.isValidObjectId(referrer)) return NextResponse.json({ error: "Referrer not found" }, { status: 404 });
      match.referredBy = new mongoose.Types.ObjectId(referrer);
    } else if (referred === "yes") {
      match.referredBy = { $ne: null };
    } else if (referred === "no") {
      match.referredBy = null; // also matches accounts without the field
    }
    const agentFilter = searchParams.get("agent");
    if (agentFilter) {
      if (agentFilter === "none") match.agentId = null;
      else if (mongoose.isValidObjectId(agentFilter)) match.agentId = new mongoose.Types.ObjectId(agentFilter);
    }
    if (searchParams.get("pending") === "1") {
      match._id = { $in: await Transaction.distinct("userId", OPEN) };
    }

    // Balance filters and sorting need the wallet before paging; otherwise it is joined after,
    // so the common case can page through the createdAt index
    const sortByBalance = "balance" in sort;
    const walletFirst = sortByBalance || ["positive", "zero"].includes(balance);
    const filterBalance = balance === "positive"
      ? [{ $match: { "wallet.usdtAvailable": { $gt: 0 } } }]
      : balance === "zero" ? [{ $match: { "wallet.usdtAvailable": { $not: { $gt: 0 } } } }] : [];
    const head = [{ $match: match }, ...(walletFirst ? joinWallet : []), ...filterBalance];
    const pipeline = (limit, offset) => [
      ...head,
      { $sort: sortByBalance ? { "wallet.usdtAvailable": sort.balance, _id: sort._id } : sort },
      ...(offset ? [{ $skip: offset }] : []),
      { $limit: limit },
      ...(walletFirst ? [] : joinWallet),
      ...countOpen,
      { $project: { open: 0, otp: 0, otpExpiry: 0, otpSentAt: 0, otpAttempts: 0 } },
    ];
    const countTotal = async () => (walletFirst
      ? (await User.aggregate([...head, { $count: "n" }]))[0]?.n || 0
      : User.countDocuments(match));

    // The agent's email on each row, for admins
    const withAgents = async (rows) => {
      const ids = [...new Set(rows.map((u) => u.agentId).filter(Boolean).map(String))];
      const agents = ids.length ? await Admin.find({ _id: { $in: ids } }).select('email').lean() : [];
      return rows.map((u) => ({ ...u, agentEmail: agents.find((a) => String(a._id) === String(u.agentId))?.email || null }));
    };

    if (csv) {
      const rows = await withAgents(await User.aggregate(pipeline(EXPORT_LIMIT, 0)).allowDiskUse(true));
      await logAudit(req, admin, { action: 'EXPORT_CSV', targetType: 'user', summary: `Exported ${rows.length} users` });
      return csvResponse(`users-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([
        { label: 'User ID', value: (u) => String(u._id) },
        { label: 'Name', value: (u) => u.fullName || '' },
        { label: 'Mobile', value: (u) => (u.mobile ? `+91 ${u.mobile}` : '') },
        { label: 'Email', value: (u) => u.email || '' },
        { label: 'Status', value: (u) => (u.status === 'SUSPENDED' ? 'Suspended' : 'Active') },
        { label: 'Suspension reason', value: (u) => u.suspension?.reason || '' },
        { label: 'Referral code', value: (u) => u.referralCode || '' },
        { label: 'Agent', value: (u) => u.agentEmail || '' },
        { label: 'Available (USDT)', value: (u) => u.wallet?.usdtAvailable ?? 0 },
        { label: 'Deposited (USDT)', value: (u) => u.wallet?.usdtDeposited ?? 0 },
        { label: 'Withdrawn (USDT)', value: (u) => u.wallet?.usdtWithdrawn ?? 0 },
        { label: 'Open requests', value: (u) => u.openRequests },
        { label: 'Joined', value: (u) => u.createdAt },
      ], rows));
    }

    const [users, total] = await Promise.all([
      User.aggregate(pipeline(pageSize, skip)).allowDiskUse(true),
      countTotal(),
    ]);

    return NextResponse.json({ success: true, rows: await withAgents(users), total, page, pageSize });
  } catch (err) {
    console.error("Error fetching users:", err);
    return NextResponse.json(
      { error: "An unexpected server error occurred" },
      { status: 500 }
    );
  }
}
