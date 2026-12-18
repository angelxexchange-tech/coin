'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon';
import styles from '../admin.module.css';
import { useAdmin } from './AdminContext';
import { useListQuery } from './useListQuery';
import { useToast } from '@/app/components/ToastProvider';
import PageHeader from './PageHeader';
import DataTable, { Pagination } from './DataTable';
import { StatusTabs, SearchInput, DateRange, ExportButton, FilterBar } from './ListControls';
import RequestDrawer, { StatusBadge } from './RequestDrawer';
import CopyButton from './CopyButton';
import Modal from './Modal';
import { userContact } from './userLabel';
import { REJECT_REASONS } from '@/lib/adminConstants';
import { CHANNEL, paymentMethodOf } from '@/lib/transactionChannel';
import { fmtUsdt, fmtInr, payoutText, fmtDateTime, timeAgo, isStale, shortHash, maskAccount } from './format';

const PAGE_SIZE = 20;
const UI_KEYS = ['open', 'intent'];
const DEFAULTS = { status: 'PENDING', q: '', from: '', to: '', page: '1', sort: '', open: '', intent: '' };

const CONFIG = {
  DEPOSIT: {
    title: 'Deposits',
    subtitle: 'Verify crypto deposits on the blockchain, then approve or reject them.',
    icon: 'arrow-circle-down',
    tabs: [['PENDING', 'Pending'], ['SUCCESS', 'Approved'], ['FAILED', 'Rejected'], ['REVERSED', 'Reversed'], ['all', 'All']],
    search: 'Search mobile, name, Txid or ID…',
    bulk: [['approve', 'Approve', 'btnPrimary', 'check'], ['reject', 'Reject', 'btnDanger', 'times']],
  },
  // Both queues below read transaction type SELL; `channel` is what separates them.
  SELL: {
    title: 'Sells',
    subtitle: 'USDT sold for INR. Claim a request, send the money by bank transfer, then mark it paid with the UTR.',
    icon: 'indian-rupee-sign',
    type: 'SELL',
    channel: CHANNEL.BANK,
    tabs: [['PENDING', 'Pending'], ['PROCESSING', 'Processing'], ['SUCCESS', 'Paid'], ['FAILED', 'Rejected'], ['all', 'All']],
    search: 'Search mobile, name, account no, UTR or ID…',
    bulk: [['claim', 'Start processing', 'btnSecondary', 'hand-paper'], ['reject', 'Reject', 'btnDanger', 'times']],
  },
  WITHDRAW: {
    title: 'Withdrawals',
    subtitle: 'USDT sent back to a wallet. Claim a request, send the USDT on-chain, then record the transaction hash.',
    icon: 'arrow-circle-up',
    type: 'SELL',
    channel: CHANNEL.CRYPTO,
    tabs: [['PENDING', 'Pending'], ['PROCESSING', 'Processing'], ['SUCCESS', 'Sent'], ['FAILED', 'Rejected'], ['all', 'All']],
    search: 'Search mobile, name, address, Txid or ID…',
    bulk: [['claim', 'Start processing', 'btnSecondary', 'hand-paper'], ['reject', 'Reject', 'btnDanger', 'times']],
  },
};

