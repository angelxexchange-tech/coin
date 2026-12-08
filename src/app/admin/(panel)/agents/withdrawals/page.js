'use client';
import { useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import styles from '../../../admin.module.css';
import Icon from '../../../components/Icon';
import CopyButton from '../../../components/CopyButton';
import PageHeader from '../../../components/PageHeader';
import DataTable, { Pagination } from '../../../components/DataTable';
import { DateRange, ExportButton, FilterBar, FilterSelect, SearchInput, StatusTabs } from '../../../components/ListControls';
import AgentWithdrawalDrawer, { WithdrawalStatusBadge } from '../../../components/AgentWithdrawalDrawer';
import { useAdmin } from '../../../components/AdminContext';
import { useFetch } from '../../../components/useFetch';
import { useListQuery } from '../../../components/useListQuery';
import { fmtDateTime, fmtInr, fmtUsdt, isStale, maskAccount, shortHash, timeAgo } from '../../../components/format';

const PAGE_SIZE = 20;
const UI_KEYS = ['open'];
const DEFAULTS = { status: 'PENDING', agent: '', channel: '', q: '', from: '', to: '', page: '1', sort: '', open: '' };
const TABS = [
  ['PENDING', 'Pending'],
  ['PROCESSING', 'Processing'],
  ['PAID', 'Paid'],
  ['FAILED', 'Rejected'],
  ['CANCELLED', 'Cancelled'],
  ['VOIDED', 'Voided'],
  ['all', 'All'],
];
const CHANNEL_OPTIONS = [
  { value: '', label: 'All methods' },
  { value: 'CRYPTO', label: 'Crypto (USDT)' },
  { value: 'BANK', label: 'Bank (INR)' },
];

export default function AgentWithdrawalsPage() {
  const { summary } = useAdmin();
  const { data: agents } = useFetch('/api/admin/agents');
  const agentOptions = [{ value: '', label: 'All agents' }, ...(agents?.rows || []).map((a) => ({ value: a._id, label: a.email }))];

  const toQuery = useCallback((p) => ({
    status: p.status === 'all' ? '' : p.status,
    agent: p.agent,
    channel: p.channel,
    q: p.q,
    from: p.from,
    to: p.to,
    page: p.page,
    pageSize: PAGE_SIZE,
    sort: p.sort || (['PENDING', 'PROCESSING'].includes(p.status) ? 'createdAt' : '-createdAt'),
    counts: '1',
  }), []);

  const { params, setParams, data, loading, error, reload, exportUrl } = useListQuery('/api/admin/agents/withdrawals', DEFAULTS, { toQuery, uiKeys: UI_KEYS });
  const rows = data?.rows || [];
  const counts = data?.statusCounts || {};
  const totalAll = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const effectiveSort = toQuery(params).sort;

  // Reload when the shell's 30-second poll sees open agent withdrawals change
  const lastCount = useRef(null);
  useEffect(() => {
    const cur = summary?.counts?.agentWithdrawals;
    if (cur === undefined) return;
    if (lastCount.current !== null && lastCount.current !== cur) reload();
    lastCount.current = cur;
  }, [summary?.counts?.agentWithdrawals, reload]);

  const tabs = TABS.map(([id, label]) => ({
    id,
    label,
    count: id === 'all' ? (data ? totalAll : null) : counts[id],
  }));

  const columns = [
    {
      key: 'agent', label: 'Agent', render: (w) => (w.agent ? (
        <div>
          <div style={{ color: '#f1f5f9', fontWeight: 600 }}>{w.agent.email}</div>
          <div className={`${styles.cellSub} ${styles.mono}`}>{w.requestId} · {w.agent.code}</div>
        </div>
      ) : (
        <div>
          <div style={{ color: '#94a3b8' }}>Deleted agent</div>
          <div className={`${styles.cellSub} ${styles.mono}`}>{w.requestId}</div>
        </div>
      )),
    },
    {
      key: 'amount', label: 'Amount', sortKey: 'amount', render: (w) => (
        <div>
          <div style={{ color: '#f1f5f9', fontWeight: 700 }}>{fmtUsdt(w.amount)}</div>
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
          {w.payoutRef && (
            <div className={`${styles.cellSub} ${styles.mono}`}>
              {shortHash(w.payoutRef)} <CopyButton value={w.payoutRef} label="Copy reference" />
            </div>
          )}
          {w.rejectionReason && <div className={styles.cellSub}>{w.rejectionReason}</div>}
        </div>
      ),
    },
    {
      key: 'createdAt', label: 'Requested', sortKey: 'createdAt', render: (w) => (
        <div>
          <div style={{ color: '#cbd5e1' }}>{fmtDateTime(w.createdAt)}</div>
          <div className={styles.cellSub} style={w.status === 'PENDING' && isStale(w.createdAt) ? { color: 'var(--warning)' } : undefined}>
            {timeAgo(w.createdAt)}
          </div>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Agent withdrawals"
        subtitle="Review withdrawal requests submitted by agents, send funds, then mark paid with the Txid or UTR."
        icon="wallet"
        crumbs={[{ label: 'Agents', href: '/admin/agents' }]}
        actions={<ExportButton href={exportUrl} />}
      />

      <StatusTabs tabs={tabs} value={params.status} onChange={(status) => setParams({ status })} />

      <FilterBar>
        <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="Search request ID, address, account, Txid or agent…" />
        <FilterSelect label="Agent" value={params.agent} onChange={(agent) => setParams({ agent })} options={agentOptions} />
        <FilterSelect label="Method" value={params.channel} onChange={(channel) => setParams({ channel })} options={CHANNEL_OPTIONS} />
        <DateRange from={params.from} to={params.to} onChange={({ from, to }) => setParams({ from, to })} />
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        sort={effectiveSort}
        onSortChange={(sort) => setParams({ sort })}
        activeKey={params.open}
        onRowClick={(w) => setParams({ open: w._id })}
        emptyIcon="wallet"
        emptyTitle="No withdrawal requests here"
        emptyDesc="Requests submitted by agents on their agent page appear here for review."
      />

      <Pagination
        page={Number(params.page) || 1}
        pageSize={PAGE_SIZE}
        total={data?.total || 0}
        onPageChange={(page) => setParams({ page }, { resetPage: false })}
      />

      <div style={{ marginTop: 12 }}>
        <Link href="/admin/agents" className={styles.link} style={{ fontSize: 13 }}>
          <Icon name="arrow-left" style={{ fontSize: 11 }} /> Back to agents
        </Link>
      </div>

      <AgentWithdrawalDrawer
        id={params.open || null}
        onClose={() => setParams({ open: '' })}
        onChanged={reload}
      />
    </>
  );
}
