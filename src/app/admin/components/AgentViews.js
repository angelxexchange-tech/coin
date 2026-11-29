'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import styles from '../admin.module.css';
import Icon from './Icon';
import CopyButton from './CopyButton';
import DataTable, { Pagination } from './DataTable';
import Drawer from './Drawer';
import Modal from './Modal';
import StatCard from './StatCard';
import { ChartCard, EarningsChart, bucketTitle, seriesTotal } from './Charts';
import { DateRange, ExportButton, FilterBar, SearchInput, StatusTabs } from './ListControls';
import { AuditBadge, AuditChanges } from './AuditBits';
import { useConfirmDialog } from './ConfirmDialog';
import { SkeletonLines, LoadError } from './States';
import { useFetch, sendJson } from './useFetch';
import { useToast } from '@/app/components/ToastProvider';
import { compact, fmtDateTime, fmtUsdt, timeAgo } from './format';

const PAGE_SIZE = 25;
const usdtExact = (n) => fmtUsdt(n);

function query(params) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) qs.set(key, value);
  return qs.toString();
}

function Dates({ dates, setDates }) {
  return <DateRange from={dates.from} to={dates.to} onChange={setDates} />;
}

function AgentUsers({ id, isAdmin }) {
  const [q, setQ] = useState('');
  const [dates, setDates] = useState({ from: '', to: '' });
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [q, dates]);
  const filters = query({ q, from: dates.from, to: dates.to });
  const { data, loading, error } = useFetch(`/api/admin/agents/${id}/users?${filters}&page=${page}`);

  const columns = [
    {
      key: 'name', label: 'User', render: (u) => (
        <div>
          <div style={{ fontWeight: 600, color: '#f1f5f9' }}>
            {isAdmin ? <Link href={`/admin/users/${u._id}`} className={styles.link}>{u.fullName || 'Unnamed user'}</Link> : (u.fullName || 'Unnamed user')}
            {u.status === 'SUSPENDED' && <span className={`${styles.statBadge} ${styles.badgeRed}`} style={{ marginLeft: 6 }}>Suspended</span>}
          </div>
          <div className={`${styles.cellSub} ${isAdmin ? '' : styles.mono}`}>{isAdmin && u.mobile ? `+91 ${u.mobile}` : u.mobile}</div>
        </div>
      ),
    },
    { key: 'joined', label: 'Joined', render: (u) => <span style={{ color: '#cbd5e1' }}>{fmtDateTime(u.createdAt)}</span> },
    {
      key: 'deposits', label: 'Approved deposits', render: (u) => (
        <div>
          <div style={{ color: '#f1f5f9', fontWeight: 600 }}>{fmtUsdt(u.depositAmount)}</div>
          <div className={styles.cellSub}>{u.depositCount} deposit{u.depositCount === 1 ? '' : 's'}</div>
        </div>
      ),
    },
    { key: 'commission', label: 'Commission', render: (u) => <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{fmtUsdt(u.commission)}</span> },
    ...(isAdmin ? [{
      key: 'flag', label: 'Check', render: (u) => (u.cycling
        ? <span className={`${styles.statBadge} ${styles.badgeYellow}`} title="Withdrew at least half of a deposit within a day of it, in the last 30 days"><Icon name="exclamation-triangle" /> Quick withdrawal</span>
        : <span className={styles.cellSub} style={{ marginTop: 0 }}>—</span>),
    }] : []),
  ];

  return (
    <>
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder={isAdmin ? 'Search mobile, name, email or referral code…' : 'Search by name…'} />
        <Dates dates={dates} setDates={setDates} />
        {isAdmin && <ExportButton href={`/api/admin/agents/${id}/users?${filters}&format=csv`} />}
      </FilterBar>
      <DataTable columns={columns} rows={data?.rows} loading={loading} error={error} emptyIcon="users" emptyTitle="No users yet" emptyDesc="Users who register with this code appear here." />
      <Pagination page={page} pageSize={PAGE_SIZE} total={data?.total || 0} onPageChange={setPage} />
    </>
  );
}

