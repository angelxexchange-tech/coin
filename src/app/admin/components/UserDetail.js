'use client';
import { useState } from 'react';
import Icon from './Icon';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import styles from '../admin.module.css';
import CopyButton from './CopyButton';
import { useFetch } from './useFetch';
import { useAdmin } from './AdminContext';
import { adminCan } from '@/lib/adminConstants';
import { StatusBadge } from './RequestDrawer';
import { WalletTab, TransactionsTab, BanksTab, ReferralsTab, ActivityTab, NotesTab, Panel, requestLink } from './UserTabs';
import { EmptyState, SkeletonLines } from './States';
import StatCard from './StatCard';
import Breadcrumbs from './Breadcrumbs';
import { AdjustWalletDrawer, AgentDrawer, DeleteUserDrawer, EditUserDrawer, StatusDrawer } from './UserActions';
import { userContact } from './userLabel';
import { fmtUsdt, fmtInr, payoutText, fmtDateTime, timeAgo, shortId } from './format';

const TABS = [
  { id: 'overview', label: 'Overview', icon: 'user' },
  { id: 'wallet', label: 'Wallet', icon: 'wallet' },
  { id: 'transactions', label: 'Transactions', icon: 'exchange-alt' },
  { id: 'banks', label: 'Bank accounts', icon: 'university', count: (u) => u.bankCards.length },
  { id: 'referrals', label: 'Referrals', icon: 'user-friends', count: (u) => u.stats.referred },
  { id: 'activity', label: 'Activity', icon: 'history' },
  { id: 'notes', label: 'Notes', icon: 'sticky-note', count: (u) => u.stats.notes },
];
const TYPE_LABELS = { DEPOSIT: 'Deposit', SELL: 'Withdrawal', ADMIN_CREDIT: 'Admin credit', ADMIN_DEBIT: 'Admin debit' };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const usdt = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

function KV({ label, children, copy, mono }) {
  return (
    <div className={styles.kvRow}>
      <span className={styles.kvLabel}>{label}</span>
      <span className={`${styles.kvValue} ${mono ? styles.mono : ''}`}>
        {children ?? '—'}
        {copy ? <CopyButton value={copy} label={`Copy ${label.toLowerCase()}`} /> : null}
      </span>
    </div>
  );
}

function TxLine({ tx }) {
  const href = requestLink(tx);
  const body = (
    <>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ color: '#e2e8f0', fontWeight: 600 }}>{TYPE_LABELS[tx.type] || tx.type} · {fmtUsdt(tx.amount)}</div>
        <div className={styles.cellSub}>{tx.type === 'SELL' ? `${payoutText(tx)} · ` : ''}{timeAgo(tx.createdAt)}</div>
      </div>
      <StatusBadge status={tx.status} tx={tx} />
    </>
  );
  return (
    <li className={styles.miniListRow}>
      {href ? <Link href={href} className={styles.miniListLink}>{body}</Link> : body}
    </li>
  );
}

