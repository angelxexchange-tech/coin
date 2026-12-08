'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from '../../admin.module.css';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { useListQuery } from '../../components/useListQuery';
import PageHeader from '../../components/PageHeader';
import DataTable from '../../components/DataTable';
import StatCard from '../../components/StatCard';
import { DateRange, ExportButton, FilterBar } from '../../components/ListControls';
import { EmptyState } from '../../components/States';
import { compact, fmtUsdt } from '../../components/format';
import { useToast } from '@/app/components/ToastProvider';
import { sendJson } from '../../components/useFetch';

const DEFAULTS = { from: '', to: '' };

function AddAgentModal({ open, maxCommission = 20, onClose, onCreated }) {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [percent, setPercent] = useState('2.5');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const close = () => {
    setEmail('');
    setPassword('');
    setPercent('2.5');
    setError('');
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await sendJson('/api/admin/agents', {
        method: 'POST',
        body: { email, password, commissionPercent: Number(percent) },
      });
      showToast(`Agent created! Code: ${res.agent?.code}`, 'success');
      close();
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen={open}
      onClose={() => !busy && close()}
      title="Add New Agent"
      footer={(
        <>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={close} disabled={busy}>
            Cancel
          </button>
          <button
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={submit}
            disabled={busy || !email || password.length < 8 || percent === ''}
          >
            {busy ? <Icon name="spinner" /> : <Icon name="user-plus" />} Create Agent
          </button>
        </>
      )}
    >
      <form onSubmit={submit}>
        <div className={styles.formGroup}>
          <label className={styles.formLabel} htmlFor="new-agent-email">Agent Email</label>
          <input
            id="new-agent-email"
            type="email"
            className={styles.formInput}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="agent@example.com"
            required
            autoComplete="off"
          />
          <p className={styles.formHint}>The agent will use this email address to log in.</p>
        </div>

        <div className={styles.formGroup}>
          <label className={styles.formLabel} htmlFor="new-agent-password">Password</label>
          <input
            id="new-agent-password"
            type="password"
            className={styles.formInput}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            required
            autoComplete="new-password"
          />
          <p className={styles.formHint}>Initial password for the agent account.</p>
        </div>

        <div className={styles.formGroup}>
          <label className={styles.formLabel} htmlFor="new-agent-percent">Commission Rate (% of approved deposits)</label>
          <input
            id="new-agent-percent"
            type="number"
            min="0"
            max={maxCommission}
            step="0.1"
            className={styles.formInput}
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
            placeholder="e.g. 2.5"
            required
          />
          <p className={styles.formHint}>
            Each agent has their own independent rate (up to {maxCommission}%). They earn this on every approved deposit made by their users.
          </p>
        </div>

        {error && (
          <p className={styles.inlineError} style={{ marginTop: 12 }}>
            <Icon name="exclamation-circle" /> {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

export default function AgentsPage() {
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const { params, setParams, data, loading, error, reload, exportUrl } = useListQuery('/api/admin/agents', DEFAULTS);

  const columns = [
    {
      key: 'agent', label: 'Agent', render: (a) => (
        <div>
          <div style={{ color: '#f1f5f9', fontWeight: 600 }}>{a.email}</div>
          <div className={`${styles.cellSub} ${styles.mono}`}>{a.code}</div>
        </div>
      ),
    },
    {
      key: 'percent', label: 'Commission Rate', render: (a) => (
        <div>
          <div style={{ color: '#e2e8f0', fontWeight: 600 }}>{a.commissionPercent}%</div>
          {!a.active && <span className={`${styles.statBadge} ${styles.badgeRed}`}>Inactive</span>}
        </div>
      ),
    },
    { key: 'users', label: 'Recruited Users', render: (a) => <span style={{ color: '#e2e8f0' }}>{a.users.toLocaleString('en-IN')}</span> },
    {
      key: 'volume', label: 'Deposits', render: (a) => (
        <div>
          <div style={{ color: '#e2e8f0' }}>{fmtUsdt(a.volume)}</div>
          <div className={styles.cellSub}>{a.deposits} approved</div>
        </div>
      ),
    },
    { key: 'earned', label: 'Earned', render: (a) => <span style={{ color: '#e2e8f0' }}>{fmtUsdt(a.earned)}</span> },
    {
      key: 'owed', label: 'Available / Owed', render: (a) => (
        <div>
          <div style={{ color: '#ffffff', fontWeight: 700 }}>{fmtUsdt(a.balance?.available ?? a.balance?.owed ?? 0)}</div>
          {(a.balance?.reserved ?? 0) > 0 && (
            <div className={styles.cellSub} style={{ color: 'var(--warning)' }}>
              {fmtUsdt(a.balance.reserved)} pending withdrawal
            </div>
          )}
        </div>
      ),
    },
    { key: 'held', label: 'On Hold', render: (a) => <span style={{ color: '#cbd5e1' }}>{fmtUsdt(a.balance?.held ?? 0)}</span> },
    { key: 'paid', label: 'Paid', render: (a) => <span style={{ color: '#cbd5e1' }}>{fmtUsdt(a.balance?.paid ?? 0)}</span> },
  ];

  const totals = data?.totals;
  const none = data && !data.rows.length;

  return (
    <>
      <PageHeader
        title="Agents"
        subtitle="Platform partners who bring users, and their commission earnings"
        icon="user-tag"
        actions={(
          <>
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setAddOpen(true)}>
              <Icon name="user-plus" /> Add Agent
            </button>
            <Link className={`${styles.btn} ${styles.btnSecondary}`} href="/admin/agents/withdrawals">
              <Icon name="clock" /> Withdrawal Requests
              {(data?.pendingWithdrawals || 0) > 0 && (
                <span className={styles.navCount} style={{ marginLeft: 4 }}>{data.pendingWithdrawals}</span>
              )}
            </Link>
            <Link className={`${styles.btn} ${styles.btnSecondary}`} href="/admin/agents/payouts">
              <Icon name="wallet" /> All Payouts
            </Link>
            <ExportButton href={exportUrl} />
          </>
        )}
      />

      <AddAgentModal
        open={addOpen}
        maxCommission={data?.maxCommission || 20}
        onClose={() => setAddOpen(false)}
        onCreated={reload}
      />

      {none ? (
        <EmptyState
          icon="user-tag"
          title="No agents yet"
          desc="Create an agent account with an email, password, and custom commission percentage."
        >
          <button className={`${styles.btn} ${styles.btnPrimary}`} style={{ marginTop: 14 }} onClick={() => setAddOpen(true)}>
            <Icon name="user-plus" /> Create First Agent
          </button>
        </EmptyState>
      ) : (
        <>
          {totals && (
            <div className={styles.statsGrid}>
              <StatCard
                label="Available to agents"
                value={compact(totals.available ?? totals.owed)}
                exact={fmtUsdt(totals.available ?? totals.owed)}
                unit="USDT"
                icon="wallet"
                iconClass="iconGreen"
                note={totals.reserved > 0 ? `${fmtUsdt(totals.reserved)} reserved in open withdrawals` : 'Ready to be withdrawn or paid'}
              />
              <StatCard label="On hold" value={compact(totals.held)} exact={fmtUsdt(totals.held)} unit="USDT" icon="hourglass-half" iconClass="iconOrange" note={`Payable ${data.holdDays} day${data.holdDays === 1 ? '' : 's'} after each deposit`} />
              <StatCard label="Paid so far" value={compact(totals.paid)} exact={fmtUsdt(totals.paid)} unit="USDT" icon="check-circle" iconClass="iconBlue" note={`To ${data.rows.length} agent${data.rows.length === 1 ? '' : 's'}`} />
            </div>
          )}
          <FilterBar>
            <DateRange from={params.from} to={params.to} onChange={({ from, to }) => setParams({ from, to })} />
          </FilterBar>
          <DataTable
            columns={columns}
            rows={data?.rows}
            loading={loading}
            error={error}
            onRowClick={(a) => router.push(`/admin/agents/${a._id}`)}
            emptyIcon="user-tag"
            emptyTitle="No agents found"
          />
        </>
      )}
    </>
  );
}
