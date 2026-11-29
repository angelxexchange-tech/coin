'use client';
import { useCallback } from 'react';
import Icon from '../../components/Icon';
import styles from '../../admin.module.css';
import { useListQuery } from '../../components/useListQuery';
import PageHeader from '../../components/PageHeader';
import DataTable, { Pagination } from '../../components/DataTable';
import { SearchInput, DateRange, ExportButton, FilterBar, FilterSelect } from '../../components/ListControls';
import RequestDrawer, { StatusBadge } from '../../components/RequestDrawer';
import { userContact } from '../../components/userLabel';
import { fmtUsdt, payoutText, fmtDateTime, shortId } from '../../components/format';

const PAGE_SIZE = 25;
const UI_KEYS = ['open'];
const DEFAULTS = { type: '', status: '', q: '', from: '', to: '', page: '1', sort: '-createdAt', open: '' };

const TYPE_META = {
  DEPOSIT: { label: 'Deposit', icon: 'arrow-down', color: '#34d399', sign: '+' },
  SELL: { label: 'Sell', icon: 'indian-rupee-sign', color: '#fbbf24', sign: '−' },
  WITHDRAW: { label: 'Withdrawal', icon: 'arrow-up', color: '#c084fc', sign: '−' },
  ADMIN_CREDIT: { label: 'Admin credit', icon: 'plus', color: '#31A9F6', sign: '+' },
  ADMIN_DEBIT: { label: 'Admin debit', icon: 'minus', color: '#fb7185', sign: '−' },
};

const TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'DEPOSIT', label: 'Deposits' },
  { value: 'SELL', label: 'Sells (to a bank)' },
  { value: 'WITHDRAW', label: 'Withdrawals (to a wallet)' },
  { value: 'ADMIN_CREDIT', label: 'Admin credits' },
  { value: 'ADMIN_DEBIT', label: 'Admin debits' },
];
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'SUCCESS', label: 'Approved / paid' },
  { value: 'FAILED', label: 'Rejected' },
  { value: 'REVERSED', label: 'Reversed' },
  { value: 'COMPLETED', label: 'Completed (adjustments)' },
];

export default function TransactionsPage() {
  // Sells and withdrawals are both stored as type SELL; the picker chooses between them
  // with the channel the API filters on.
  const toQuery = useCallback((p) => {
    const { type, ...rest } = p;
    const asQueue = type === 'SELL' || type === 'WITHDRAW';
    return {
      ...rest,
      type: asQueue ? 'SELL' : type,
      channel: type === 'SELL' ? 'BANK' : type === 'WITHDRAW' ? 'CRYPTO' : '',
      open: undefined,
      pageSize: PAGE_SIZE,
    };
  }, []);
  const { params, setParams, data, loading, error, reload, exportUrl } = useListQuery('/api/admin/transactions', DEFAULTS, { toQuery, uiKeys: UI_KEYS });

  const columns = [
    {
      key: 'type', label: 'Type', render: (t) => {
        const meta = TYPE_META[t.kind || t.type] || { label: t.type, icon: 'circle', color: '#94a3b8' };
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className={styles.activityIcon} style={{ width: 30, height: 30, color: meta.color, fontSize: 12 }}><Icon name={meta.icon} /></span>
            <div>
              <div style={{ fontWeight: 600, color: '#f1f5f9' }}>{meta.label}</div>
              <div className={`${styles.cellSub} ${styles.mono}`}>{shortId(t._id)}</div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'user', label: 'User', render: (t) => (
        <div>
          <div style={{ fontWeight: 500, color: '#e2e8f0' }}>{t.user?.fullName || 'Unnamed user'}</div>
          <div className={styles.cellSub}>{userContact(t.user)}</div>
        </div>
      ),
    },
    {
      key: 'amount', label: 'Amount', sortKey: 'amount', render: (t) => {
        const meta = TYPE_META[t.kind || t.type];
        const credit = meta?.sign === '+';
        return (
          <div>
            <div style={{ fontWeight: 700, color: credit ? 'var(--success)' : 'var(--danger)' }}>{meta?.sign}{fmtUsdt(t.amount)}</div>
            {(t.kind || t.type) === 'SELL' && <div className={styles.cellSub}>{payoutText(t)}</div>}
          </div>
        );
      },
    },
    { key: 'status', label: 'Status', render: (t) => <StatusBadge status={t.status} tx={t} /> },
    { key: 'createdAt', label: 'Date', sortKey: 'createdAt', render: (t) => <span style={{ color: '#cbd5e1' }}>{fmtDateTime(t.createdAt)}</span> },
    {
      key: 'remark', label: 'Remark', render: (t) => (
        <span className={styles.cellSub} style={{ display: 'block', maxWidth: 240, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={t.description || ''}>
          {t.description || '—'}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle="Every deposit, withdrawal and manual adjustment."
        icon="history"
        actions={<>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={reload} title="Refresh">
            <Icon name="sync-alt" spin={loading} />
          </button>
          <ExportButton href={exportUrl} />
        </>}
      />

      <FilterBar>
        <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="Search mobile, name, Txid, UTR or ID…" />
        <FilterSelect label="Type" value={params.type} onChange={(type) => setParams({ type })} options={TYPE_OPTIONS} />
        <FilterSelect label="Status" value={params.status} onChange={(status) => setParams({ status })} options={STATUS_OPTIONS} />
        <DateRange from={params.from} to={params.to} onChange={({ from, to }) => setParams({ from, to })} />
      </FilterBar>

      <DataTable
        columns={columns}
        rows={data?.rows}
        loading={loading}
        error={error}
        emptyTitle="No transactions found"
        emptyDesc="Try a different search, filter or date range."
        onRowClick={(t) => ['DEPOSIT', 'SELL'].includes(t.type) && setParams({ open: t._id }, { resetPage: false })}
        activeKey={params.open}
        sort={params.sort}
        onSortChange={(sort) => setParams({ sort })}
      />
      <Pagination page={params.page} pageSize={PAGE_SIZE} total={data?.total || 0} onPageChange={(page) => setParams({ page }, { resetPage: false })} />

      {params.open && (
        <RequestDrawer id={params.open} onClose={() => setParams({ open: '' }, { resetPage: false })} onChanged={reload} />
      )}
    </>
  );
}
