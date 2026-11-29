'use client';
import { useState } from 'react';
import Link from 'next/link';
import styles from '../../admin.module.css';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import DataTable, { Pagination } from '../../components/DataTable';
import { DateRange, ExportButton, FilterBar, FilterSelect, SearchInput } from '../../components/ListControls';
import { sendJson } from '../../components/useFetch';
import { useListQuery } from '../../components/useListQuery';
import { useToast } from '@/app/components/ToastProvider';
import { compact, fmtDateTime, fmtUsdt, timeAgo } from '../../components/format';

const DEFAULTS = { q: '', level: '', status: '', from: '', to: '', page: '1' };
const LEVELS = [{ value: '', label: 'All levels' }, ...[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `Level ${n}` }))];
const STATUSES = [{ value: '', label: 'Paid and reversed' }, { value: 'paid', label: 'Paid' }, { value: 'reversed', label: 'Reversed' }];

function Person({ person }) {
  if (!person) return <span className={styles.cellSub} style={{ marginTop: 0 }}>Deleted user</span>;
  return (
    <div>
      <Link href={`/admin/users/${person._id}`} className={styles.link} style={{ fontWeight: 600 }}>{person.fullName || 'Unnamed user'}</Link>
      <div className={styles.cellSub}>{person.mobile ? `+91 ${person.mobile}` : '—'}</div>
    </div>
  );
}

export default function ReferralsPage() {
  const { showToast } = useToast();
  const { params, setParams, data, loading, error, reload, exportUrl } = useListQuery('/api/admin/referrals', DEFAULTS);
  const [reversing, setReversing] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const reverse = async () => {
    setBusy(true);
    try {
      const done = await sendJson(`/api/admin/referrals/${reversing._id}`, { body: { reason } });
      showToast(done.recovered < done.amount
        ? `Took back ${fmtUsdt(done.recovered)} of ${fmtUsdt(done.amount)}. The rest was already spent.`
        : `Took back ${fmtUsdt(done.recovered)}`, 'success');
      setReversing(null);
      setReason('');
      reload();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'date', label: 'Date', render: (r) => <div><div style={{ color: '#e2e8f0' }}>{fmtDateTime(r.createdAt)}</div><div className={styles.cellSub}>{timeAgo(r.createdAt)}</div></div> },
    { key: 'earner', label: 'Earned by', render: (r) => <Person person={r.userId} /> },
    { key: 'from', label: 'From', render: (r) => <Person person={r.fromUserId} /> },
    {
      key: 'amount', label: 'Commission', render: (r) => (
        <div>
          <div className={r.status === 'REVERSED' ? styles.changeFrom : ''} style={{ color: r.status === 'REVERSED' ? undefined : '#f1f5f9', fontWeight: 700 }}>{fmtUsdt(r.amount)}</div>
          <div className={styles.cellSub}>Level {r.level} · {r.commissionPercent}%{r.transactionId?.amount ? ` of ${fmtUsdt(r.transactionId.amount)}` : ''}</div>
        </div>
      ),
    },
    {
      key: 'status', label: 'Status', render: (r) => (r.status === 'REVERSED' ? (
        <div>
          <span className={`${styles.statBadge} ${styles.badgeRed}`}><Icon name="times-circle" /> Reversed</span>
          <div className={styles.cellSub}>{r.reversal?.reason}</div>
          {r.reversal?.recovered < r.amount && <div className={styles.cellSub}>Took back {fmtUsdt(r.reversal.recovered)}; the rest was already spent</div>}
        </div>
      ) : <span className={`${styles.statBadge} ${styles.badgeGreen}`}><Icon name="check-circle" /> Paid</span>),
    },
    {
      key: 'actions', label: '', align: 'right', render: (r) => (r.status === 'REVERSED' ? null : (
        <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => { setReversing(r); setReason(''); }}><Icon name="undo" /> Reverse</button>
      )),
    },
  ];

  return (
    <>
      <PageHeader title="Referral commissions" subtitle="Everything paid to users for bringing others" icon="gift" actions={<ExportButton href={exportUrl} />} />
      {data && (
        <div className={styles.statsGrid}>
          <StatCard label="Paid" value={compact(data.totalPaid)} exact={fmtUsdt(data.totalPaid)} unit="USDT" icon="gift" iconClass="iconGreen" note={`For the filters below · ${data.total} record${data.total === 1 ? '' : 's'}`} />
          <StatCard label="Reversed" value={compact(data.totalReversed)} exact={fmtUsdt(data.totalReversed)} unit="USDT" icon="undo" iconClass="iconOrange" note="Taken back, as far as the balance allowed" />
        </div>
      )}
      <FilterBar>
        <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="Search who earned or who it came from…" />
        <FilterSelect label="Level" value={params.level} onChange={(level) => setParams({ level })} options={LEVELS} />
        <FilterSelect label="Status" value={params.status} onChange={(status) => setParams({ status })} options={STATUSES} />
        <DateRange from={params.from} to={params.to} onChange={({ from, to }) => setParams({ from, to })} />
      </FilterBar>
      <DataTable columns={columns} rows={data?.rows} loading={loading} error={error} emptyIcon="gift" emptyTitle="No referral commissions found" />
      <Pagination page={params.page} pageSize={data?.pageSize || 25} total={data?.total || 0} onPageChange={(page) => setParams({ page }, { resetPage: false })} />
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
        <p className={styles.formHint} style={{ marginTop: 0, marginBottom: 12 }}>This takes it from the earner&apos;s balance. If they spent it, only what&apos;s left is taken and their balance stops at zero.</p>
        <label className={styles.formLabel} htmlFor="referral-reason">Reason</label>
        <textarea id="referral-reason" className={styles.formInput} rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </>
  );
}
