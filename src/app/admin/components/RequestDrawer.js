'use client';
import { useCallback, useEffect, useState } from 'react';
import { ConfirmFields } from './SecurityCards';
import { useFetch } from './useFetch';
import Icon from './Icon';
import Link from 'next/link';
import styles from '../admin.module.css';
import Drawer from './Drawer';
import CopyButton from './CopyButton';
import { useAdmin } from './AdminContext';
import { useToast } from '@/app/components/ToastProvider';
import { REJECT_REASONS, statusLabel, explorerUrl, adminCan } from '@/lib/adminConstants';
import { kindOf, isCryptoPayout, payoutRefRule, validatePayoutRef, paymentMethodOf } from '@/lib/transactionChannel';
import { fmtUsdt, fmtInr, payoutText, NO_RATE_TEXT, fmtDateTime, timeAgo, shortId } from './format';

const STATUS_TONE = { PENDING: 'badgeYellow', PROCESSING: 'badgeBlue', SUCCESS: 'badgeGreen', COMPLETED: 'badgeGreen', FAILED: 'badgeRed', REVERSED: 'badgeRed' };

// `tx` lets the badge tell a sell from a crypto withdrawal, which share the type "SELL";
// `type` alone still works for rows that aren't requests.
export function StatusBadge({ status, type, tx }) {
  const kind = tx ? kindOf(tx) : type;
  return <span className={`${styles.statBadge} ${styles[STATUS_TONE[status]] || styles.badgeBlue}`}>{statusLabel(status, kind)}</span>;
}

const DONE_MESSAGES = {
  approve: 'Deposit approved and credited',
  reject: 'Request rejected',
  claim: 'Request claimed: USDT locked, ready to pay',
  release: 'Released back to the queue',
  pay: 'Payout recorded',
  reverse: 'Deposit reversed and taken back',
};

// Taking back an approved deposit: a reason and the admin's password
function ReverseForm({ tx, busy, onCancel, onSubmit }) {
  const security = useFetch('/api/admin/security');
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  return (
    <div className={styles.drawerForm}>
      <p style={{ margin: 0, color: '#e2e8f0', fontSize: 13 }}>
        This takes <b>{fmtUsdt(tx.amount)}</b> back from the user&apos;s balance. Referral commission paid on it is taken back as far as the earners&apos; balances allow, and the agent&apos;s commission is reversed.
      </p>
      <label className={styles.formLabel} htmlFor="reverse-deposit-reason">Reason (shown in the history)</label>
      <textarea id="reverse-deposit-reason" className={styles.input} rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      <ConfirmFields idPrefix="reverse" password={password} onPassword={setPassword} code={code} onCode={setCode} withCode={Boolean(security.data?.twoFactor?.enabled)} />
      <div className={styles.drawerActions}>
        <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onCancel} disabled={busy}>Cancel</button>
        <button className={`${styles.btn} ${styles.btnDanger}`} onClick={() => onSubmit({ reason: reason.trim(), confirm: { password, code } })} disabled={busy || !reason.trim() || !password}>
          {busy ? <Icon name="spinner" /> : <Icon name="undo" />} Reverse deposit
        </button>
      </div>
    </div>
  );
}

const TIMELINE_LABELS = { SUBMITTED: 'Submitted', PENDING: 'Back in queue', PROCESSING: 'Processing started', FAILED: 'Rejected', REVERSED: 'Reversed' };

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

