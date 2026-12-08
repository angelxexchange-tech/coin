'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from './Icon';
import styles from '../admin.module.css';
import Drawer from './Drawer';
import CopyButton from './CopyButton';
import { useAdmin } from './AdminContext';
import { useToast } from '@/app/components/ToastProvider';
import { REJECT_REASONS, STATUS_LABELS, explorerUrl } from '@/lib/adminConstants';
import { payoutRefRule, validatePayoutRef } from '@/lib/transactionChannel';
import { fmtUsdt, fmtInr, fmtDateTime, timeAgo } from './format';

export const WITHDRAWAL_BADGE = {
  PENDING: 'badgeYellow',
  PROCESSING: 'badgeBlue',
  PAID: 'badgeGreen',
  FAILED: 'badgeRed',
  CANCELLED: 'badgeYellow',
  VOIDED: 'badgeRed',
};

const TIMELINE_LABELS = {
  SUBMITTED: 'Submitted',
  PENDING: 'Back in queue',
  PROCESSING: 'Processing started',
  PAID: 'Paid',
  FAILED: 'Rejected',
  CANCELLED: 'Cancelled by agent',
  VOIDED: 'Payout voided',
};

const DONE_MESSAGES = {
  claim: 'Withdrawal claimed and ready to pay',
  release: 'Released back to the queue',
  pay: 'Agent withdrawal marked as paid',
  reject: 'Withdrawal request rejected and balance returned',
};

function KV({ label, children, copy, mono }) {
  return (
    <div className={styles.kvRow}>
      <span className={styles.kvLabel}>{label}</span>
      <span className={`${styles.kvValue} ${mono ? styles.mono : ''}`}>
        {children ?? '—'}
        {copy != null && copy !== '' && <CopyButton value={copy} label={`Copy ${label.toLowerCase()}`} />}
      </span>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className={styles.drawerSection}>
      <h4 className={styles.drawerSectionTitle}>{title}</h4>
      {children}
    </section>
  );
}