function CommissionStatus({ row }) {
  if (row.status === 'REVERSED') {
    return (
      <div>
        <span className={`${styles.statBadge} ${styles.badgeRed}`}><Icon name="times-circle" /> Reversed</span>
        <div className={styles.cellSub}>{row.reversal?.reason}</div>
      </div>
    );
  }
  if (new Date(row.payableAt) > new Date()) {
    return (
      <div>
        <span className={`${styles.statBadge} ${styles.badgeYellow}`}><Icon name="clock" /> On hold</span>
        <div className={styles.cellSub}>until {fmtDateTime(row.payableAt)}</div>
      </div>
    );
  }
  return <span className={`${styles.statBadge} ${styles.badgeGreen}`}><Icon name="check-circle" /> Payable</span>;
}

function AgentCommissions({ id, isAdmin, onChanged }) {
  const { showToast } = useToast();
  const [dates, setDates] = useState({ from: '', to: '' });
  const [page, setPage] = useState(1);
  const [reversing, setReversing] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setPage(1); }, [dates]);
  const filters = query({ from: dates.from, to: dates.to });
  const { data, loading, error, reload } = useFetch(`/api/admin/agents/${id}/commissions?${filters}&page=${page}`);

  const reverse = async () => {
    setBusy(true);
    try {
      await sendJson(`/api/admin/agent-commissions/${reversing._id}`, { body: { reason } });
      showToast('Commission reversed', 'success');
      setReversing(null);
      setReason('');
      reload();
      onChanged();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'date', label: 'Date', render: (c) => <div><div style={{ color: '#e2e8f0' }}>{fmtDateTime(c.createdAt)}</div><div className={styles.cellSub}>{timeAgo(c.createdAt)}</div></div> },
    {
      key: 'user', label: 'User', render: (c) => (
        <div>
          <div style={{ color: '#f1f5f9', fontWeight: 600 }}>
            {isAdmin && c.user ? <Link href={`/admin/users/${c.user._id}`} className={styles.link}>{c.user.fullName || 'Unnamed user'}</Link> : (c.user?.fullName || 'Unnamed user')}
          </div>
          <div className={styles.cellSub}>{isAdmin && c.user?.mobile ? `+91 ${c.user.mobile}` : c.user?.mobile}</div>
        </div>
      ),
    },
    { key: 'deposit', label: 'Deposit', render: (c) => <span style={{ color: '#cbd5e1' }}>{fmtUsdt(c.depositAmount)}</span> },
    {
      key: 'amount', label: 'Commission', render: (c) => (
        <div>
          <div className={c.status === 'REVERSED' ? styles.changeFrom : ''} style={{ color: c.status === 'REVERSED' ? undefined : '#f1f5f9', fontWeight: 700 }}>{fmtUsdt(c.amount)}</div>
          <div className={styles.cellSub}>{c.commissionPercent}%</div>
        </div>
      ),
    },
    { key: 'status', label: 'Status', render: (c) => <CommissionStatus row={c} /> },
    ...(isAdmin ? [{
      key: 'actions', label: '', align: 'right', render: (c) => (c.status === 'EARNED'
        ? <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => { setReversing(c); setReason(''); }}><Icon name="undo" /> Reverse</button>
        : null),
    }] : []),
  ];

  return (
    <>
      <FilterBar>
        <Dates dates={dates} setDates={setDates} />
        {isAdmin && <ExportButton href={`/api/admin/agents/${id}/commissions?${filters}&format=csv`} />}
      </FilterBar>
      <DataTable columns={columns} rows={data?.rows} loading={loading} error={error} emptyIcon="coins" emptyTitle="No commission yet" emptyDesc="Commission appears when a deposit from one of these users is approved." />
      <Pagination page={page} pageSize={PAGE_SIZE} total={data?.total || 0} onPageChange={setPage} />
      <Modal
        isOpen={Boolean(reversing)}
        onClose={() => !busy && setReversing(null)}
        title="Reverse this commission?"
        footer={(
          <>
            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setReversing(null)} disabled={busy}>Cancel</button>
            <button className={`${styles.btn} ${styles.btnDanger}`} onClick={reverse} disabled={busy || !reason.trim()}>Reverse {reversing && fmtUsdt(reversing.amount)}</button>
          </>
        )}
      >
        <p className={styles.formHint} style={{ marginTop: 0, marginBottom: 12 }}>If it was already paid, the amount comes off this agent&apos;s next payout. The agent can see the reason.</p>
        <label className={styles.formLabel} htmlFor="reverse-reason">Reason</label>
        <textarea id="reverse-reason" className={styles.formInput} rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </>
  );
}

