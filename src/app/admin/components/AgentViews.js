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
import { ConfirmFields } from './SecurityCards';
import AgentWithdrawalDrawer, { WithdrawalStatusBadge } from './AgentWithdrawalDrawer';
import { useToast } from '@/app/components/ToastProvider';
import { UTR_PATTERN } from '@/lib/adminConstants';
import { isValidAnyTxid, normalizeTxid } from '@/lib/transactionChannel';
import { effectiveRate, inrPayout } from '@/lib/rates';
import { compact, fmtDateTime, fmtInr, fmtUsdt, maskAccount, shortHash, timeAgo } from './format';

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

function AgentWithdrawals({ id, version, isAdmin, onChanged }) {
  const { showToast } = useToast();
  const confirm = useConfirmDialog();
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const { data, loading, error } = useFetch(`/api/admin/agents/${id}/withdrawals?page=${page}&v=${version}`);

  const cancel = async (w) => {
    const ok = await confirm({
      title: `Cancel withdrawal ${w.requestId}?`,
      message: `The reserved ${fmtUsdt(w.amount)} will immediately return to your available balance.`,
      confirmLabel: 'Cancel withdrawal',
      danger: true,
    });
    if (!ok) return;
    setBusyId(w._id);
    try {
      await sendJson(`/api/admin/agents/me/withdrawals/${w._id}/cancel`, { method: 'POST' });
      showToast('Withdrawal cancelled and balance restored', 'success');
      onChanged();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    {
      key: 'date', label: 'Requested', render: (w) => (
        <div>
          <div style={{ color: '#e2e8f0' }}>{fmtDateTime(w.createdAt)}</div>
          <div className={`${styles.cellSub} ${styles.mono}`}>{w.requestId} · {timeAgo(w.createdAt)}</div>
        </div>
      ),
    },
    {
      key: 'amount', label: 'Amount', render: (w) => (
        <div>
          <div style={{ color: ['FAILED', 'CANCELLED', 'VOIDED'].includes(w.status) ? '#94a3b8' : '#f1f5f9', fontWeight: 700 }}>
            {fmtUsdt(w.amount)}
          </div>
          {w.channel === 'BANK' && w.inrAmount != null && <div className={styles.cellSub}>{fmtInr(w.inrAmount)}</div>}
        </div>
      ),
    },
    {
      key: 'destination', label: 'Destination', render: (w) => (w.channel === 'CRYPTO' ? (
        <div>
          <div style={{ color: '#e2e8f0', fontWeight: 600 }}>{w.network}</div>
          <div className={`${styles.cellSub} ${styles.mono}`}>{shortHash(w.address)}</div>
        </div>
      ) : (
        <div>
          <div style={{ color: '#e2e8f0', fontWeight: 600 }}>{w.bankDetails?.bankName || 'Bank'}</div>
          <div className={`${styles.cellSub} ${styles.mono}`}>{maskAccount(w.bankDetails?.accountNo)} · {w.bankDetails?.ifsc}</div>
        </div>
      )),
    },
    {
      key: 'status', label: 'Status', render: (w) => (
        <div>
          <WithdrawalStatusBadge status={w.status} />
          {w.rejectionReason && <div className={styles.cellSub}>{w.rejectionReason}</div>}
          {w.payoutRef && (
            <div className={`${styles.cellSub} ${styles.mono}`}>
              Ref {shortHash(w.payoutRef)} <CopyButton value={w.payoutRef} label="Copy reference" />
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'actions', label: '', align: 'right', render: (w) => {
        if (!isAdmin && w.status === 'PENDING') {
          return (
            <button
              className={`${styles.btn} ${styles.btnSecondary}`}
              disabled={busyId === w._id}
              onClick={(e) => { e.stopPropagation(); cancel(w); }}
            >
              {busyId === w._id ? <Icon name="spinner" /> : <Icon name="times" />} Cancel
            </button>
          );
        }
        if (isAdmin) {
          return (
            <button
              className={`${styles.btn} ${styles.btnSecondary}`}
              onClick={(e) => { e.stopPropagation(); setOpenId(w._id); }}
            >
              <Icon name="eye" /> Review
            </button>
          );
        }
        return null;
      },
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        rows={data?.rows}
        loading={loading}
        error={error}
        onRowClick={isAdmin ? (w) => setOpenId(w._id) : undefined}
        emptyIcon="wallet"
        emptyTitle="No withdrawal requests yet"
        emptyDesc={isAdmin ? 'Withdrawal requests submitted by this agent appear here.' : 'Use Request withdrawal above to withdraw your available commission.'}
      />
      <Pagination page={page} pageSize={PAGE_SIZE} total={data?.total || 0} onPageChange={setPage} />
      {isAdmin && <AgentWithdrawalDrawer id={openId} onClose={() => setOpenId(null)} onChanged={onChanged} />}
    </>
  );
}

function WithdrawDrawer({ open, agent, available, withdrawMin, withdrawMax, rate, rateTiers, onClose, onDone }) {
  const { showToast } = useToast();
  const security = useFetch(open ? '/api/admin/security' : null);
  const saved = agent?.payoutDestination;
  const [channel, setChannel] = useState('CRYPTO');
  const [network, setNetwork] = useState('TRC20');
  const [address, setAddress] = useState('');
  const [payeeName, setPayeeName] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [bankName, setBankName] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saveDestination, setSaveDestination] = useState(true);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setChannel(saved?.channel || 'CRYPTO');
    setNetwork(saved?.network || 'TRC20');
    setAddress(saved?.address || '');
    setPayeeName(saved?.bankDetails?.payeeName || '');
    setAccountNo(saved?.bankDetails?.accountNo || '');
    setBankName(saved?.bankDetails?.bankName || '');
    setIfsc(saved?.bankDetails?.ifsc || '');
    const initialMax = withdrawMax > 0 ? Math.min(available, withdrawMax) : available;
    setAmount(initialMax > 0 ? String(initialMax) : '');
    setNote('');
    setPassword('');
    setCode('');
    setError('');
  }, [open, available, withdrawMax, saved]);

  const value = Number(amount);
  const tooLittle = amount !== '' && withdrawMin > 0 && value < withdrawMin;
  const overMax = amount !== '' && withdrawMax > 0 && value > withdrawMax;
  const tooMuch = amount !== '' && value > available + 1e-9;
  const validAmount = Number.isFinite(value) && value > 0 && !tooLittle && !overMax && !tooMuch;
  const validCrypto = channel === 'CRYPTO' && Boolean(address.trim());
  const validBank = channel === 'BANK' && Boolean(payeeName.trim() && accountNo.trim() && bankName.trim() && ifsc.trim());
  const twoFactorOn = Boolean(security.data?.twoFactor?.enabled);
  const canSubmit = !busy && validAmount && (validCrypto || validBank) && Boolean(password) && (!twoFactorOn || Boolean(code.trim()));

  const maxAllowed = withdrawMax > 0 ? Math.min(available, withdrawMax) : available;
  const quoteSettings = { rate, rateTiers };
  const quotedInr = channel === 'BANK' && value > 0 ? inrPayout(value, quoteSettings) : 0;
  const quotedRate = channel === 'BANK' && value > 0 ? effectiveRate(value, quoteSettings) : rate;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await sendJson('/api/admin/agents/me/withdrawals', {
        body: {
          amount: value,
          channel,
          ...(channel === 'CRYPTO'
            ? { network, address: address.trim() }
            : { bankDetails: { payeeName: payeeName.trim(), accountNo: accountNo.trim(), bankName: bankName.trim(), ifsc: ifsc.trim() } }),
          note: note.trim(),
          saveDestination,
          confirm: { password, code },
        },
      });
      showToast(`Withdrawal request for ${fmtUsdt(value)} submitted`, 'success');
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
      title="Request withdrawal"
      subtitle={`Available now: ${fmtUsdt(available)}`}
      width={500}
      footer={(
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={submit} disabled={!canSubmit}>
            {busy ? <Icon name="spinner" /> : <Icon name="check" />} Submit request
          </button>
        </div>
      )}
    >
      <p className={styles.formHint} style={{ marginTop: 0, marginBottom: 14 }}>
        Only settled commissions past the hold period can be withdrawn. Submitted funds stay reserved while an admin processes your payout.
      </p>

      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="wd-amount">Amount (USDT)</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            id="wd-amount"
            type="number"
            min="0"
            step="any"
            className={styles.formInput}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <button
            type="button"
            className={`${styles.btn} ${styles.btnSecondary}`}
            onClick={() => setAmount(maxAllowed > 0 ? String(maxAllowed) : '0')}
            disabled={!(maxAllowed > 0)}
          >
            Max
          </button>
        </div>
        <p className={styles.formHint}>
          {withdrawMin > 0 ? `Min: ${fmtUsdt(withdrawMin)}` : 'No minimum'}
          {withdrawMax > 0 ? ` · Max: ${fmtUsdt(withdrawMax)}` : ''}
        </p>
        {tooMuch && <p className={styles.formHint} style={{ color: 'var(--danger)' }}>Exceeds your available balance.</p>}
        {tooLittle && <p className={styles.formHint} style={{ color: 'var(--danger)' }}>Minimum withdrawal is {fmtUsdt(withdrawMin)}.</p>}
        {overMax && <p className={styles.formHint} style={{ color: 'var(--danger)' }}>Maximum withdrawal is {fmtUsdt(withdrawMax)}.</p>}
      </div>

      <div className={styles.formGroup}>
        <span className={styles.formLabel}>Withdrawal method</span>
        <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
          <button
            type="button"
            className={`${styles.btn} ${channel === 'CRYPTO' ? styles.btnPrimary : styles.btnSecondary}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => setChannel('CRYPTO')}
          >
            <Icon name="coins" /> USDT Wallet
          </button>
          <button
            type="button"
            className={`${styles.btn} ${channel === 'BANK' ? styles.btnPrimary : styles.btnSecondary}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => setChannel('BANK')}
          >
            <Icon name="university" /> Bank Transfer (INR)
          </button>
        </div>
      </div>

      {channel === 'CRYPTO' ? (
        <>
          <div className={styles.formGroup}>
            <label className={styles.formLabel} htmlFor="wd-network">Network</label>
            <select id="wd-network" className={styles.filterSelect} style={{ width: '100%' }} value={network} onChange={(e) => setNetwork(e.target.value)}>
              <option value="TRC20">TRC20 (Tron)</option>
              <option value="ERC20">ERC20 (Ethereum)</option>
            </select>
          </div>
          <div className={styles.formGroup}>
            <label className={styles.formLabel} htmlFor="wd-address">Wallet address ({network})</label>
            <input
              id="wd-address"
              className={`${styles.formInput} ${styles.mono}`}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={network === 'TRC20' ? 'T...' : '0x...'}
            />
          </div>
        </>
      ) : (
        <>
          {quotedInr > 0 && (
            <div className={styles.infoCard} style={{ marginBottom: 14 }}>
              <Icon name="indian-rupee-sign" style={{ color: 'var(--success)' }} />
              <span>Estimated payout: <b>{fmtInr(quotedInr)}</b> at {fmtInr(quotedRate)}/USDT</span>
            </div>
          )}
          <div className={styles.formGroup}>
            <label className={styles.formLabel} htmlFor="wd-payee">Account holder name</label>
            <input id="wd-payee" className={styles.formInput} value={payeeName} onChange={(e) => setPayeeName(e.target.value)} />
          </div>
          <div className={styles.formGroup}>
            <label className={styles.formLabel} htmlFor="wd-account">Account number</label>
            <input id="wd-account" className={`${styles.formInput} ${styles.mono}`} value={accountNo} onChange={(e) => setAccountNo(e.target.value)} />
          </div>
          <div className={styles.twoCol}>
            <div className={styles.formGroup}>
              <label className={styles.formLabel} htmlFor="wd-bank">Bank name</label>
              <input id="wd-bank" className={styles.formInput} value={bankName} onChange={(e) => setBankName(e.target.value)} />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.formLabel} htmlFor="wd-ifsc">IFSC</label>
              <input id="wd-ifsc" className={`${styles.formInput} ${styles.mono}`} value={ifsc} onChange={(e) => setIfsc(e.target.value.toUpperCase())} placeholder="e.g. SBIN0001234" />
            </div>
          </div>
        </>
      )}

      <label className={styles.permItem} style={{ marginBottom: 14 }}>
        <input type="checkbox" className={styles.checkbox} checked={saveDestination} onChange={(e) => setSaveDestination(e.target.checked)} />
        <span><b>Save payout details</b><small>Pre-fill this wallet or bank account next time you withdraw.</small></span>
      </label>

      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="wd-note">Note (optional)</label>
        <textarea id="wd-note" className={styles.formInput} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>

      <ConfirmFields idPrefix="agent-wd" password={password} onPassword={setPassword} code={code} onCode={setCode} withCode={twoFactorOn} />

      {error && <p className={styles.inlineError}><Icon name="exclamation-circle" /> {error}</p>}
    </Drawer>
  );
}