export function WithdrawalStatusBadge({ status }) {
  return (
    <span className={`${styles.statBadge} ${styles[WITHDRAWAL_BADGE[status]] || styles.badgeBlue}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

export default function AgentWithdrawalDrawer({ id, onClose, onChanged }) {
  const { refreshQueue } = useAdmin();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState(null); // null | 'reject' | 'pay'
  const [reason, setReason] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [note, setNote] = useState('');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`/api/admin/agent-withdrawals/${id}`, { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Failed to load withdrawal');
      setData(body);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    setData(null);
    setMode(null);
    setReason('');
    setCustomReason('');
    setNote('');
    setReference('');
    if (id) load();
  }, [id, load]);

  const act = async (action, extra = {}) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/agent-withdrawals/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Action failed');
      showToast(DONE_MESSAGES[action] || 'Updated', 'success');
      setMode(null);
      setReason('');
      setCustomReason('');
      setNote('');
      setReference('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
      await load();
      onChanged?.();
      refreshQueue?.();
    }
  };

  const w = data?.request;
  const isCrypto = w?.channel === 'CRYPTO';
  const refTarget = w ? { network: isCrypto ? (w.network || 'TRC20') : 'BANK' } : null;
  const refRule = refTarget ? payoutRefRule(refTarget) : null;
  const refCheck = refTarget ? validatePayoutRef(refTarget, reference) : null;
  const isOpen = w && ['PENDING', 'PROCESSING'].includes(w.status);
  const finalReason = reason === '__other' ? customReason.trim() : reason;
  const cleanRef = refCheck ? refCheck.ref : '';

  let footer = null;
  if (isOpen && mode === 'reject') {
    footer = (
      <div className={styles.drawerForm}>
        <label className={styles.formLabel}>Reason (visible to the agent)</label>
        <select className={styles.filterSelect} value={reason} onChange={(e) => setReason(e.target.value)} style={{ width: '100%' }}>
          <option value="">Choose a reason…</option>
          {REJECT_REASONS.AGENT_WITHDRAWAL.map((r) => <option key={r} value={r}>{r}</option>)}
          <option value="__other">Other…</option>
        </select>
        {reason === '__other' && (
          <input className={styles.input} value={customReason} onChange={(e) => setCustomReason(e.target.value)} placeholder="Describe the reason" maxLength={200} />
        )}
        <textarea className={styles.input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Extra note (optional)" rows={2} maxLength={300} style={{ minHeight: 0 }} />
        <p className={styles.formHint}>The reserved {fmtUsdt(w.amount)} returns to the agent&apos;s available balance.</p>
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setMode(null)} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnDanger}`} onClick={() => act('reject', { reason: finalReason, note: note.trim() })} disabled={busy || !finalReason}>
            {busy ? <Icon name="spinner" /> : <Icon name="times" />} Reject withdrawal
          </button>
        </div>
      </div>
    );
  } else if (isOpen && mode === 'pay') {
    footer = (
      <div className={styles.drawerForm}>
        <label className={styles.formLabel}>
          {isCrypto
            ? `${refRule.label} for ${fmtUsdt(w.amount)}`
            : `Bank reference (UTR) for ${w.inrAmount ? fmtInr(w.inrAmount) : fmtUsdt(w.amount)}`}
        </label>
        <input
          className={`${styles.input} ${styles.mono}`}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          placeholder={isCrypto ? 'Paste the transaction hash' : 'e.g. 412345678901'}
          maxLength={isCrypto ? 140 : 40}
          autoFocus
        />
        <textarea className={styles.input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" rows={2} maxLength={300} style={{ minHeight: 0 }} />
        <p className={styles.formHint}>Send the funds first, then record the reference here. This creates a payout record and releases the reservation.</p>
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setMode(null)} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => act('pay', { reference: cleanRef, note: note.trim() })} disabled={busy || !refCheck?.ok}>
            {busy ? <Icon name="spinner" /> : <Icon name="check" />} {isCrypto ? 'Confirm sent' : 'Confirm payout'}
          </button>
        </div>
      </div>
    );
  } else if (isOpen) {
    footer = (
      <div className={styles.drawerActions}>
        <button className={`${styles.btn} ${styles.btnDanger}`} onClick={() => setMode('reject')} disabled={busy}>
          <Icon name="times" /> Reject
        </button>
        {w.status === 'PENDING' ? (
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => act('claim')} disabled={busy}>
            <Icon name="hand-paper" /> Start processing
          </button>
        ) : (
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => act('release')} disabled={busy}>
            <Icon name="undo" /> Release
          </button>
        )}
        <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setMode('pay')} disabled={busy}>
          <Icon name="check" /> Mark as paid
        </button>
      </div>
    );
  }

  return (
    <Drawer
      open={Boolean(id)}
      onClose={onClose}
      title={w ? `Agent withdrawal ${w.requestId}` : 'Agent withdrawal'}
      subtitle={w ? `Submitted ${fmtDateTime(w.createdAt)} (${timeAgo(w.createdAt)})` : null}
      headerExtra={w && <WithdrawalStatusBadge status={w.status} />}
      footer={footer}
    >
      {error && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}><Icon name="exclamation-triangle" /></div>
          <div className={styles.emptyTitle}>{error}</div>
        </div>
      )}
      {!data && !error && <div className={styles.loadingState}><div className={styles.spinner} /></div>}

      {w && (
        <>
          <div className={styles.amountHero}>
            {isCrypto ? (
              <>
                <div className={styles.amountHeroValue}>{fmtUsdt(w.amount)}</div>
                <div className={styles.amountHeroSub}>Crypto withdrawal via {w.network}</div>
              </>
            ) : (
              <>
                <div className={styles.amountHeroValue}>
                  {w.inrAmount != null ? fmtInr(w.inrAmount) : fmtUsdt(w.amount)}{' '}
                  {w.inrAmount != null && <CopyButton value={w.inrAmount} label="Copy INR amount" />}
                </div>
                <div className={styles.amountHeroSub}>
                  payout for {fmtUsdt(w.amount)}{w.rate ? ` at ${fmtInr(w.rate)}/USDT` : ''}
                </div>
              </>
            )}
          </div>

          {w.status === 'PROCESSING' && w.claimedBy?.email && (
            <div className={styles.infoCard}>
              <Icon name="user-clock" style={{ color: 'var(--info)', marginTop: 2 }} />
              <span>Being processed by <b>{w.claimedBy.email}</b> since {timeAgo(w.claimedAt)}.</span>
            </div>
          )}

          {data.warnings?.length > 0 && isOpen && (
            <div className={styles.warningBox}>
              {data.warnings.map((warning) => (
                <div key={warning} className={styles.warningItem}>
                  <Icon name="exclamation-triangle" /> {warning}
                </div>
              ))}
            </div>
          )}

          {isCrypto ? (
            <Section title="Crypto payout details">
              <KV label="Network">{w.network}</KV>
              <KV label="Wallet address" copy={w.address} mono>{w.address}</KV>
              <KV label="Amount">{fmtUsdt(w.amount)}</KV>
              {w.payoutRef && (
                <KV label="Transaction hash" copy={w.payoutRef} mono>
                  {explorerUrl(w.network, w.payoutRef) ? (
                    <a href={explorerUrl(w.network, w.payoutRef)} target="_blank" rel="noopener noreferrer" className={styles.link}>
                      {w.payoutRef.slice(0, 10)}…{w.payoutRef.slice(-8)} <Icon name="external-link-alt" style={{ fontSize: 10 }} />
                    </a>
                  ) : w.payoutRef}
                </KV>
              )}
              {w.note && <KV label="Agent note">{w.note}</KV>}
            </Section>
          ) : (
            <Section title="Bank payout details">
              <KV label="Payee name" copy={w.bankDetails?.payeeName}>{w.bankDetails?.payeeName}</KV>
              <KV label="Account no" copy={w.bankDetails?.accountNo} mono>{w.bankDetails?.accountNo}</KV>
              <KV label="IFSC" copy={w.bankDetails?.ifsc} mono>{w.bankDetails?.ifsc}</KV>
              <KV label="Bank">{w.bankDetails?.bankName}</KV>
              <KV label="USDT amount">{fmtUsdt(w.amount)}</KV>
              {w.payoutRef && <KV label="UTR" copy={w.payoutRef} mono>{w.payoutRef}</KV>}
              {w.note && <KV label="Agent note">{w.note}</KV>}
            </Section>
          )}

          <Section title="Agent & balance">
            <KV label="Agent">
              {data.agent ? <Link href={`/admin/agents/${data.agent._id}`} className={styles.link}>{data.agent.email}</Link> : 'Unknown'}
            </KV>
            <KV label="Code" mono>{data.agent?.code}</KV>
            <KV label="Commission rate">{data.agent ? `${data.agent.commissionPercent}%` : '—'}</KV>
            <div className={styles.miniStats}>
              <div><span>Owed now</span><b>{fmtUsdt(data.balance.owed)}</b></div>
              <div><span>Available</span><b>{fmtUsdt(data.balance.available)}</b></div>
              <div><span>Reserved</span><b>{fmtUsdt(data.balance.reserved)}</b></div>
              <div><span>Paid so far</span><b>{fmtUsdt(data.balance.paid)}</b></div>
            </div>
          </Section>

          <Section title="Timeline">
            <ol className={styles.timeline}>
              {data.timeline.map((step, i) => (
                <li key={i} className={styles.timelineItem} data-status={step.status}>
                  <div className={styles.timelineTitle}>
                    {TIMELINE_LABELS[step.status] || STATUS_LABELS[step.status] || step.status}
                    {step.by?.email && <span className={styles.timelineBy}> by {step.by.email}</span>}
                  </div>
                  <div className={styles.timelineMeta}>{fmtDateTime(step.at)}</div>
                  {step.note && <div className={styles.timelineNote}>{step.note}</div>}
                </li>
              ))}
            </ol>
          </Section>
        </>
      )}
    </Drawer>
  );
}