function AgentPayouts({ id, version, isAdmin, onChanged }) {
  const { showToast } = useToast();
  const [page, setPage] = useState(1);
  const [voiding, setVoiding] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, loading, error } = useFetch(`/api/admin/agents/${id}/payouts?page=${page}&v=${version}`);
  const voidPayout = async () => {
    setBusy(true);
    try {
      await sendJson(`/api/admin/agent-payouts/${voiding._id}`, { body: { reason } });
      showToast('Payout voided. The amount is back in what they are owed.', 'success');
      setVoiding(null);
      setReason('');
      onChanged();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const columns = [
    { key: 'date', label: 'Date', render: (p) => <div><div style={{ color: '#e2e8f0' }}>{fmtDateTime(p.createdAt)}</div><div className={styles.cellSub}>{timeAgo(p.createdAt)}</div></div> },
    { key: 'amount', label: 'Amount', render: (p) => <span className={p.status === 'VOIDED' ? styles.changeFrom : ''} style={{ color: p.status === 'VOIDED' ? undefined : '#f1f5f9', fontWeight: 700 }}>{fmtUsdt(p.amount)}</span> },
    { key: 'reference', label: 'Bank reference', render: (p) => { const ref = p.originalReference || p.reference; return <span className={styles.mono} style={{ color: '#cbd5e1' }}>{ref}<CopyButton value={ref} label="Copy reference" /></span>; } },
    {
      key: 'note', label: 'Note', render: (p) => (p.status === 'VOIDED' ? (
        <div>
          <span className={`${styles.statBadge} ${styles.badgeRed}`}><Icon name="times-circle" /> Voided</span>
          <div className={styles.cellSub}>{p.void?.reason}</div>
        </div>
      ) : <span className={styles.cellSub} style={{ marginTop: 0 }}>{p.note || '—'}</span>),
    },
    ...(isAdmin ? [
      { key: 'by', label: 'Paid by', render: (p) => <span className={styles.cellSub} style={{ marginTop: 0 }}>{p.paidBy?.email}</span> },
      {
        key: 'actions', label: '', align: 'right', render: (p) => (p.status === 'VOIDED' ? null : (
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => { setVoiding(p); setReason(''); }}><Icon name="undo" /> Void</button>
        )),
      },
    ] : []),
  ];
  return (
    <>
      {isAdmin && (
        <FilterBar>
          <ExportButton href={`/api/admin/agents/payouts?agent=${id}&format=csv`} />
        </FilterBar>
      )}
      <DataTable columns={columns} rows={data?.rows} loading={loading} error={error} emptyIcon="wallet" emptyTitle="No payouts yet" />
      <Pagination page={page} pageSize={PAGE_SIZE} total={data?.total || 0} onPageChange={setPage} />
      <Modal
        isOpen={Boolean(voiding)}
        onClose={() => !busy && setVoiding(null)}
        title="Void this payout?"
        footer={(
          <>
            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setVoiding(null)} disabled={busy}>Cancel</button>
            <button className={`${styles.btn} ${styles.btnDanger}`} onClick={voidPayout} disabled={busy || !reason.trim()}>Void {voiding && fmtUsdt(voiding.amount)}</button>
          </>
        )}
      >
        <p className={styles.formHint} style={{ marginTop: 0, marginBottom: 12 }}>For a payout recorded by mistake. {voiding && fmtUsdt(voiding.amount)} goes back into what this agent is owed, and it stays listed as voided. The agent can see the reason. This doesn&apos;t move any money.</p>
        <label className={styles.formLabel} htmlFor="void-reason">Reason</label>
        <textarea id="void-reason" className={styles.formInput} rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </>
  );
}