function PayDrawer({ open, id, available, reserved, onClose, onDone }) {
  const { showToast } = useToast();
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    setAmount(available > 0 ? String(available) : ''); setReference(''); setNote(''); setError('');
  }, [open, available]);
  const value = Number(amount);
  const tooMuch = amount !== '' && value > available + 1e-9;
  const lowerHex = normalizeTxid(reference);
  const cleanRef = isValidAnyTxid(lowerHex) ? lowerHex : reference.replace(/\s/g, '').toUpperCase();
  const refOk = UTR_PATTERN.test(cleanRef) || isValidAnyTxid(cleanRef);
  const pay = async () => {
    setBusy(true);
    setError('');
    try {
      await sendJson(`/api/admin/agents/${id}/payouts`, { body: { amount, reference: cleanRef, note } });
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
      subtitle={`Available right now: ${fmtUsdt(available)}`}
      width={480}
      footer={(
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={pay} disabled={busy || !(value > 0) || tooMuch || !refOk}>
            {busy ? <Icon name="spinner" /> : <Icon name="check" />} Record payout
          </button>
        </div>
      )}
    >
      <p className={styles.formHint} style={{ marginTop: 0, marginBottom: 16 }}>
        Send the money first, then record it here. Commission still on hold can&apos;t be paid yet.
        {reserved > 0 && ` (${fmtUsdt(reserved)} is reserved by open withdrawal requests — process those in the Withdrawals tab.)`}
      </p>
      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="pay-amount">Amount paid (USDT)</label>
        <input id="pay-amount" type="number" min="0" step="any" className={styles.formInput} value={amount} onChange={(e) => setAmount(e.target.value)} />
        {tooMuch && <p className={styles.formHint} style={{ color: 'var(--danger)' }}>That&apos;s more than what&apos;s available.</p>}
      </div>
      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="pay-reference">Bank reference (UTR) or transaction hash</label>
        <input id="pay-reference" className={`${styles.formInput} ${styles.mono}`} maxLength={140} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UTR or TRC20/ERC20 Txid" />
      </div>
      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="pay-note">Note (optional)</label>
        <textarea id="pay-note" className={styles.formInput} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      {error && <p className={styles.inlineError}><Icon name="exclamation-circle" /> {error}</p>}
    </Drawer>
  );
}

