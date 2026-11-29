'use client';
import Link from 'next/link';
import styles from '../../../admin.module.css';
import Icon from '../../../components/Icon';
import CopyButton from '../../../components/CopyButton';
import PageHeader from '../../../components/PageHeader';
import DataTable, { Pagination } from '../../../components/DataTable';
import { DateRange, ExportButton, FilterBar, FilterSelect, SearchInput } from '../../../components/ListControls';
import { useFetch } from '../../../components/useFetch';
import { useListQuery } from '../../../components/useListQuery';
import { fmtDateTime, fmtUsdt, timeAgo } from '../../../components/format';

const DEFAULTS = { q: '', agent: '', from: '', to: '', page: '1' };

export default function AllPayoutsPage() {
  const { params, setParams, data, loading, error, exportUrl } = useListQuery('/api/admin/agents/payouts', DEFAULTS);
  const { data: agents } = useFetch('/api/admin/agents');
  const agentOptions = [{ value: '', label: 'All agents' }, ...(agents?.rows || []).map((a) => ({ value: a._id, label: a.email }))];

  const columns = [
    { key: 'date', label: 'Date', render: (p) => <div><div style={{ color: '#e2e8f0' }}>{fmtDateTime(p.createdAt)}</div><div className={styles.cellSub}>{timeAgo(p.createdAt)}</div></div> },
    {
      key: 'agent', label: 'Agent', render: (p) => (p.agent ? (
        <div>
          <Link href={`/admin/agents/${p.agent._id}?tab=payouts`} className={styles.link} style={{ fontWeight: 600 }}>{p.agent.email}</Link>
          <div className={`${styles.cellSub} ${styles.mono}`}>{p.agent.code}</div>
        </div>
      ) : <span className={styles.cellSub} style={{ marginTop: 0 }}>Deleted</span>),
    },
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
    { key: 'by', label: 'Paid by', render: (p) => <span className={styles.cellSub} style={{ marginTop: 0 }}>{p.paidBy?.email}</span> },
  ];

  return (
    <>
      <PageHeader
        title="All payouts"
        subtitle={data ? `${fmtUsdt(data.totalAmount)} in ${data.total} payout${data.total === 1 ? '' : 's'}` : 'Money paid to agents'}
        icon="wallet"
        crumbs={[{ label: 'Agents', href: '/admin/agents' }]}
        actions={<ExportButton href={exportUrl} />}
      />
      <FilterBar>
        <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="Search bank reference or note…" />
        <FilterSelect label="Agent" value={params.agent} onChange={(agent) => setParams({ agent })} options={agentOptions} />
        <DateRange from={params.from} to={params.to} onChange={({ from, to }) => setParams({ from, to })} />
      </FilterBar>
      <DataTable columns={columns} rows={data?.rows} loading={loading} error={error} emptyIcon="wallet" emptyTitle="No payouts found" emptyDesc="Record one with Pay agent on an agent's page." />
      <Pagination page={params.page} pageSize={data?.pageSize || 25} total={data?.total || 0} onPageChange={(page) => setParams({ page }, { resetPage: false })} />
      <Link href="/admin/agents" className={styles.link} style={{ fontSize: 13 }}><Icon name="arrow-left" style={{ fontSize: 11 }} /> Back to agents</Link>
    </>
  );
}