// Everything done to this agent, from the audit log (admins)
function AgentHistory({ id, version }) {
  const [page, setPage] = useState(1);
  const { data, loading, error } = useFetch(`/api/admin/agents/${id}/history?page=${page}&v=${version}`);
  const columns = [
    { key: 'date', label: 'When', render: (l) => <div><div style={{ color: '#e2e8f0' }}>{fmtDateTime(l.createdAt)}</div><div className={styles.cellSub}>{timeAgo(l.createdAt)}</div></div> },
    { key: 'action', label: 'What', render: (l) => <AuditBadge action={l.action} /> },
    {
      key: 'summary', label: 'Details', render: (l) => (
        <div style={{ maxWidth: 520 }}>
          <div style={{ color: '#cbd5e1', wordBreak: 'break-word' }}>{l.summary || '—'}</div>
          <AuditChanges changes={l.changes} />
        </div>
      ),
    },
    { key: 'by', label: 'By', render: (l) => <span className={styles.cellSub} style={{ marginTop: 0 }}>{l.actorEmail}</span> },
  ];
  return (
    <>
      <DataTable columns={columns} rows={data?.rows} loading={loading} error={error} emptyIcon="history" emptyTitle="No history yet" />
      <Pagination page={page} pageSize={PAGE_SIZE} total={data?.total || 0} onPageChange={setPage} />
    </>
  );
}

// Agent mode, commission and code, without leaving the agent's page (admins)
function AgentSettingsDrawer({ open, id, agent, maxCommission, onClose, onDone }) {
  const { showToast } = useToast();
  const confirm = useConfirmDialog();
  const [enabled, setEnabled] = useState(agent.enabled);
  const [percent, setPercent] = useState(agent.commissionPercent);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    setEnabled(agent.enabled); setPercent(agent.commissionPercent); setError('');
  }, [open, agent.enabled, agent.commissionPercent]);
  const url = `/api/admin/agents/${id}`;
  const dirty = enabled !== agent.enabled || String(percent) !== String(agent.commissionPercent);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await sendJson(url, { method: 'PATCH', body: { agent: { enabled, commissionPercent: percent } } });
      showToast('Agent settings saved', 'success');
      onDone();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const newCode = async () => {
    const ok = await confirm({ title: 'Give this agent a new code?', message: `${agent.code} stops working straight away, including any links already shared. Users already listed under this agent stay.`, confirmLabel: 'Create new code', danger: true });
    if (!ok) return;
    setBusy(true);
    try {
      await sendJson(url, { method: 'PATCH', body: { action: 'agent-code' } });
      showToast('New code created', 'success');
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Agent settings"
      subtitle={agent.email}
      width={480}
      footer={(
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={save} disabled={busy || !dirty || percent === ''}>
            {busy ? <Icon name="spinner" /> : <Icon name="save" />} Save
          </button>
        </div>
      )}
    >
      <label className={styles.permItem} style={{ marginBottom: 16 }}>
        <input type="checkbox" className={styles.checkbox} checked={enabled} onChange={(e) => setEnabled(e.target.checked)} aria-label="Agent mode" />
        <span><b>Agent mode</b><small>When off, the code stops working and no new commission is earned. Commission already earned stays.</small></span>
      </label>
      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="agent-percent">This agent&apos;s commission (% of each approved deposit)</label>
        <input id="agent-percent" type="number" min="0" max={maxCommission} step="0.01" className={styles.formInput} value={percent} onChange={(e) => setPercent(e.target.value)} />
        <p className={styles.formHint}>Up to {maxCommission}%. A change only affects later deposits.</p>
      </div>
      <div className={styles.formGroup}>
        <span className={styles.formLabel}>Code</span>
        <div className={styles.agentCodeRow} style={{ marginTop: 6 }}>
          <span className={styles.mono}>{agent.code}<CopyButton value={agent.code} label="Copy code" /></span>
          <button className={styles.linkBtn} onClick={newCode} disabled={busy}><Icon name="sync-alt" /> New code</button>
        </div>
      </div>
      <p className={styles.formHint}>Manage payouts and balances directly on this page or from the <Link className={styles.link} href="/admin/agents">Agents list</Link>.</p>
      {error && <p className={styles.inlineError}><Icon name="exclamation-circle" /> {error}</p>}
    </Drawer>
  );
}