function OverviewTab({ user, onTab, onChangeAgent }) {
  const { stats, wallet } = user;
  const open = useFetch(`/api/admin/transactions?userId=${user._id}&type=DEPOSIT,SELL&status=PENDING,PROCESSING&sort=createdAt&pageSize=10`);
  const recent = useFetch(`/api/admin/transactions?userId=${user._id}&pageSize=6`);
  const openCount = stats.openDeposits.count + stats.openSells.count + stats.openWithdrawals.count;

  return (
    <>
      <div className={styles.statsGrid}>
        <StatCard label="Available balance" value={usdt(wallet.usdtAvailable)} unit="USDT" icon="wallet" iconClass="iconGreen"
          note={openCount ? `${plural(openCount, 'open request')}` : 'No open requests'} />
        <StatCard label="Deposited" value={usdt(wallet.usdtDeposited)} unit="USDT" icon="arrow-circle-down" iconClass="iconBlue"
          note={plural(stats.deposits.count, 'approved deposit')} />
        <StatCard label="Withdrawn" value={usdt(wallet.usdtWithdrawn)} unit="USDT" icon="arrow-circle-up" iconClass="iconPurple"
          note={`${plural(stats.sells.count, 'sell')} · ${fmtInr(stats.sells.inr)} · ${plural(stats.withdrawals.count, 'withdrawal')}`} />
        <StatCard label="Referral earnings" value={usdt(stats.commission.amount)} unit="USDT" icon="gift" iconClass="iconOrange"
          note={plural(stats.referred, 'referred user')} />
      </div>

      <div className={styles.profileGrid}>
        <Panel title="Profile" icon="id-card">
          <KV label="Name">{user.fullName || 'Not set'}</KV>
          <KV label="Mobile" copy={user.mobile}>{user.mobile ? `+91 ${user.mobile}` : null}</KV>
          <KV label="Email">{user.email || null}</KV>
          <KV label="Referral code" copy={user.referralCode} mono>{user.referralCode || null}</KV>
          <KV label="Referred by">
            {user.referrer ? <Link href={`/admin/users/${user.referrer._id}`} className={styles.link}>{user.referrer.fullName || userContact(user.referrer)}</Link> : null}
          </KV>
          {onChangeAgent && (
            <KV label="Agent">
              {user.agent
                ? <><Link href={`/admin/agents/${user.agent._id}`} className={styles.link}>{user.agent.email}</Link>&nbsp;· earned {fmtUsdt(user.agent.earned)}&nbsp;</>
                : 'None '}
              <button className={styles.linkBtn} onClick={onChangeAgent}>Change</button>
            </KV>
          )}
          <KV label="Joined">{fmtDateTime(user.createdAt)}</KV>
          <KV label="Last activity">{stats.lastActivityAt ? timeAgo(stats.lastActivityAt) : 'None yet'}</KV>
          <KV label="User ID" copy={user._id} mono>{shortId(user._id)}</KV>
        </Panel>

        <div>
          <Panel title={`Open requests${openCount ? ` (${openCount})` : ''}`} icon="inbox" flush>
            {open.data?.rows?.length ? (
              <ul className={styles.miniList}>{open.data.rows.map((tx) => <TxLine key={tx._id} tx={tx} />)}</ul>
            ) : open.data ? <EmptyState compact icon="check-circle" title="No open requests" /> : <SkeletonLines />}
          </Panel>
          <Panel
            title="Recent transactions"
            icon="receipt"
            flush
            action={<button className={styles.viewAllBtn} onClick={() => onTab('transactions')}>View all <Icon name="arrow-right" style={{ fontSize: 10 }} /></button>}
          >
            {recent.data?.rows?.length ? (
              <ul className={styles.miniList}>{recent.data.rows.map((tx) => <TxLine key={tx._id} tx={tx} />)}</ul>
            ) : recent.data ? <EmptyState compact icon="receipt" title="No transactions yet" /> : <SkeletonLines />}
          </Panel>
        </div>
      </div>
    </>
  );
}