const TABS = [
  { id: 'users', label: 'Users' },
  { id: 'commissions', label: 'Commissions' },
  { id: 'withdrawals', label: 'Withdrawals' },
  { id: 'payouts', label: 'Payouts' },
];
const ADMIN_TABS = [...TABS, { id: 'history', label: 'History' }];

// One agent's code, balance, users, commissions, withdrawals and payouts. Used by admins on the
// agent's page and by the agent on their own page (id = "me"), who sees less and can't edit settings.
export default function AgentOverview({ id, isAdmin }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabs = isAdmin ? ADMIN_TABS : TABS;
  const tab = tabs.some((t) => t.id === searchParams.get('tab')) ? searchParams.get('tab') : 'users';
  const [version, setVersion] = useState(0);
  const [paying, setPaying] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [editing, setEditing] = useState(false);
  const { data, error } = useFetch(`/api/admin/agents/${id}?v=${version}`);
  const [origin, setOrigin] = useState('');
  useEffect(() => { setOrigin(window.location.origin); }, []);

  if (error && !data) return <LoadError message={error} />;
  if (!data) return <div className={styles.sectionCard}><SkeletonLines lines={6} /></div>;

  const { agent, balance, stats, series, holdDays, withdrawMin = 10, withdrawMax = 0, rate = 0, rateTiers = [] } = data;
  const available = balance.available ?? balance.owed;
  const reserved = balance.reserved || 0;
  const active = agent.enabled && !agent.disabled;
  const link = `${origin}/login-account?ref=${agent.code}`;
  const refresh = () => setVersion((v) => v + 1);
  const canWithdraw = available > 0 && (withdrawMin <= 0 || available >= withdrawMin);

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
          {!isAdmin && (
            <button
              className={`${styles.btn} ${styles.btnPrimary}`}
              onClick={() => setWithdrawing(true)}
              disabled={!canWithdraw}
              title={!canWithdraw && withdrawMin > 0 && available > 0 && available < withdrawMin ? `Minimum withdrawal is ${fmtUsdt(withdrawMin)}` : undefined}
            >
              <Icon name="wallet" /> Request withdrawal
            </button>
          )}
          {isAdmin && <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setPaying(true)} disabled={!(available > 0)}><Icon name="wallet" /> Pay agent</button>}
          {isAdmin && <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setEditing(true)}><Icon name="sliders-h" /> Edit settings</button>}
        </div>
      </section>
      {!active && (
        <div className={styles.warningBox} style={{ marginBottom: 16 }}>
          <div className={styles.warningItem}><Icon name="exclamation-triangle" /> This code doesn&apos;t accept new users and no new commission is earned. Commission already earned stays and can still be withdrawn.</div>
        </div>
      )}
      {!isAdmin && available > 0 && withdrawMin > 0 && available < withdrawMin && (
        <div className={styles.infoCard} style={{ marginBottom: 16 }}>
          <Icon name="info-circle" style={{ color: 'var(--info)' }} />
          <span>You need at least <b>{fmtUsdt(withdrawMin)}</b> available to request a withdrawal (currently {fmtUsdt(available)}).</span>
        </div>
      )}

      <div className={styles.statsGrid}>
        <StatCard
          label="Available to withdraw"
          value={compact(available)}
          exact={usdtExact(available)}
          unit="USDT"
          icon="wallet"
          iconClass="iconGreen"
          note={reserved > 0 ? `${fmtUsdt(reserved)} reserved in open requests` : 'Ready to withdraw or pay'}
        />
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
      {tab === 'withdrawals' && <AgentWithdrawals id={id} version={version} isAdmin={isAdmin} onChanged={refresh} />}
      {tab === 'payouts' && <AgentPayouts id={id} version={version} isAdmin={isAdmin} onChanged={refresh} />}
      {tab === 'history' && <AgentHistory id={id} version={version} />}
      {isAdmin && <AgentSettingsDrawer open={editing} id={id} agent={agent} maxCommission={data.maxCommission} onClose={() => setEditing(false)} onDone={refresh} />}
      {isAdmin && <PayDrawer open={paying} id={id} available={available} reserved={reserved} onClose={() => setPaying(false)} onDone={refresh} />}
      {!isAdmin && (
        <WithdrawDrawer
          open={withdrawing}
          agent={agent}
          available={available}
          withdrawMin={withdrawMin}
          withdrawMax={withdrawMax}
          rate={rate}
          rateTiers={rateTiers}
          onClose={() => setWithdrawing(false)}
          onDone={refresh}
        />
      )}
    </>
  );
}