function PayDrawer({ open, id, owed, onClose, onDone }) {
  const { showToast } = useToast();
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    setAmount(owed > 0 ? String(owed) : ''); setReference(''); setNote(''); setError('');
  }, [open, owed]);
  const value = Number(amount);
  const tooMuch = amount !== '' && value > owed + 1e-9;
  const pay = async () => {
    setBusy(true);
    setError('');
    try {
      await sendJson(`/api/admin/agents/${id}/payouts`, { body: { amount, reference, note } });
      showToast(`Recorded payout of ${fmtUsdt(value)}`, 'success');
      onDone();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Pay agent"
      subtitle={`Owed right now: ${fmtUsdt(owed)}`}
      width={480}
      footer={(
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={pay} disabled={busy || !(value > 0) || tooMuch || !reference.trim()}>
            {busy ? <Icon name="spinner" /> : <Icon name="check" />} Record payout
          </button>
        </div>
      )}
    >
      <p className={styles.formHint} style={{ marginTop: 0, marginBottom: 16 }}>Send the money first, then record it here. Commission still on hold can&apos;t be paid yet.</p>
      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="pay-amount">Amount paid (USDT)</label>
        <input id="pay-amount" type="number" min="0" step="any" className={styles.formInput} value={amount} onChange={(e) => setAmount(e.target.value)} />
        {tooMuch && <p className={styles.formHint} style={{ color: 'var(--danger)' }}>That&apos;s more than what&apos;s owed.</p>}
      </div>
      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="pay-reference">Bank reference (UTR) or transaction ID</label>
        <input id="pay-reference" className={`${styles.formInput} ${styles.mono}`} maxLength={40} value={reference} onChange={(e) => setReference(e.target.value)} />
      </div>
      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="pay-note">Note (optional)</label>
        <textarea id="pay-note" className={styles.formInput} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      {error && <p className={styles.inlineError}><Icon name="exclamation-circle" /> {error}</p>}
    </Drawer>
  );
}

const TABS = [{ id: 'users', label: 'Users' }, { id: 'commissions', label: 'Commissions' }, { id: 'payouts', label: 'Payouts' }];
const ADMIN_TABS = [...TABS, { id: 'history', label: 'History' }];