// The user page: header with status and actions, then tabs (kept in ?tab= so they survive a refresh)
export default function UserDetail({ user, reload }) {
  const { admin } = useAdmin();
  const canAdjust = adminCan(admin, 'adjustWallets');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requested = searchParams.get('tab');
  const tab = TABS.some((t) => t.id === requested) ? requested : 'overview';
  const setTab = (id) => router.replace(id === 'overview' ? pathname : `${pathname}?tab=${id}`, { scroll: false });

  const [panel, setPanel] = useState(null); // 'adjust' | 'status' | 'agent' | 'edit' | 'delete'
  const [version, setVersion] = useState(0); // refreshes the ledger and activity after a change
  const afterChange = () => { reload(); setVersion((v) => v + 1); };

  const suspended = user.status === 'SUSPENDED';
  const name = user.fullName || 'Unnamed user';

  return (
    <>
      <Breadcrumbs items={[{ label: 'Users', href: '/admin/users' }, { label: name }]} />

      <header className={styles.profileHeader}>
        <div className={`${styles.profileAvatar} ${suspended ? styles.profileAvatarMuted : ''}`}>
          {(user.fullName || user.mobile || '#').charAt(0).toUpperCase()}
        </div>
        <div className={styles.profileMain}>
          <div className={styles.profileNameRow}>
            <h1 className={styles.profileName}>{name}</h1>
            <span className={`${styles.statBadge} ${suspended ? styles.badgeRed : styles.badgeGreen}`}>
              <Icon name={suspended ? 'ban' : 'check-circle'} /> {suspended ? 'Suspended' : 'Active'}
            </span>
          </div>
          <div className={styles.profileMeta}>
            <span><Icon name="phone" /> {user.mobile ? `+91 ${user.mobile}` : 'No mobile'}<CopyButton value={user.mobile} label="Copy mobile" /></span>
            {user.email && <span><Icon name="envelope" /> {user.email}</span>}
            <span><Icon name="calendar-alt" /> Joined {timeAgo(user.createdAt)}</span>
            <span className={styles.mono}><Icon name="fingerprint" /> {shortId(user._id)}<CopyButton value={user._id} label="Copy user ID" /></span>
          </div>
        </div>
        <div className={styles.profileActions}>
          {admin.isAdmin && <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setPanel('edit')}><Icon name="pen" /> Edit details</button>}
          {canAdjust && <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setPanel('adjust')}><Icon name="sliders-h" /> Adjust balance</button>}
          {admin.isAdmin && (suspended
            ? <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setPanel('status')}><Icon name="unlock" /> Reactivate</button>
            : <button className={`${styles.btn} ${styles.btnDanger}`} onClick={() => setPanel('status')}><Icon name="ban" /> Suspend</button>)}
          {admin.isAdmin && <button className={`${styles.btn} ${styles.btnDanger}`} onClick={() => setPanel('delete')} title="Permanently delete this account"><Icon name="trash" /> Delete</button>}
        </div>
      </header>

      {suspended && (
        <div className={styles.suspendBanner} role="status">
          <Icon name="ban" />
          <div>
            <b>Suspended {timeAgo(user.suspension?.at)}{user.suspension?.by?.email ? ` by ${user.suspension.by.email}` : ''}</b>
            <div>{user.suspension?.reason || 'No reason recorded'}</div>
            <div className={styles.suspendBannerSub}>They can&apos;t log in, deposit or sell. Their open requests stay in the queues, flagged.</div>
          </div>
        </div>
      )}

      <div className={styles.profileTabs} role="tablist" aria-label="User sections">
        {TABS.map((t) => {
          const count = t.count?.(user);
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={`${styles.profileTab} ${tab === t.id ? styles.profileTabActive : ''}`}
              onClick={() => setTab(t.id)}
            >
              <Icon name={t.icon} /> {t.label}
              {count ? <span className={styles.profileTabCount}>{count}</span> : null}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-label={TABS.find((t) => t.id === tab).label}>
        {tab === 'overview' && <OverviewTab user={user} onTab={setTab} onChangeAgent={admin.isAdmin ? () => setPanel('agent') : null} />}
        {tab === 'wallet' && <WalletTab user={user} version={version} onAdjust={canAdjust ? () => setPanel('adjust') : null} />}
        {tab === 'transactions' && <TransactionsTab user={user} onChanged={afterChange} />}
        {tab === 'banks' && <BanksTab user={user} onChanged={afterChange} canEdit={admin.isAdmin} />}
        {tab === 'referrals' && <ReferralsTab user={user} />}
        {tab === 'activity' && <ActivityTab user={user} version={version} />}
        {tab === 'notes' && <NotesTab user={user} onChanged={reload} canEdit={admin.isAdmin} />}
      </div>

      <AdjustWalletDrawer open={panel === 'adjust'} user={user} onClose={() => setPanel(null)} onDone={afterChange} />
      {admin.isAdmin && <EditUserDrawer open={panel === 'edit'} user={user} onClose={() => setPanel(null)} onDone={afterChange} />}
      {admin.isAdmin && <AgentDrawer open={panel === 'agent'} user={user} onClose={() => setPanel(null)} onDone={afterChange} />}
      <StatusDrawer open={panel === 'status'} user={user} onClose={() => setPanel(null)} onDone={afterChange} />
      {admin.isAdmin && <DeleteUserDrawer open={panel === 'delete'} user={user} onClose={() => setPanel(null)} />}
    </>
  );
}
