'use client';
import { useRouter } from 'next/navigation';
import Icon from '../../components/Icon';
import styles from '../../admin.module.css';
import { useListQuery } from '../../components/useListQuery';
import { useFetch } from '../../components/useFetch';
import { useAdmin } from '../../components/AdminContext';
import PageHeader from '../../components/PageHeader';
import DataTable, { Pagination } from '../../components/DataTable';
import { SearchInput, DateRange, ExportButton, FilterBar, FilterSelect } from '../../components/ListControls';
import { userContact } from '../../components/userLabel';
import { fmtUsdt, fmtDateTime, shortId } from '../../components/format';

const PAGE_SIZE = 25;
const DEFAULTS = { q: '', status: '', balance: '', pending: '', referred: '', referrer: '', agent: '', from: '', to: '', page: '1', sort: '-createdAt' };
const STATUS_OPTIONS = [{ value: '', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'suspended', label: 'Suspended' }];
const BALANCE_OPTIONS = [{ value: '', label: 'Any balance' }, { value: 'positive', label: 'Has a balance' }, { value: 'zero', label: 'Zero balance' }];
const PENDING_OPTIONS = [{ value: '', label: 'Any requests' }, { value: '1', label: 'Has open requests' }];
const REFERRED_OPTIONS = [{ value: '', label: 'Referred or not' }, { value: 'yes', label: 'Referred by someone' }, { value: 'no', label: 'Not referred' }];

// "Referred by <name>" chip when the list was opened from a user's Referrals tab
function ReferrerChip({ id, onClear }) {
  const { data } = useFetch(`/api/admin/users/${id}`);
  const name = data?.user ? data.user.fullName || userContact(data.user) : '…';
  return (
    <span className={styles.filterChip}>
      Referred by {name}
      <button onClick={onClear} aria-label="Clear referrer filter"><Icon name="times" /></button>
    </span>
  );
}

function AgentFilter({ value, onChange }) {
  const { data } = useFetch('/api/admin/agents');
  const options = [{ value: '', label: 'Any agent' }, { value: 'none', label: 'No agent' }, ...(data?.rows || []).map((a) => ({ value: a._id, label: a.email }))];
  return <FilterSelect label="Agent" value={value} onChange={onChange} options={options} />;
}

export default function UsersPage() {
  const router = useRouter();
  const { admin } = useAdmin();
  const { params, setParams, data, loading, error, exportUrl } = useListQuery('/api/admin/users', DEFAULTS, {
    toQuery: (p) => ({ ...p, pageSize: PAGE_SIZE }),
  });

  const columns = [
    {
      key: 'fullName', label: 'User', sortKey: 'fullName', render: (u) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className={styles.avatar}>{(u.fullName || u.mobile || '#').charAt(0).toUpperCase()}</div>
          <div>
            <div style={{ fontWeight: 600, color: '#f1f5f9' }}>
              {u.fullName || 'Unnamed user'}
              {u.status === 'SUSPENDED' && <span className={`${styles.statBadge} ${styles.badgeRed}`} style={{ marginLeft: 8 }}>Suspended</span>}
            </div>
            <div className={`${styles.cellSub} ${styles.mono}`}>{shortId(u._id)}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'contact', label: 'Contact', render: (u) => (
        <div>
          <div style={{ color: '#e2e8f0' }}>{u.mobile ? `+91 ${u.mobile}` : 'No mobile'}</div>
          <div className={styles.cellSub}>{u.email || '—'}</div>
        </div>
      ),
    },
    {
      key: 'balance', label: 'Available', sortKey: 'balance', render: (u) => (
        <span style={{ fontWeight: 700, color: (u.wallet?.usdtAvailable || 0) > 0 ? '#f1f5f9' : '#94a3b8' }}>
          {fmtUsdt(u.wallet?.usdtAvailable)}
        </span>
      ),
    },
    {
      key: 'flow', label: 'Deposited / withdrawn', render: (u) => (
        <div className={styles.cellSub} style={{ marginTop: 0 }}>
          <div><Icon name="arrow-down" style={{ color: 'var(--success)', width: 14 }} />{fmtUsdt(u.wallet?.usdtDeposited)}</div>
          <div><Icon name="arrow-up" style={{ color: '#c084fc', width: 14 }} />{fmtUsdt(u.wallet?.usdtWithdrawn)}</div>
        </div>
      ),
    },
    {
      key: 'open', label: 'Open requests', render: (u) => (u.openRequests
        ? <span className={`${styles.statBadge} ${styles.badgeYellow}`}><Icon name="clock" /> {u.openRequests} open</span>
        : <span className={styles.cellSub} style={{ marginTop: 0 }}>None</span>),
    },
    ...(admin.isAdmin ? [{ key: 'agent', label: 'Agent', render: (u) => <span style={{ color: '#cbd5e1' }}>{u.agentEmail || '—'}</span> }] : []),
    { key: 'referralCode', label: 'Referral code', render: (u) => <span className={styles.mono} style={{ color: '#cbd5e1' }}>{u.referralCode || '—'}</span> },
    { key: 'createdAt', label: 'Joined', sortKey: 'createdAt', render: (u) => <span style={{ color: '#cbd5e1' }}>{fmtDateTime(u.createdAt)}</span> },
    {
      key: 'view', label: '', align: 'right', render: () => (
        <span className={styles.viewAllBtn} style={{ pointerEvents: 'none' }}>View <Icon name="arrow-right" style={{ fontSize: 10 }} /></span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Users"
        subtitle={data ? `${Number(data.total || 0).toLocaleString('en-IN')} matching users` : 'All registered users'}
        icon="users"
        actions={admin.isAdmin ? <ExportButton href={exportUrl} /> : null}
      />

      <FilterBar>
        <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="Search mobile, name, email or referral code…" />
        <FilterSelect label="Status" value={params.status} onChange={(status) => setParams({ status })} options={STATUS_OPTIONS} />
        <FilterSelect label="Balance" value={params.balance} onChange={(balance) => setParams({ balance })} options={BALANCE_OPTIONS} />
        <FilterSelect label="Open requests" value={params.pending} onChange={(pending) => setParams({ pending })} options={PENDING_OPTIONS} />
        {params.referrer
          ? <ReferrerChip id={params.referrer} onClear={() => setParams({ referrer: '' })} />
          : <FilterSelect label="Referral" value={params.referred} onChange={(referred) => setParams({ referred })} options={REFERRED_OPTIONS} />}
        {admin.isAdmin && <AgentFilter value={params.agent} onChange={(agent) => setParams({ agent })} />}
        <DateRange from={params.from} to={params.to} onChange={({ from, to }) => setParams({ from, to })} />
      </FilterBar>

      <DataTable
        columns={columns}
        rows={data?.rows}
        loading={loading}
        error={error}
        emptyIcon="user-slash"
        emptyTitle="No users found"
        emptyDesc="Try a different search or fewer filters."
        onRowClick={(u) => router.push(`/admin/users/${u._id}`)}
        sort={params.sort}
        onSortChange={(sort) => setParams({ sort })}
      />
      <Pagination page={params.page} pageSize={PAGE_SIZE} total={data?.total || 0} onPageChange={(page) => setParams({ page }, { resetPage: false })} />
    </>
  );
}
