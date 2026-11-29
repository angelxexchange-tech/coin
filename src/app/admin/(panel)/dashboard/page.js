"use client";
import { useEffect, useRef, useState } from "react";
import Icon from '../../components/Icon';
import Link from "next/link";
import styles from "../../admin.module.css";
import { useAdmin } from "../../components/AdminContext";
import { useListQuery } from "../../components/useListQuery";
import { DateRange } from "../../components/ListControls";
import { ChartCard, FlowChart, SignupsChart, LegendItem, SERIES, SINGLE, seriesTotal, bucketTitle } from "../../components/Charts";
import { StatusBadge } from "../../components/RequestDrawer";
import StatCard from "../../components/StatCard";
import { EmptyState, Skeleton, SkeletonLines } from "../../components/States";
import { userContact } from "../../components/userLabel";
import { compact, fmtUsdt, fmtInr, fmtDateTime, timeAgo } from "../../components/format";

const DEFAULTS = { range: "7d", from: "", to: "" };
const PRESETS = [["today", "Today"], ["7d", "7 days"], ["30d", "30 days"], ["90d", "90 days"], ["custom", "Custom"]];
const PERIOD = {
  today: ["today so far", "yesterday up to this time"],
  "7d": ["the last 7 days", "the previous 7 days"],
  "30d": ["the last 30 days", "the previous 30 days"],
  "90d": ["the last 90 days", "the previous 90 days"],
  custom: ["the selected dates", "the same length of time before"],
};

const QUICK_ACTIONS = [
  { label: "Approve Deposits", icon: "check-circle", href: "/admin/deposits", color: "#34d399" },
  { label: "Review Withdrawals", icon: "exchange-alt", href: "/admin/withdrawals", color: "#31A9F6" },
  { label: "Manage Users", icon: "users", href: "/admin/users", color: "#31A9F6" },
  { label: "Audit Log", icon: "clipboard-list", href: "/admin/audit-logs", color: "#c084fc" },
];

const requestHref = (txn) => {
  if (txn.type === "DEPOSIT") return `/admin/deposits?status=all&open=${txn._id}`;
  if (txn.type === "SELL") return `/admin/withdrawals?status=all&open=${txn._id}`;
  return "/admin/transactions";
};

const localYmd = (d) => d.toLocaleDateString("en-CA"); // YYYY-MM-DD in the admin's timezone
const BUCKET_COLUMN = { hour: "Hour (IST)", day: "Day", week: "Week" };

// Change vs the previous period. Direction is shown by arrow + sign, not colour alone.
//   absolute: show the difference instead of a percentage (for figures that can go negative)
function describeDelta({ cur, prev }, goodWhenUp, absolute) {
  if (cur === prev) return { text: "No change", tone: "flat", icon: "minus" };
  const up = cur > prev;
  const tone = goodWhenUp === null ? "flat" : up === goodWhenUp ? "good" : "bad";
  const icon = up ? "arrow-up" : "arrow-down";
  const sign = up ? "+" : "−";
  if (absolute) return { text: `${sign}${compact(Math.abs(cur - prev))}`, tone, icon };
  if (!prev) return { text: "Up from 0", tone, icon };
  // Past +900% a multiple reads better: "12×"
  if (cur / prev >= 10) return { text: `${Math.round(cur / prev).toLocaleString("en-IN")}×`, tone, icon };
  const pct = Math.abs(cur / prev - 1) * 100;
  return { text: `${sign}${pct.toFixed(pct < 10 ? 1 : 0)}%`, tone, icon };
}

function StatTile({ delta, goodWhenUp = true, absolute = false, vs, ...card }) {
  return <StatCard {...card} delta={delta && describeDelta(delta, goodWhenUp, absolute)} period={vs && `vs ${vs}`} />;
}