// One agent's code, balance, users, commissions and payouts. Used by admins on the agent's page
// and by the agent on their own page (id = "me"), who sees less and can't change anything.
export default function AgentOverview({ id, isAdmin }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabs = isAdmin ? ADMIN_TABS : TABS;
  const tab = tabs.some((t) => t.id === searchParams.get('tab')) ? searchParams.get('tab') : 'users';
  const [version, setVersion] = useState(0);
  const [paying, setPaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const { data, error } = useFetch(`/api/admin/agents/${id}?v=${version}`);
  const [origin, setOrigin] = useState('');
  useEffect(() => { setOrigin(window.location.origin); }, []);

  if (error && !data) return <LoadError message={error} />;
  if (!data) return <div className={styles.sectionCard}><SkeletonLines lines={6} /></div>;

  const { agent, balance, stats, series, holdDays } = data;
  const active = agent.enabled && !agent.disabled;
  const link = `${origin}/login-account?ref=${agent.code}`;
  const refresh = () => setVersion((v) => v + 1);

  return (
    <>
      <section className={styles.agentHeader}>
        <div className={styles.agentCode}>
          <span className={styles.statLabel}>Agent code</span>
          <div className={styles.agentCodeValue}>{agent.code}<CopyButton value={agent.code} label="Copy code" /></div>
        </div>
        <div className={styles.agentLink}>
          <span className={styles.statLabel}>Share link</span>
          <div className={`${styles.mono} ${styles.agentLinkValue}`}><span>{link}</span><CopyButton value={link} label="Copy link" /></div>
        </div>
        <div className={styles.agentFacts}>
          <span className={`${styles.statBadge} ${active ? styles.badgeGreen : styles.badgeRed}`}>
            <Icon name={active ? 'check-circle' : 'ban'} /> {active ? 'Active' : 'Inactive'}
          </span>
          <b>{agent.commissionPercent}% commission</b>
          {isAdmin && <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setPaying(true)} disabled={!(balance.owed > 0)}><Icon name="wallet" /> Pay agent</button>}
          {isAdmin && <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setEditing(true)}><Icon name="sliders-h" /> Edit settings</button>}
        </div>
      </section>
      {!active && (
        <div className={styles.warningBox} style={{ marginBottom: 16 }}>
          <div className={styles.warningItem}><Icon name="exclamation-triangle" /> This code doesn&apos;t accept new users and no new commission is earned. Commission already earned stays.</div>
        </div>
      )}

      <div className={styles.statsGrid}>
        <StatCard label="Owed now" value={compact(balance.owed)} exact={usdtExact(balance.owed)} unit="USDT" icon="wallet" iconClass="iconGreen" note="Ready to be paid" />
        <StatCard label="On hold" value={compact(balance.held)} exact={usdtExact(balance.held)} unit="USDT" icon="hourglass-half" iconClass="iconOrange" note={`Payable ${holdDays} day${holdDays === 1 ? '' : 's'} after each deposit`} />
        <StatCard label="Paid so far" value={compact(balance.paid)} exact={usdtExact(balance.paid)} unit="USDT" icon="check-circle" iconClass="iconBlue" note={`Earned ${compact(balance.earned)} USDT in total`} />
        <StatCard label="Users brought" value={compact(stats.users)} icon="users" iconClass="iconPurple" note={`${compact(stats.volume)} USDT in ${stats.deposits} deposit${stats.deposits === 1 ? '' : 's'}`} />
      </div>

      <div style={{ marginBottom: 16 }}>
        <ChartCard
          title="Commission earned"
          subtitle={`${fmtUsdt(seriesTotal(series, 'earned'))} in the last 12 weeks · per 7 days`}
          table={{
            columns: [
              { label: 'Period', value: bucketTitle },
              { label: 'Commission', align: 'right', value: (row) => fmtUsdt(row.earned) },
            ],
            rows: series,
          }}
        >
          <EarningsChart series={series} />
        </ChartCard>
      </div>

      <StatusTabs tabs={tabs} value={tab} onChange={(next) => router.replace(next === 'users' ? pathname : `${pathname}?tab=${next}`, { scroll: false })} />
      {tab === 'users' && <AgentUsers id={id} isAdmin={isAdmin} />}
      {tab === 'commissions' && <AgentCommissions id={id} isAdmin={isAdmin} onChanged={refresh} />}
      {tab === 'payouts' && <AgentPayouts id={id} version={version} isAdmin={isAdmin} onChanged={refresh} />}
      {tab === 'history' && <AgentHistory id={id} version={version} />}
      {isAdmin && <AgentSettingsDrawer open={editing} id={id} agent={agent} maxCommission={data.maxCommission} onClose={() => setEditing(false)} onDone={refresh} />}
      {isAdmin && <PayDrawer open={paying} id={id} owed={balance.owed} onClose={() => setPaying(false)} onDone={refresh} />}
    </>
  );
}