export default function RequestDrawer({ id, intent, onClose, onChanged }) {
  const { admin, refreshQueue } = useAdmin();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState(null); // null | 'approve' | 'reject' | 'pay'
  const [reason, setReason] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [note, setNote] = useState('');
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`/api/admin/requests/${id}`, { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Failed to load request');
      setData(body);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    setData(null);
    setMode(['approve', 'reject', 'pay'].includes(intent) ? intent : null);
    setReason(''); setCustomReason(''); setNote(''); setUtr('');
    if (id) load();
  }, [id, intent, load]);

  const act = async (action, extra = {}) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/requests/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Action failed');
      showToast(DONE_MESSAGES[action], 'success');
      setMode(null); setReason(''); setCustomReason(''); setNote(''); setUtr('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
      // Refresh either way: on a conflict the request may have been handled by someone else
      await load();
      onChanged?.();
      refreshQueue?.();
    }
  };

  const tx = data?.request;
  // What this request is to a reviewer: a deposit, a sell (INR to a bank) or a crypto
  // withdrawal. Sells and withdrawals share the stored type "SELL".
  const kind = tx ? kindOf(tx) : null;
  const isDeposit = kind === 'DEPOSIT';
  const isWithdrawal = Boolean(tx) && isCryptoPayout(tx);
  const payoutRule = tx && !isDeposit ? payoutRefRule(tx) : null;
  const payoutCheck = tx && !isDeposit ? validatePayoutRef(tx, utr) : null;
  const isOpen = tx && ['PENDING', 'PROCESSING'].includes(tx.status);
  const claimedByOther = tx?.status === 'PROCESSING' && !admin?.isAdmin && tx.claimedBy?.email !== admin?.email;
  const canAct = isOpen && !claimedByOther;
  const finalReason = reason === '__other' ? customReason.trim() : reason;
  const cleanUtr = payoutCheck ? payoutCheck.ref : utr.replace(/\s/g, '').toUpperCase();

  let footer = null;
  if (isDeposit && tx.status === 'SUCCESS' && admin?.isAdmin) {
    footer = mode === 'reverse'
      ? <ReverseForm tx={tx} busy={busy} onCancel={() => setMode(null)} onSubmit={(extra) => act('reverse', extra)} />
      : (
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnDanger}`} onClick={() => setMode('reverse')} disabled={busy}><Icon name="undo" /> Reverse deposit</button>
        </div>
      );
  } else if (canAct && mode === 'reject') {
    footer = (
      <div className={styles.drawerForm}>
        <label className={styles.formLabel}>Reason (shown to the user)</label>
        <select className={styles.filterSelect} value={reason} onChange={(e) => setReason(e.target.value)} style={{ width: '100%' }}>
          <option value="">Choose a reason…</option>
          {(REJECT_REASONS[kind] || REJECT_REASONS.SELL).map((r) => <option key={r} value={r}>{r}</option>)}
          <option value="__other">Other…</option>
        </select>
        {reason === '__other' && (
          <input className={styles.input} value={customReason} onChange={(e) => setCustomReason(e.target.value)} placeholder="Describe the reason" maxLength={200} />
        )}
        <textarea className={styles.input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Extra note for the user (optional)" rows={2} maxLength={300} style={{ minHeight: 0 }} />
        {tx.status === 'PROCESSING' && <p className={styles.formHint}>The locked {fmtUsdt(tx.amount)} will be returned to the user's balance.</p>}
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setMode(null)} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnDanger}`} onClick={() => act('reject', { reason: finalReason, note: note.trim() })} disabled={busy || !finalReason}>
            {busy ? <Icon name="spinner" /> : <Icon name="times" />} Reject request
          </button>
        </div>
      </div>
    );
  } else if (canAct && mode === 'pay') {
    footer = (
      <div className={styles.drawerForm}>
        <label className={styles.formLabel}>
          {isWithdrawal
            ? `${payoutRule.label} that sent ${fmtUsdt(tx.netAmount || tx.amount)}`
            : `${paymentMethodOf(tx) ? `${paymentMethodOf(tx)} bank` : 'Bank'} reference (UTR) of the ${fmtInr(tx.inrAmount)} transfer`}
        </label>
        <input
          className={`${styles.input} ${styles.mono}`}
          value={utr}
          onChange={(e) => setUtr(e.target.value)}
          placeholder={isWithdrawal ? 'Paste the transaction hash' : 'e.g. 412345678901'}
          maxLength={isWithdrawal ? 140 : 40}
          autoFocus
        />
        <textarea className={styles.input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" rows={2} maxLength={300} style={{ minHeight: 0 }} />
        {tx.status === 'PENDING' && <p className={styles.formHint}>This also claims the request and deducts {fmtUsdt(tx.amount)} from the user's balance.</p>}
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setMode(null)} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => act('pay', { utr: cleanUtr, note: note.trim() })} disabled={busy || !payoutCheck?.ok}>
            {busy ? <Icon name="spinner" /> : <Icon name="check" />} {isWithdrawal ? 'Confirm sent' : 'Confirm payout'}
          </button>
        </div>
      </div>
    );
  } else if (canAct && mode === 'approve') {
    footer = (
      <div className={styles.drawerForm}>
        <p style={{ margin: 0, color: '#e2e8f0', fontSize: 13 }}>
          Credit <b>{fmtUsdt(tx.amount)}</b> to {data.user?.fullName || 'this user'}'s balance? Only approve once you've confirmed the transfer on the blockchain.
        </p>
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setMode(null)} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => act('approve')} disabled={busy}>
            {busy ? <Icon name="spinner" /> : <Icon name="check" />} Yes, approve
          </button>
        </div>
      </div>
    );
  } else if (canAct) {
    footer = (
      <div className={styles.drawerActions}>
        <button className={`${styles.btn} ${styles.btnDanger}`} onClick={() => setMode('reject')} disabled={busy}>
          <Icon name="times" /> Reject
        </button>
        {isDeposit ? (
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setMode('approve')} disabled={busy}>
            <Icon name="check" /> Approve deposit
          </button>
        ) : (
          <>
            {tx.status === 'PENDING' ? (
              <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => act('claim')} disabled={busy} title="Lock the USDT and mark this as being paid by you">
                <Icon name="hand-paper" /> Start processing
              </button>
            ) : (
              <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => act('release')} disabled={busy} title="Return it to the pending queue and unlock the USDT">
                <Icon name="undo" /> Release
              </button>
            )}
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setMode('pay')} disabled={busy}>
              <Icon name="check" /> Mark as paid
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <Drawer
      open={Boolean(id)}
      onClose={onClose}
      title={tx ? (isDeposit ? 'Deposit request' : isWithdrawal ? 'Withdrawal request' : 'Sell request') : 'Request'}
      subtitle={tx ? `${shortId(tx._id)} · submitted ${fmtDateTime(tx.createdAt)} (${timeAgo(tx.createdAt)})` : null}
      headerExtra={tx && <StatusBadge status={tx.status} tx={tx} />}
      footer={footer}
    >
      {error && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}><Icon name="exclamation-triangle" /></div>
          <div className={styles.emptyTitle}>{error}</div>
        </div>
      )}
      {!data && !error && <div className={styles.loadingState}><div className={styles.spinner} /></div>}

      {tx && (
        <>
          {/* Amount */}
          <div className={styles.amountHero}>
            {isDeposit ? (
              <>
                <div className={styles.amountHeroValue}>{fmtUsdt(tx.amount)}</div>
                <div className={styles.amountHeroSub}>via {tx.network || 'unknown network'}</div>
              </>
            ) : (
              <>
                {tx.inrAmount != null ? (
                  <>
                    <div className={styles.amountHeroValue}>
                      {fmtInr(tx.inrAmount)} <CopyButton value={tx.inrAmount} label="Copy INR amount" />
                    </div>
                    <div className={styles.amountHeroSub}>
                      payout for {fmtUsdt(tx.amount)}
                      {tx.fee > 0 && ` (Fee: ${fmtUsdt(tx.fee)}, Net: ${fmtUsdt(tx.netAmount || (tx.amount - tx.fee))})`}
                      {payoutText(tx).includes(' at ') ? ` · ${payoutText(tx).split(' at ')[1]}` : ''}
                    </div>
                  </>
                ) : (
                  <>
                    <div className={styles.amountHeroValue}>{fmtUsdt(tx.netAmount || tx.amount)}</div>
                    <div className={styles.amountHeroSub}>
                      {tx.network && tx.network !== 'BANK' ? `Crypto withdrawal via ${tx.network}` : NO_RATE_TEXT}
                      {tx.fee > 0 && ` · Fee: ${fmtUsdt(tx.fee)} · Gross: ${fmtUsdt(tx.amount)}`}
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          {claimedByOther && (
            <div className={styles.infoCard}>
              <Icon name="user-clock" style={{ color: 'var(--info)', marginTop: 2 }} />
              <span>Being processed by <b>{tx.claimedBy.email}</b> since {timeAgo(tx.claimedAt)}.</span>
            </div>
          )}

          {data.warnings?.length > 0 && isOpen && (
            <div className={styles.warningBox}>
              {data.warnings.map((w) => (
                <div key={w} className={styles.warningItem}>
                  <Icon name="exclamation-triangle" /> {w}
                </div>
              ))}
            </div>
          )}

          {isDeposit ? (
            <Section title="Deposit details">
              <KV label="Network">{tx.network}</KV>
              <KV label="Txid" copy={tx.txnId} mono>
                {tx.txnId ? (
                  explorerUrl(tx.network, tx.txnId) ? (
                    <a href={explorerUrl(tx.network, tx.txnId)} target="_blank" rel="noopener noreferrer" className={styles.link}>
                      {tx.txnId.slice(0, 10)}…{tx.txnId.slice(-8)} <Icon name="external-link-alt" style={{ fontSize: 10 }} />
                    </a>
                  ) : tx.txnId
                ) : 'Not provided'}
              </KV>
              <KV label="Deposit ID" copy={tx.depositId} mono>{tx.depositId}</KV>
              <KV label="Sent to" copy={tx.address} mono>{tx.address}</KV>
            </Section>
          ) : tx.network && tx.network !== 'BANK' ? (
            <Section title="Crypto payout details">
              <KV label="Network">{tx.network}</KV>
              <KV label="Recipient wallet address" copy={tx.address} mono>{tx.address}</KV>
              <KV label="Gross amount requested">{fmtUsdt(tx.amount)}</KV>
              {tx.fee > 0 && <KV label="Withdrawal fee deducted">{fmtUsdt(tx.fee)}</KV>}
              <KV label="Net USDT to send">{fmtUsdt(tx.netAmount || (tx.amount - (tx.fee || 0)))}</KV>
              {tx.payoutRef && <KV label="Transfer TXID / UTR" copy={tx.payoutRef} mono>{tx.payoutRef}</KV>}
            </Section>
          ) : (
            <Section title="Bank payout details">
              <KV label="Payee name" copy={tx.bankDetails?.payeeName}>{tx.bankDetails?.payeeName}</KV>
              <KV label="Account no" copy={tx.bankDetails?.accountNo} mono>{tx.bankDetails?.accountNo}</KV>
              <KV label="IFSC" copy={tx.bankDetails?.ifsc} mono>{tx.bankDetails?.ifsc}</KV>
              <KV label="Bank">{tx.bankDetails?.bankName}</KV>
              <KV label="Payment method">{paymentMethodOf(tx) || '—'}</KV>
              {tx.fee > 0 && <KV label="Withdrawal fee">{fmtUsdt(tx.fee)} (Gross: {fmtUsdt(tx.amount)})</KV>}
              {tx.netAmount != null && <KV label="Net USDT converted">{fmtUsdt(tx.netAmount)}</KV>}
              {tx.payoutRef && <KV label="UTR" copy={tx.payoutRef} mono>{tx.payoutRef}</KV>}
            </Section>
          )}

          <Section title="User">
            <KV label="Name">
              {adminCan(admin, 'viewUsers') ? (
                <Link href={`/admin/users/${tx.userId}`} className={styles.link}>{data.user?.fullName || 'Unnamed user'}</Link>
              ) : (data.user?.fullName || 'Unnamed user')}
            </KV>
            <KV label="Mobile" copy={data.user?.mobile}>{data.user?.mobile ? `+91 ${data.user.mobile}` : null}</KV>
            {data.user?.email && <KV label="Email">{data.user.email}</KV>}
            {data.agentCommission && (
              <KV label={data.agentCommission.status === 'PREVIEW' ? 'Agent earns on approval' : 'Agent commission'}>
                {`${fmtUsdt(data.agentCommission.amount)} (${data.agentCommission.percent}%) · ${data.agentCommission.email}${data.agentCommission.status === 'REVERSED' ? ' · reversed' : ''}`}
              </KV>
            )}
            <KV label="Joined">{data.user?.createdAt ? `${fmtDateTime(data.user.createdAt)} (${timeAgo(data.user.createdAt)})` : null}</KV>
            <div className={styles.miniStats}>
              <div><span>Available</span><b>{fmtUsdt(data.wallet.usdtAvailable)}</b></div>
              <div><span>Deposits approved</span><b>{data.summary.deposits.approved} · {fmtUsdt(data.summary.deposits.amount)}</b></div>
              <div><span>Withdrawals paid</span><b>{data.summary.withdrawals.paid} · {fmtUsdt(data.summary.withdrawals.amount)}</b></div>
              <div><span>Rejected</span><b>{data.summary.deposits.rejected + data.summary.withdrawals.rejected}</b></div>
            </div>
          </Section>

          <Section title="Timeline">
            <ol className={styles.timeline}>
              {data.timeline.map((step, i) => (
                <li key={i} className={styles.timelineItem} data-status={step.status}>
                  <div className={styles.timelineTitle}>
                    {step.status === 'SUCCESS' ? (isDeposit ? 'Approved' : isWithdrawal ? 'Sent' : 'Paid') : TIMELINE_LABELS[step.status] || statusLabel(step.status, kind)}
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