// Holds the page's shape while the first numbers load
function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading dashboard">
      <div className={styles.statsGrid}>
        {Array.from({ length: 8 }, (_, i) => <div key={i} className={styles.statCard}><Skeleton width="55%" /><Skeleton height={28} width="70%" style={{ margin: '18px 0 12px' }} /><Skeleton width="85%" /></div>)}
      </div>
      <div className={styles.chartGrid}>
        <div className={`${styles.chartCard} ${styles.chartWide}`}><Skeleton width="40%" /><Skeleton height={260} style={{ marginTop: 16 }} /></div>
        <div className={styles.chartCard}><Skeleton width="60%" /><Skeleton height={260} style={{ marginTop: 16 }} /></div>
      </div>
    </div>
  );
}

const OUTCOME_SEGMENTS = [
  ["completed", "Approved", "var(--success)", "check-circle"],
  ["open", "Open now", "var(--warning)", "clock"],
  ["rejected", "Rejected", "var(--danger)", "times-circle"],
];

function OutcomeRow({ label, counts, completedLabel }) {
  const total = counts.completed + counts.open + counts.rejected;
  const decided = counts.completed + counts.rejected;
  const rate = decided ? Math.round((counts.completed / decided) * 100) : null;
  return (
    <div className={styles.outcomeRow}>
      <div className={styles.outcomeHead}>
        <span>{label}</span>
        <span className={styles.cellSub} style={{ marginTop: 0 }}>{rate === null ? "No decisions yet" : `${rate}% approved`}</span>
      </div>
      <div className={styles.outcomeBar} role="img" aria-label={`${label}: ${counts.completed} ${completedLabel.toLowerCase()}, ${counts.open} open, ${counts.rejected} rejected`}>
        {total === 0 ? (
          <span className={styles.outcomeEmpty} />
        ) : OUTCOME_SEGMENTS.filter(([key]) => counts[key] > 0).map(([key, name, color]) => (
          <span
            key={key}
            className={styles.outcomeSeg}
            style={{ flexGrow: counts[key], background: color }}
            title={`${key === "completed" ? completedLabel : name}: ${counts[key]}`}
          />
        ))}
      </div>
      <div className={styles.outcomeLegend}>
        {OUTCOME_SEGMENTS.map(([key, name, color, icon]) => (
          <span key={key}><Icon name={icon} style={{ color }} /> {key === "completed" ? completedLabel : name} <b>{counts[key]}</b></span>
        ))}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { admin, summary, health } = useAdmin();
  const { params, setParams, data, loading, error, reload } = useListQuery("/api/admin/analytics", DEFAULTS);
  const [activity, setActivity] = useState(null);

  // Keep the numbers live as requests are handled
  const lastCounts = useRef(null);
  useEffect(() => {
    if (!summary) return;
    const key = JSON.stringify(summary.counts);
    if (lastCounts.current && lastCounts.current !== key) reload();
    lastCounts.current = key;
  }, [summary, reload]);

  useEffect(() => {
    fetch("/api/admin/stats", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => d && setActivity(d.recentActivity || []))
      .catch(() => {});
  }, [summary?.counts?.deposits, summary?.counts?.withdrawals]);

  const choosePreset = (range) => {
    if (range === "custom") {
      // Start from the last 30 days so the custom range is valid straight away
      const to = new Date();
      const from = new Date(to.getTime() - 29 * 24 * 60 * 60 * 1000);
      setParams({ range, from: params.from || localYmd(from), to: params.to || localYmd(to) });
    } else {
      setParams({ range, from: "", to: "" });
    }
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const [periodText, prevText] = PERIOD[params.range] || PERIOD["7d"];

  const attention = [...(data?.attention || [])];
  if (health?.status === "degraded") {
    attention.unshift({
      level: "critical",
      text: health.checks.sms.configured
        ? "SMS login is unreachable: users can't receive login codes"
        : "SMS login isn't configured: set the TWILIO_ environment variables",
    });
  }

  const k = data?.kpis;
  const s = data?.snapshot;
  const series = data?.series || [];

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{greeting}, {admin.email.split("@")[0]} 👋</h1>
          <p className={styles.pageSubtitle}>Showing {periodText}, compared with {prevText}.</p>
        </div>
        <div className={styles.pageActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={reload} title="Refresh">
            <Icon name="sync-alt" spin={loading} />
          </button>
        </div>
      </div>

      {/* One filter row scopes everything below */}
      <div className={styles.filterBar}>
        <div className={styles.segmented} role="group" aria-label="Date range">
          {PRESETS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={params.range === id} className={params.range === id ? styles.segmentedActive : ""} onClick={() => choosePreset(id)}>
              {label}
            </button>
          ))}
        </div>
        {params.range === "custom" && (
          <DateRange from={params.from} to={params.to} onChange={({ from, to }) => setParams({ from, to })} />
        )}
        {error && <span className={styles.inlineError}><Icon name="exclamation-circle" /> {error}</span>}
      </div>

      {!data ? (
        error ? (
          <EmptyState icon="exclamation-triangle" title="Couldn't load the dashboard">
            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={reload} style={{ marginTop: 12 }}>Try again</button>
          </EmptyState>
        ) : (
          <DashboardSkeleton />
        )
      ) : (
        <div style={{ opacity: loading ? 0.6 : 1, transition: "opacity 0.2s" }}>
          {/* Needs attention */}
          <section className={`${styles.attentionCard} ${attention.length ? "" : styles.attentionClear}`}>
            {attention.length ? (
              <>
                <div className={styles.attentionTitle}>
                  <Icon name="bell" /> Needs attention
                  {data.oldestPending && (
                    <span className={styles.cellSub} style={{ marginTop: 0, marginLeft: "auto" }}>
                      Oldest pending: {data.oldestPending.type === "DEPOSIT" ? "deposit" : "withdrawal"} of {fmtUsdt(data.oldestPending.amount)}, waiting {timeAgo(data.oldestPending.createdAt).replace(" ago", "")}
                    </span>
                  )}
                </div>
                {attention.map((item) => (
                  <div key={item.text} className={styles.attentionItem}>
                    <Icon
                      name={item.level === "critical" ? "exclamation-circle" : "exclamation-triangle"}
                      style={{ color: item.level === "critical" ? "var(--danger)" : "var(--warning)" }}
                      aria-label={item.level === "critical" ? "Critical" : "Warning"}
                    />
                    <span>{item.text}</span>
                    {item.href && <Link href={item.href} className={styles.link}>Review <Icon name="arrow-right" style={{ fontSize: 10 }} /></Link>}
                  </div>
                ))}
              </>
            ) : (
              <div className={styles.attentionItem} style={{ border: "none", padding: 0 }}>
                <Icon name="check-circle" style={{ color: "var(--success)" }} aria-label="OK" />
                <span>Nothing needs attention: no request has been waiting over an hour.</span>
              </div>
            )}
          </section>

          {/* Headline numbers */}
          <div className={styles.statsGrid}>
            <StatTile label="Deposits approved" value={compact(k.depositVolume.cur)} exact={fmtUsdt(k.depositVolume.cur)} unit="USDT" delta={k.depositVolume} vs={prevText} icon="arrow-circle-down" iconClass="iconGreen" href="/admin/deposits?status=SUCCESS" />
            <StatTile label="Sold for INR" value={compact(k.sellVolume.cur)} exact={fmtUsdt(k.sellVolume.cur)} unit="USDT" delta={k.sellVolume} vs={prevText} icon="indian-rupee-sign" iconClass="iconOrange" href="/admin/sells?status=SUCCESS" />
            <StatTile label="Withdrawn to wallets" value={compact(k.cryptoWithdrawalVolume.cur)} exact={fmtUsdt(k.cryptoWithdrawalVolume.cur)} unit="USDT" delta={k.cryptoWithdrawalVolume} vs={prevText} icon="arrow-circle-up" iconClass="iconPurple" href="/admin/withdrawals?status=SUCCESS" />
            <StatTile label="INR paid out" value={`₹${compact(k.inrPaid.cur, { inr: true })}`} exact={fmtInr(k.inrPaid.cur)} delta={k.inrPaid} vs={prevText} icon="indian-rupee-sign" iconClass="iconBlue" />
            <StatTile label="Net flow" value={`${k.netFlow.cur > 0 ? "+" : ""}${compact(k.netFlow.cur)}`} exact={fmtUsdt(k.netFlow.cur)} unit="USDT" delta={k.netFlow} goodWhenUp={null} absolute vs={prevText} icon="balance-scale" iconClass="iconCyan" />
            <StatTile label="New users" value={compact(k.newUsers.cur)} delta={k.newUsers} vs={prevText} icon="user-plus" iconClass="iconGreen" href="/admin/users" />
            <StatTile label="Referral commissions" value={compact(k.commissions.cur)} exact={fmtUsdt(k.commissions.cur)} unit="USDT" delta={k.commissions} goodWhenUp={null} vs={prevText} icon="gift" iconClass="iconOrange" href="/admin/referrals" />
            <StatTile label="INR waiting to be paid" value={`₹${compact(s.pendingInr, { inr: true })}`} exact={fmtInr(s.pendingInr)} note={`${s.openSells} open sell${s.openSells === 1 ? "" : "s"} · right now`} icon="hourglass-half" iconClass="iconOrange" href="/admin/sells" />
            <StatTile label="Agent commissions" value={compact(k.agentCommissions.cur)} exact={fmtUsdt(k.agentCommissions.cur)} unit="USDT" delta={k.agentCommissions} goodWhenUp={null} vs={prevText} icon="user-tag" iconClass="iconPurple" href="/admin/agents" />
            <StatTile label="Owed to agents" value={compact(s.agentOwed)} exact={fmtUsdt(s.agentOwed)} unit="USDT" note="Ready to be paid · right now" icon="wallet" iconClass="iconOrange" href="/admin/agents" />
            <StatTile label="User balances" value={compact(s.userBalances)} exact={fmtUsdt(s.userBalances)} unit="USDT" note={`Held by ${s.balanceHolders} user${s.balanceHolders === 1 ? "" : "s"} · right now`} icon="wallet" iconClass="iconBlue" />
          </div>

          {/* Charts: flow + top users, then sign-ups + outcomes (rows of similar height) */}
          <div className={styles.chartGrid}>
            <ChartCard
              className={styles.chartWide}
              title="Deposits vs withdrawals"
              subtitle={`USDT per ${data.range.bucket}, counted when approved or paid`}
              legend={<>
                <LegendItem color={SERIES.deposits} label="Deposits" value={fmtUsdt(seriesTotal(series, "deposits"))} />
                <LegendItem color={SERIES.withdrawals} label="Withdrawals" value={fmtUsdt(seriesTotal(series, "withdrawals"))} />
              </>}
              table={{
                columns: [
                  { label: BUCKET_COLUMN[data.range.bucket], value: bucketTitle },
                  { label: "Deposits (USDT)", value: (r) => r.deposits.toLocaleString("en-IN"), align: "right" },
                  { label: "Withdrawals (USDT)", value: (r) => r.withdrawals.toLocaleString("en-IN"), align: "right" },
                  { label: "Net (USDT)", value: (r) => (r.deposits - r.withdrawals).toLocaleString("en-IN"), align: "right" },
                ],
                rows: series,
              }}
            >
              <FlowChart series={series} />
            </ChartCard>

            <ChartCard title="Top users by volume" subtitle="Approved deposits + paid withdrawals in this period">
              {data.topUsers.length ? (
                <ol className={styles.rankList}>
                  {data.topUsers.map((u, i) => (
                    <li key={u._id} className={styles.rankRow}>
                      <span className={styles.rankNum}>{i + 1}</span>
                      <div className={styles.rankBody}>
                        <div className={styles.rankTop}>
                          <Link href={`/admin/users/${u._id}`} className={styles.link}>{u.user?.fullName || userContact(u.user)}</Link>
                          <b className={styles.rankValue} title={fmtUsdt(u.volume)}>{compact(u.volume)} USDT</b>
                        </div>
                        <div className={styles.rankBar}>
                          <span style={{ width: `${(u.volume / data.topUsers[0].volume) * 100}%`, background: SINGLE }} />
                        </div>
                        <div className={styles.cellSub}>In {compact(u.deposits)} · Out {compact(u.withdrawals)}</div>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState compact icon="inbox" title={`No completed requests ${periodText}`} />
              )}
            </ChartCard>

            <ChartCard
              className={styles.chartWide}
              title="New users"
              subtitle={`Sign-ups per ${data.range.bucket} · ${seriesTotal(series, "signups")} in total`}
              table={{
                columns: [
                  { label: BUCKET_COLUMN[data.range.bucket], value: bucketTitle },
                  { label: "New users", value: (r) => r.signups, align: "right" },
                ],
                rows: series,
              }}
            >
              <SignupsChart series={series} />
            </ChartCard>

            <ChartCard
              title="Request outcomes"
              subtitle="Approved or rejected in this period · open right now"
              table={{
                columns: [
                  { label: "Type", value: (r) => r.label },
                  { label: "Approved / paid", value: (r) => r.completed, align: "right" },
                  { label: "Rejected", value: (r) => r.rejected, align: "right" },
                  { label: "Open now", value: (r) => r.open, align: "right" },
                ],
                rows: [{ label: "Deposits", ...data.outcomes.DEPOSIT }, { label: "Sells", ...data.outcomes.SELL }, { label: "Withdrawals", ...data.outcomes.WITHDRAW }],
              }}
            >
              <div className={styles.outcomeList}>
                <OutcomeRow label="Deposits" counts={data.outcomes.DEPOSIT} completedLabel="Approved" />
                <OutcomeRow label="Sells" counts={data.outcomes.SELL} completedLabel="Paid" />
                <OutcomeRow label="Withdrawals" counts={data.outcomes.WITHDRAW} completedLabel="Sent" />
              </div>
            </ChartCard>
          </div>
        </div>
      )}

      {/* Recent activity + quick actions */}
      <div className={styles.sectionCard} style={{ marginTop: 24 }}>
        <div className={styles.cardHeader}>
          <h3 className={styles.cardTitle}>
            <Icon name="stream" style={{ color: "#31A9F6", marginRight: "8px" }} />
            Recent Activity
          </h3>
          <Link className={styles.viewAllBtn} href="/admin/transactions">
            View All <Icon name="arrow-right" style={{ fontSize: "10px" }} />
          </Link>
        </div>
        <div className={styles.activityList}>
          {!activity ? (
            <SkeletonLines lines={5} />
          ) : activity.length ? (
            activity.map((txn) => {
              const isDeposit = txn.type === "DEPOSIT";
              return (
                <Link key={txn._id} href={requestHref(txn)} className={styles.activityItem} style={{ textDecoration: "none" }}>
                  <div className={styles.activityIcon} style={{ color: isDeposit ? "#34d399" : "#fbbf24" }}>
                    <Icon name={isDeposit ? "wallet" : "exchange-alt"} />
                  </div>
                  <div className={styles.activityContent}>
                    <div className={styles.activityTitle}>
                      {txn.type} <span style={{ marginLeft: 8 }}><StatusBadge status={txn.status} type={txn.type} /></span>
                    </div>
                    <div className={styles.activityDesc}>
                      <strong style={{ color: "#94a3b8" }}>{fmtUsdt(txn.amount)}</strong>
                      {txn.inrAmount ? ` (${fmtInr(txn.inrAmount)})` : ""} · {txn.user?.fullName || userContact(txn.user)}
                    </div>
                    <div className={styles.activityTime}>
                      <Icon name="clock" style={{ marginRight: "4px", fontSize: "10px" }} />
                      {fmtDateTime(txn.createdAt)}
                    </div>
                  </div>
                </Link>
              );
            })
          ) : (
            <EmptyState icon="inbox" title="No recent activity" />
          )}
        </div>
      </div>

      <div className={styles.sectionCard}>
        <div className={styles.cardHeader}>
          <h3 className={styles.cardTitle}>
            <Icon name="bolt" style={{ color: "#fbbf24", marginRight: "8px" }} />
            Quick Actions
          </h3>
        </div>
        <div className={styles.quickActions}>
          {QUICK_ACTIONS.map((a) => (
            <Link key={a.href} href={a.href} className={styles.quickAction} style={{ "--qa-color": a.color }}>
              <Icon name={a.icon} style={{ color: a.color, fontSize: "16px" }} />
              {a.label}
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
