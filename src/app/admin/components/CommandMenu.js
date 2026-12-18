"use client";
import React, { useEffect, useMemo, useState } from "react";
import Icon from './Icon';
import { Command } from "cmdk";
import styles from "./CommandMenu.module.css";
import { motion, AnimatePresence } from "framer-motion";
import { adminCan, statusLabel } from "@/lib/adminConstants";

const GROUPS = [
  {
    heading: 'Queues',
    items: [
      { href: '/admin/deposits', label: 'Pending deposits', icon: 'arrow-circle-down', keywords: 'approve crypto', perm: 'deposits' },
      { href: '/admin/sells', label: 'Pending sells', icon: 'indian-rupee-sign', keywords: 'inr bank payout utr', perm: 'withdrawals' },
      { href: '/admin/sells?status=PROCESSING', label: 'Sells being processed', icon: 'hand-paper', keywords: 'claimed utr pay bank', perm: 'withdrawals' },
      { href: '/admin/withdrawals', label: 'Pending withdrawals', icon: 'arrow-circle-up', keywords: 'usdt wallet crypto trc20', perm: 'withdrawals' },
      { href: '/admin/withdrawals?status=PROCESSING', label: 'Withdrawals being processed', icon: 'hand-paper', keywords: 'claimed txid send crypto', perm: 'withdrawals' },
      { href: '/admin/deposits?status=all', label: 'All deposits', icon: 'list', keywords: 'history', perm: 'deposits' },
      { href: '/admin/sells?status=all', label: 'All sells', icon: 'list', keywords: 'history inr', perm: 'withdrawals' },
      { href: '/admin/withdrawals?status=all', label: 'All withdrawals', icon: 'list', keywords: 'history crypto', perm: 'withdrawals' },
    ],
  },
  {
    heading: 'Pages',
    items: [
      { href: '/admin/dashboard', label: 'Dashboard', icon: 'th-large', adminOnly: true },
      { href: '/admin/users', label: 'Users', icon: 'users', perm: 'viewUsers', keywords: 'customers' },
      { href: '/admin/agents', label: 'Agents', icon: 'user-tag', adminOnly: true, keywords: 'commission payout code' },
      { href: '/admin/agents/withdrawals', label: 'Agent withdrawal requests', icon: 'wallet', adminOnly: true, keywords: 'agent withdraw pending' },
      { href: '/admin/agents/payouts', label: 'All agent payouts', icon: 'wallet', adminOnly: true, keywords: 'paid bank reference' },
      { href: '/admin/referrals', label: 'Referral commissions', icon: 'gift', adminOnly: true, keywords: 'invite earnings' },
      { href: '/admin/my-agent', label: 'My agent page', icon: 'user-tag', agentOnly: true, keywords: 'commission earnings code' },
      { href: '/admin/transactions', label: 'Transactions', icon: 'history', adminOnly: true },
      { href: '/admin/audit-logs', label: 'Audit log', icon: 'clipboard-list', adminOnly: true, keywords: 'activity history' },
      { href: '/admin/settings', label: 'Settings', icon: 'sliders-h', adminOnly: true, keywords: 'tickers exchanges' },
      { href: '/admin/settings?tab=payments', label: 'Exchange rate & wallets', icon: 'coins', adminOnly: true, keywords: 'rate tiers limits trc20 erc20 qr deposit' },
      { href: '/admin/settings?tab=team', label: 'Agents & affiliates settings', icon: 'user-tag', adminOnly: true, keywords: 'agents commission' },
      { href: '/admin/settings?tab=security', label: 'Security & two-factor', icon: 'shield-alt', adminOnly: true, keywords: '2fa password sessions' },
      { href: '/admin/settings?tab=history', label: 'Settings history', icon: 'history', adminOnly: true, keywords: 'changes' },
      { href: '/admin/profile', label: 'My profile', icon: 'user-shield', agentOnly: true, keywords: 'password' },
    ],
  },
];

const TYPE_LABELS = { DEPOSIT: 'Deposit', SELL: 'Sell', WITHDRAW: 'Withdrawal', ADMIN_CREDIT: 'Admin credit', ADMIN_DEBIT: 'Admin debit' };
const QUEUE_PAGES = { DEPOSIT: 'deposits', SELL: 'sells', WITHDRAW: 'withdrawals' };
const SEARCH_DELAY_MS = 200;

