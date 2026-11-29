'use client';
import Link from 'next/link';
import Icon from '../../components/Icon';
import styles from '../../admin.module.css';
import { useListQuery } from '../../components/useListQuery';
import PageHeader from '../../components/PageHeader';
import DataTable, { Pagination } from '../../components/DataTable';
import { SearchInput, DateRange, ExportButton, FilterBar, FilterSelect } from '../../components/ListControls';
import { AUDIT_ACTIONS } from '@/lib/adminConstants';
import { AuditBadge, AuditChanges } from '../../components/AuditBits';
import { fmtDateTime, timeAgo } from '../../components/format';

const PAGE_SIZE = 30;
const DEFAULTS = { role: '', action: '', q: '', from: '', to: '', page: '1' };

const ROLE_OPTIONS = [
  { value: '', label: 'All roles' },
  { value: 'admin', label: 'Admins' },
  { value: 'agent', label: 'Agents' },
];
const ACTION_OPTIONS = [
  { value: '', label: 'All actions' },
  ...Object.entries(AUDIT_ACTIONS).map(([value, a]) => ({ value, label: a.label })),
];

const targetLink = (log) => {
  if (!log.targetId) return null;
  if (log.targetType === 'user') return { href: `/admin/users/${log.targetId}`, label: 'Open user' };
  if (log.targetType === 'admin' && log.action.startsWith('AGENT_')) return { href: `/admin/agents/${log.targetId}?tab=history`, label: 'Open agent' };
  return null;
};

export default function AuditLogPage() {
  const { params, setParams, data, loading, error, exportUrl } = useListQuery('/api/admin/audit-logs', DEFAULTS, {
    toQuery: (p) => ({ ...p, pageSize: PAGE_SIZE }),
  });

  const columns = [
    {
      key: 'createdAt', label: 'Time', width: 170, render: (l) => (
        <div>
          <div style={{ color: '#e2e8f0' }}>{fmtDateTime(l.createdAt)}</div>
          <div className={styles.cellSub}>{timeAgo(l.createdAt)}</div>
        </div>
      ),
    },
    {
      key: 'actor', label: 'Who', render: (l) => (
        <div>
          <div style={{ color: '#f1f5f9', fontWeight: 600 }}>{l.actorEmail || 'Unknown'}</div>
          {l.actorRole && <div className={styles.cellSub} style={{ textTransform: 'capitalize' }}>{l.actorRole}</div>}
        </div>
      ),
    },
    {
      key: 'action', label: 'Action', render: (l) => {
        return <AuditBadge action={l.action} />;
      },
    },
    {
      key: 'details', label: 'Details', render: (l) => {
        const target = targetLink(l);
        return (
          <div style={{ maxWidth: 520 }}>
            <div style={{ color: '#cbd5e1', wordBreak: 'break-word' }}>{l.summary || '—'}</div>
            {target && <Link href={target.href} className={styles.link} style={{ fontSize: 12 }}>{target.label} <Icon name="arrow-right" style={{ fontSize: 10 }} /></Link>}
            <AuditChanges changes={l.changes} />
          </div>
        );
      },
    },
    { key: 'ip', label: 'IP', render: (l) => <span className={`${styles.cellSub} ${styles.mono}`}>{l.ip || '—'}</span> },
  ];

  return (
    <>
      <PageHeader
        title="Audit Log"
        subtitle="Every admin and agent action: approvals, payouts, wallet and settings changes, and sign-ins."
        icon="clipboard-list"
        actions={<ExportButton href={exportUrl} />}
      />

      <FilterBar>
        <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="Search who, details, target ID or IP…" />
        <FilterSelect label="Role" value={params.role} onChange={(role) => setParams({ role })} options={ROLE_OPTIONS} />
        <FilterSelect label="Action" value={params.action} onChange={(action) => setParams({ action })} options={ACTION_OPTIONS} />
        <DateRange from={params.from} to={params.to} onChange={({ from, to }) => setParams({ from, to })} />
      </FilterBar>

      <DataTable
        columns={columns}
        rows={data?.rows}
        loading={loading}
        error={error}
        emptyIcon="clipboard-check"
        emptyTitle="No activity recorded"
        emptyDesc="Actions taken in the admin panel will appear here."
      />
      <Pagination page={params.page} pageSize={PAGE_SIZE} total={data?.total || 0} onPageChange={(page) => setParams({ page }, { resetPage: false })} />
    </>
  );
}