export default function RequestQueue({ queue, type: legacyType }) {
  const queueKey = queue || legacyType;
  const config = CONFIG[queueKey];
  const type = config.type || queueKey;
  const isDeposit = queueKey === 'DEPOSIT';
  // A crypto withdrawal pays out in USDT, so there is no INR column or total for it
  const isCryptoQueue = queueKey === 'WITHDRAW';
  const { summary, refreshQueue } = useAdmin();
  const { showToast } = useToast();

  const toQuery = useCallback((p) => ({
    type,
    channel: config.channel || '',
    status: p.status === 'all' ? '' : p.status,
    q: p.q,
    from: p.from,
    to: p.to,
    page: p.page,
    pageSize: PAGE_SIZE,
    // Work queues oldest-first; history newest-first (unless a column sort was chosen)
    sort: p.sort || (['PENDING', 'PROCESSING'].includes(p.status) ? 'createdAt' : '-createdAt'),
    counts: '1',
  }), [type, config.channel]);

  const { params, setParams, data, loading, error, reload, exportUrl } = useListQuery('/api/admin/transactions', DEFAULTS, { toQuery, uiKeys: UI_KEYS });
  const rows = data?.rows || [];
  const effectiveSort = toQuery(params).sort;

  // Reload when the shell's 30-second poll sees the queue change
  const lastCounts = useRef(null);
  useEffect(() => {
    if (!summary) return;
    const key = JSON.stringify(summary.counts);
    if (lastCounts.current && lastCounts.current !== key) reload();
    lastCounts.current = key;
  }, [summary, reload]);

  // Selection is cleared whenever the visible list changes
  const [selected, setSelected] = useState(new Set());
  const listKey = `${params.status}|${params.q}|${params.from}|${params.to}|${params.page}|${params.sort}`;
  useEffect(() => { setSelected(new Set()); }, [listKey]);

  const selectedRows = useMemo(() => rows.filter((r) => selected.has(r._id)), [rows, selected]);
  const totals = selectedRows.reduce((t, r) => ({ usdt: t.usdt + (r.amount || 0), inr: t.inr + (r.inrAmount || 0) }), { usdt: 0, inr: 0 });

  const counts = data?.statusCounts || {};
  const allCount = Object.values(counts).reduce((a, b) => a + b, 0);
  const tabs = config.tabs.map(([id, label]) => ({ id, label, count: id === 'all' ? allCount : counts[id] || 0 }));

  const openRequest = (id, intent = '') => setParams({ open: id, intent }, { resetPage: false });
  const onChanged = () => reload();

  // ── Keyboard: J/K move, Enter opens, A approves or pays, R rejects, X selects ──
  // A and R only open the panel at that step; nothing happens to the request without confirming there.
  const [focusIndex, setFocusIndex] = useState(-1);
  useEffect(() => { setFocusIndex(-1); }, [listKey]);
  const focusedRow = rows[focusIndex];
  useEffect(() => {
    if (focusIndex >= 0) document.querySelector('[data-row-focus]')?.scrollIntoView({ block: 'nearest' });
  }, [focusIndex]);

  // ── Bulk actions ──
  const [bulk, setBulk] = useState(null); // { action, reason, note, running, result }
  const runBulk = async () => {
    const reason = bulk.reason === '__other' ? (bulk.customReason || '').trim() : bulk.reason;
    setBulk((b) => ({ ...b, running: true }));
    try {
      const res = await fetch('/api/admin/requests/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [...selected], action: bulk.action, reason, note: (bulk.note || '').trim() }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Bulk action failed');
      if (body.failed === 0) {
        showToast(`${body.succeeded} request${body.succeeded > 1 ? 's' : ''} updated`, 'success');
        setBulk(null);
      } else {
        // Keep the dialog open to show what didn't go through
        setBulk((b) => ({ ...b, running: false, result: body }));
      }
      setSelected(new Set());
      reload();
      refreshQueue?.();
    } catch (err) {
      showToast(err.message, 'error');
      setBulk((b) => ({ ...b, running: false }));
    }
  };

  const columns = [
    {
      key: 'user', label: 'User', render: (r) => (
        <div>
          <div style={{ fontWeight: 600, color: '#f1f5f9' }}>
            {r.user?.fullName || 'Unnamed user'}
            {r.user?.status === 'SUSPENDED' && <span className={`${styles.statBadge} ${styles.badgeRed}`} style={{ marginLeft: 6 }}>Suspended</span>}
          </div>
          <div className={styles.cellSub}>{userContact(r.user)}</div>
        </div>
      ),
    },
    {
      key: 'amount', label: 'Amount', sortKey: 'amount', render: (r) => (
        <div>
          <div style={{ fontWeight: 700, color: '#ffffff' }}>{fmtUsdt(r.amount)}</div>
          {!isDeposit && !isCryptoQueue && <div className={styles.cellSub}>{payoutText(r)}</div>}
          {isCryptoQueue && <div className={styles.cellSub}>{r.fee > 0 ? `Net ${fmtUsdt(r.netAmount ?? r.amount - r.fee)} after ${fmtUsdt(r.fee)} fee` : 'No fee'}</div>}
        </div>
      ),
    },
    isDeposit
      ? {
        key: 'txid', label: 'Network · Txid', render: (r) => (
          <div>
            <span className={`${styles.statBadge} ${styles.badgeBlue}`}>{r.network || '—'}</span>
            <div className={`${styles.cellSub} ${styles.mono}`} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {shortHash(r.txnId)} <CopyButton value={r.txnId} label="Copy Txid" />
            </div>
          </div>
        ),
      }
      : isCryptoQueue
        ? {
          key: 'wallet', label: 'Network · Address', render: (r) => (
            <div>
              <span className={`${styles.statBadge} ${styles.badgeBlue}`}>{r.network || '—'}</span>
              <div className={`${styles.cellSub} ${styles.mono}`} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {shortHash(r.address)} {r.address && <CopyButton value={r.address} label="Copy wallet address" />}
              </div>
            </div>
          ),
        }
        : {
          key: 'bank', label: 'Bank', render: (r) => {
            const method = paymentMethodOf(r);
            return (
              <div>
                <div style={{ color: '#e2e8f0' }}>{r.bankDetails?.bankName || '—'}</div>
                <div className={`${styles.cellSub} ${styles.mono}`}>
                  {maskAccount(r.bankDetails?.accountNo)}{method ? ` · ${method}` : ''}
                </div>
              </div>
            );
          },
        },
    {
      key: 'createdAt', label: 'Submitted', sortKey: 'createdAt', render: (r) => (
        <div>
          <div style={{ color: '#e2e8f0' }}>{fmtDateTime(r.createdAt)}</div>
          <div className={styles.cellSub} style={['PENDING', 'PROCESSING'].includes(r.status) && isStale(r.createdAt) ? { color: 'var(--warning)', fontWeight: 600 } : undefined}>
            {['PENDING', 'PROCESSING'].includes(r.status) && isStale(r.createdAt) && <Icon name="clock" style={{ marginRight: 4 }} />}
            {timeAgo(r.createdAt)}
          </div>
        </div>
      ),
    },
    {
      key: 'status', label: 'Status', render: (r) => (
        <div>
          <StatusBadge status={r.status} tx={r} />
          {r.status === 'PROCESSING' && r.claimedBy?.email && <div className={styles.cellSub}>by {r.claimedBy.email}</div>}
          {['SUCCESS', 'FAILED'].includes(r.status) && r.processedBy?.email && <div className={styles.cellSub}>by {r.processedBy.email}</div>}
        </div>
      ),
    },
    {
      key: 'actions', label: '', align: 'right', render: (r) => (
        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
          {['PENDING', 'PROCESSING'].includes(r.status) && (
            <>
              <button className={`${styles.iconBtn} ${styles.iconBtnGreen}`} title={isDeposit ? 'Approve' : isCryptoQueue ? 'Mark as sent' : 'Mark as paid'} onClick={() => openRequest(r._id, isDeposit ? 'approve' : 'pay')}>
                <Icon name="check" />
              </button>
              <button className={`${styles.iconBtn} ${styles.iconBtnRed}`} title="Reject" onClick={() => openRequest(r._id, 'reject')}>
                <Icon name="times" />
              </button>
            </>
          )}
          <button className={`${styles.iconBtn} ${styles.iconBtnBlue}`} title="Review" onClick={() => openRequest(r._id)}>
            <Icon name="eye" />
          </button>
        </div>
      ),
    },
  ];

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || params.open || bulk) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable], [role="dialog"], [cmdk-root]')) return;
      const key = e.key.toLowerCase();
      if (key === 'j' || key === 'k') {
        e.preventDefault();
        setFocusIndex((i) => Math.max(0, Math.min(rows.length - 1, key === 'j' ? i + 1 : i - 1)));
        return;
      }
      if (!focusedRow) return;
      const isOpen = ['PENDING', 'PROCESSING'].includes(focusedRow.status);
      if (key === 'enter' && !e.target.closest?.('button, a')) openRequest(focusedRow._id);
      else if (key === 'a' && isOpen) openRequest(focusedRow._id, isDeposit ? 'approve' : 'pay');
      else if (key === 'r' && isOpen) openRequest(focusedRow._id, 'reject');
      else if (key === 'x' && isOpen) {
        setSelected((current) => {
          const next = new Set(current);
          if (next.has(focusedRow._id)) next.delete(focusedRow._id); else next.add(focusedRow._id);
          return next;
        });
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const bulkReasons = REJECT_REASONS[queueKey] || REJECT_REASONS.SELL;
  const bulkReason = bulk?.reason === '__other' ? (bulk.customReason || '').trim() : bulk?.reason;

  return (
    <>
      <PageHeader
        title={config.title}
        subtitle={config.subtitle}
        icon={config.icon}
        actions={<>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => { reload(); refreshQueue?.(); }} title="Refresh">
            <Icon name="sync-alt" spin={loading} />
          </button>
          <ExportButton href={exportUrl} />
        </>}
      />

      <StatusTabs tabs={tabs} value={params.status} onChange={(status) => setParams({ status, sort: '' })} />

      <FilterBar>
        <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder={config.search} />
        <DateRange from={params.from} to={params.to} onChange={({ from, to }) => setParams({ from, to })} />
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        emptyIcon={params.status === 'PENDING' ? 'check-circle' : 'inbox'}
        emptyTitle={params.status === 'PENDING' && !params.q ? 'All caught up' : 'No requests found'}
        emptyDesc={params.status === 'PENDING' && !params.q ? 'There are no pending requests right now.' : 'Try a different tab, search or date range.'}
        onRowClick={(r) => openRequest(r._id)}
        activeKey={params.open}
        focusKey={focusedRow?._id}
        sort={effectiveSort}
        onSortChange={(sort) => setParams({ sort })}
        selected={selected}
        onSelectionChange={setSelected}
        isSelectable={(r) => r.status === 'PENDING' || (!isDeposit && r.status === 'PROCESSING')}
      />
      <Pagination page={params.page} pageSize={PAGE_SIZE} total={data?.total || 0} onPageChange={(page) => setParams({ page }, { resetPage: false })} />
      <p className={styles.shortcutHint} aria-label="Keyboard shortcuts">
        <kbd>J</kbd> <kbd>K</kbd> move <kbd>Enter</kbd> open <kbd>A</kbd> {isDeposit ? 'approve' : isCryptoQueue ? 'mark sent' : 'pay'} <kbd>R</kbd> reject <kbd>X</kbd> select
      </p>

      {selected.size > 0 && (
        <div className={styles.bulkBar}>
          <span>
            <b>{selected.size}</b> selected · {fmtUsdt(totals.usdt)}{!isDeposit && !isCryptoQueue && ` · ${fmtInr(totals.inr)}`}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setSelected(new Set())}>Clear</button>
            {config.bulk
              // "Start processing" only applies to pending rows
              .filter(([action]) => action !== 'claim' || selectedRows.every((r) => r.status === 'PENDING'))
              .map(([action, label, tone, icon]) => (
                <button key={action} className={`${styles.btn} ${styles[tone]}`} onClick={() => setBulk({ action, reason: '', note: '' })}>
                  <Icon name={icon} /> {label}
                </button>
              ))}
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(bulk)}
        onClose={() => !bulk?.running && setBulk(null)}
        title={bulk?.result ? 'Some requests were not updated' : `${CONFIG[type].bulk.find(([a]) => a === bulk?.action)?.[1] || ''}: ${selected.size || bulk?.result?.results.length || 0} request${selected.size === 1 ? '' : 's'}`}
        footer={bulk?.result ? (
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setBulk(null)}>Done</button>
        ) : (
          <>
            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setBulk(null)} disabled={bulk?.running}>Cancel</button>
            <button
              className={`${styles.btn} ${styles[bulk?.action === 'reject' ? 'btnDanger' : 'btnPrimary']}`}
              onClick={runBulk}
              disabled={bulk?.running || (bulk?.action === 'reject' && !bulkReason)}
            >
              {bulk?.running && <Icon name="spinner" />} Confirm
            </button>
          </>
        )}
      >
        {bulk?.result ? (
          <div>
            <p style={{ marginTop: 0, color: '#cbd5e1' }}>{bulk.result.succeeded} updated, {bulk.result.failed} not updated:</p>
            {bulk.result.results.filter((r) => !r.ok).map((r) => (
              <div key={r.id} className={styles.warningItem} style={{ marginBottom: 6 }}>
                <Icon name="exclamation-triangle" /> <span className={styles.mono}>#{r.id.slice(-8)}</span>: {r.error}
              </div>
            ))}
          </div>
        ) : bulk && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className={styles.miniStats} style={{ gridTemplateColumns: isDeposit || isCryptoQueue ? '1fr 1fr' : '1fr 1fr 1fr' }}>
              <div><span>Requests</span><b>{selected.size}</b></div>
              <div><span>Total USDT</span><b>{fmtUsdt(totals.usdt)}</b></div>
              {!isDeposit && !isCryptoQueue && <div><span>Total INR</span><b>{fmtInr(totals.inr)}</b></div>}
            </div>
            {bulk.action === 'approve' && <p className={styles.formHint} style={{ margin: 0 }}>Each deposit is credited to its user. Only continue if you've verified every transfer on the blockchain.</p>}
            {bulk.action === 'claim' && <p className={styles.formHint} style={{ margin: 0 }}>The USDT for each request is locked and the requests move to Processing under your name.</p>}
            {bulk.action === 'reject' && (
              <>
                <label className={styles.formLabel} style={{ marginBottom: 0 }}>Reason (shown to the users)</label>
                <select className={styles.filterSelect} style={{ width: '100%' }} value={bulk.reason} onChange={(e) => setBulk((b) => ({ ...b, reason: e.target.value }))}>
                  <option value="">Choose a reason…</option>
                  {bulkReasons.map((r) => <option key={r} value={r}>{r}</option>)}
                  <option value="__other">Other…</option>
                </select>
                {bulk.reason === '__other' && (
                  <input className={styles.input} value={bulk.customReason || ''} onChange={(e) => setBulk((b) => ({ ...b, customReason: e.target.value }))} placeholder="Describe the reason" maxLength={200} />
                )}
                <textarea className={styles.input} rows={2} style={{ minHeight: 0 }} value={bulk.note} onChange={(e) => setBulk((b) => ({ ...b, note: e.target.value }))} placeholder="Extra note (optional)" maxLength={300} />
              </>
            )}
          </div>
        )}
      </Modal>

      {params.open && (
        <RequestDrawer
          id={params.open}
          intent={params.intent}
          onClose={() => setParams({ open: '', intent: '' }, { resetPage: false })}
          onChanged={onChanged}
        />
      )}
    </>
  );
}