const kindOfTx = (t) => t.kind || t.type;
const transactionHref = (t) => {
  const kind = kindOfTx(t);
  return QUEUE_PAGES[kind] ? `/admin/${QUEUE_PAGES[kind]}?status=all&open=${t._id}` : `/admin/transactions?q=${t._id}`;
};

// Ctrl/Cmd+K: search users and requests on the server, and jump to any page.
// navigate(href) is supplied by the admin shell, which also opens it from the top bar.
export default function CommandMenu({ navigate, admin, open, setOpen }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const down = (e) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [setOpen]);

  useEffect(() => {
    if (!open) { setQuery(""); setResults(null); }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setResults(null); setSearching(false); return undefined; }
    setSearching(true);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/admin/search?q=${encodeURIComponent(q)}`, { signal: controller.signal, cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => { setResults(data); setSearching(false); })
        .catch((err) => { if (err.name !== "AbortError") { setResults(null); setSearching(false); } });
    }, SEARCH_DELAY_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  // Pages are matched here; users and requests come back already matched from the server
  const groups = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return GROUPS.map((group) => ({
      heading: group.heading,
      items: group.items
        .filter((item) => (admin.isAdmin ? !item.agentOnly : item.agentOnly))
        .filter((item) => words.every((w) => `${item.label} ${item.keywords || ""}`.toLowerCase().includes(w))),
    })).filter((group) => group.items.length);
  }, [query, admin]);

  const go = (href) => { navigate(href); setOpen(false); };
  const users = results?.users || [];
  const transactions = results?.transactions || [];
  const agents = results?.agents || [];
  const nothing = !searching && !users.length && !agents.length && !transactions.length && !groups.length;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={styles.overlay}
          onClick={() => setOpen(false)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className={styles.modal}
            onClick={(e) => e.stopPropagation()}
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            <Command shouldFilter={false} label="Search">
              <Command.Input
                placeholder="Search users, requests or pages…"
                aria-label="Search users, requests or pages"
                value={query}
                onValueChange={setQuery}
                autoFocus
              />
              <Command.List>
                {nothing && <div className={styles.empty}>No results for &ldquo;{query.trim()}&rdquo;</div>}
                {searching && !results && <div className={styles.empty}><Icon name="spinner" /> Searching…</div>}

                {users.length > 0 && (
                  <Command.Group heading="Users">
                    {users.map((u) => (
                      <Command.Item key={u._id} value={`user-${u._id}`} onSelect={() => go(`/admin/users/${u._id}`)}>
                        <Icon name="user" style={{ width: 20 }} />
                        <span className={styles.itemMain}>{u.fullName || "Unnamed user"}</span>
                        <span className={styles.itemSub}>{u.status === "SUSPENDED" ? "Suspended · " : ""}{u.mobile ? `+91 ${u.mobile}` : u.email}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {agents.length > 0 && (
                  <Command.Group heading="Agents">
                    {agents.map((a) => (
                      <Command.Item key={a._id} value={`agent-${a._id}`} onSelect={() => go(`/admin/agents/${a._id}`)}>
                        <Icon name="user-tag" style={{ width: 20 }} />
                        <span className={styles.itemMain}>{a.email}</span>
                        <span className={styles.itemSub}>{a.code} · {a.commissionPercent}%</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {transactions.length > 0 && (
                  <Command.Group heading="Requests">
                    {transactions.map((t) => {
                      const kind = kindOfTx(t);
                      const iconName = kind === "DEPOSIT" ? "arrow-down" : kind === "SELL" ? "indian-rupee-sign" : kind === "WITHDRAW" ? "arrow-up" : "sliders-h";
                      return (
                        <Command.Item key={t._id} value={`tx-${t._id}`} onSelect={() => go(transactionHref(t))}>
                          <Icon name={iconName} style={{ width: 20 }} />
                          <span className={styles.itemMain}>{TYPE_LABELS[kind] || kind} · {Number(t.amount).toLocaleString("en-IN")} USDT</span>
                          <span className={styles.itemSub}>{statusLabel(t.status, kind)}{t.user?.fullName ? ` · ${t.user.fullName}` : ""}</span>
                        </Command.Item>
                      );
                    })}
                  </Command.Group>
                )}

                {groups.map((group) => (
                  <Command.Group key={group.heading} heading={group.heading}>
                    {group.items.map((item) => (
                      <Command.Item key={item.href} value={item.href} onSelect={() => go(item.href)}>
                        <Icon name={item.icon} style={{ width: 20 }} /> {item.label}
                      </Command.Item>
                    ))}
                  </Command.Group>
                ))}
              </Command.List>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
