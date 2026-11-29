'use client';
import { Fragment, useState } from 'react';
import Icon from './Icon';
import Link from 'next/link';
import styles from '../admin.module.css';
import { useFetch, sendJson } from './useFetch';
import DataTable, { Pagination } from './DataTable';
import { StatusTabs } from './ListControls';
import RequestDrawer, { StatusBadge } from './RequestDrawer';
import CopyButton from './CopyButton';
import Modal from './Modal';
import { AuditBadge, AuditChanges } from './AuditBits';
import { useToast } from '@/app/components/ToastProvider';
import { ADJUSTMENT_REASONS, LEDGER_KINDS } from '@/lib/adminConstants';
import { EmptyState, SkeletonLines, LoadError } from './States';
import { fmtUsdt, fmtInr, payoutText, fmtDateTime, timeAgo, shortHash } from './format';
import { userContact } from './userLabel';

const TYPE_LABELS = { DEPOSIT: 'Deposit', SELL: 'Sell', WITHDRAW: 'Withdrawal', ADMIN_CREDIT: 'Admin credit', ADMIN_DEBIT: 'Admin debit' };
const QUEUE = { DEPOSIT: 'deposits', SELL: 'sells', WITHDRAW: 'withdrawals' };
const EPS = 1e-6;

// Where a deposit or withdrawal opens in its queue
const queueOf = (tx) => tx?.kind || tx?.type;
export const requestLink = (tx) => (tx && QUEUE[queueOf(tx)] ? `/admin/${QUEUE[queueOf(tx)]}?status=all&open=${tx._id}` : null);
const nameWords = (s) => String(s || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length > 1);

// +25 USDT / −300 USDT; the sign carries the direction, the colour repeats it
export function SignedUsdt({ value }) {
  const n = Number(value || 0);
  return <span className={n >= 0 ? styles.amountIn : styles.amountOut}>{n >= 0 ? '+' : '−'}{fmtUsdt(Math.abs(n))}</span>;
}

export function Panel({ title, icon, action, flush, children }) {
  return (
    <section className={styles.sectionCard}>
      <header className={styles.cardHeader}>
        <h3 className={styles.cardTitle}>
          {icon && <Icon name={icon} style={{ color: 'var(--accent-1)', marginRight: 8 }} />}
          {title}
        </h3>
        {action}
      </header>
      <div className={flush ? undefined : styles.panelBody}>{children}</div>
    </section>
  );
}

// ── Wallet: balance and the running ledger ──────────────────────────────

function GapRow({ amount, children }) {
  return (
    <tr className={styles.ledgerGap}>
      <td colSpan={5}><Icon name="exclamation-triangle" /> <SignedUsdt value={amount} /> {children}</td>
    </tr>
  );
}

function LedgerRow({ entry }) {
  const kind = LEDGER_KINDS[entry.kind] || { label: entry.kind, icon: 'circle' };
  const tx = entry.transactionId; // populated
  const href = requestLink(tx);
  const from = entry.fromUserId; // populated, referral lines only
  return (
    <tr>
      <td data-label="Date">
        <div style={{ color: '#e2e8f0' }}>{fmtDateTime(entry.createdAt)}</div>
        <div className={styles.cellSub}>{timeAgo(entry.createdAt)}</div>
      </td>
      <td data-label="What">
        <div style={{ color: '#e2e8f0', fontWeight: 600 }}>
          <Icon name={kind.icon} style={{ width: 16, color: 'var(--text-muted)' }} /> {kind.label}
          {entry.category && <span style={{ color: '#cbd5e1', fontWeight: 500 }}> · {ADJUSTMENT_REASONS[entry.category]?.label || entry.category}</span>}
        </div>
        <div className={styles.cellSub}>
          {href && <Link href={href} className={styles.link}>{tx.depositId}</Link>}
          {from && <>from <Link href={`/admin/users/${from._id}`} className={styles.link}>{from.fullName || userContact(from)}</Link></>}
          {entry.note && <span>{href || from ? ' · ' : ''}{entry.note}</span>}
        </div>
      </td>
      <td data-label="Change" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><SignedUsdt value={entry.amount} /></td>
      <td data-label="Balance after" style={{ textAlign: 'right', whiteSpace: 'nowrap', color: '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>{fmtUsdt(entry.balanceAfter)}</td>
      <td data-label="By" className={styles.cellSub} style={{ marginTop: 0 }}>{entry.actor?.email || 'Automatic'}</td>
    </tr>
  );
}

export function WalletTab({ user, version, onAdjust }) {
  const [page, setPage] = useState(1);
  const { data, loading, error } = useFetch(`/api/admin/users/${user._id}/ledger?page=${page}&v=${version}`);
  const rows = data?.rows || [];
  const unrecorded = page === 1 && data && Math.abs(data.unrecorded) > EPS ? data.unrecorded : 0;
  const opening = data?.openingBalance != null && Math.abs(data.openingBalance) > EPS ? data.openingBalance : 0;

  return (
    <>
      <div className={styles.walletSummary}>
        <div>
          <div className={styles.statLabel}>Available balance</div>
          <div className={styles.walletBalance}>{fmtUsdt(user.wallet.usdtAvailable)}</div>
          <div className={styles.cellSub}>Deposited {fmtUsdt(user.wallet.usdtDeposited)} · Withdrawn {fmtUsdt(user.wallet.usdtWithdrawn)}</div>
        </div>
        {onAdjust && <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={onAdjust}><Icon name="sliders-h" /> Adjust balance</button>}
      </div>

      <Panel title="Ledger" icon="list-ul" flush action={<span className={styles.cellSub} style={{ marginTop: 0 }}>Every change to the available balance, newest first</span>}>
        {error ? <LoadError message={error} /> : !data ? <SkeletonLines /> : (
          <div className={styles.tableContainer} style={{ maxHeight: 'none', opacity: loading ? 0.6 : 1 }}>
            <table className={`${styles.table} ${styles.stackTable}`}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>What happened</th>
                  <th style={{ textAlign: 'right' }}>Change</th>
                  <th style={{ textAlign: 'right' }}>Balance after</th>
                  <th>By</th>
                </tr>
              </thead>
              <tbody>
                {unrecorded !== 0 && (
                  <GapRow amount={unrecorded}>
                    {rows.length ? 'changed since the last line without a record' : 'of this balance is from before itemised history started'}
                  </GapRow>
                )}
                {rows.map((entry) => (
                  <Fragment key={entry._id}>
                    <LedgerRow entry={entry} />
                    {entry.gapBefore !== 0 && <GapRow amount={entry.gapBefore}>changed before this line without a record</GapRow>}
                  </Fragment>
                ))}
                {opening !== 0 && (
                  <tr className={styles.ledgerOpening}>
                    <td colSpan={3}>Opening balance, before itemised history</td>
                    <td data-label="Balance" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmtUsdt(opening)}</td>
                    <td data-empty />
                  </tr>
                )}
                {!rows.length && !unrecorded && (
                  <tr><td colSpan={5}><EmptyState compact icon="list-ul" title="No balance changes yet" /></td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {data?.total > data?.pageSize && <Pagination page={page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} />}
    </>
  );
}

// ── Transactions ────────────────────────────────────────────────────────

const TX_TABS = [
  { id: '', label: 'All' },
  { id: 'DEPOSIT', label: 'Deposits' },
  { id: 'SELL', label: 'Sells' },
  { id: 'WITHDRAW', label: 'Withdrawals' },
  { id: 'ADMIN_CREDIT,ADMIN_DEBIT', label: 'Adjustments' },
];
const TX_PAGE = 20;

export function TransactionsTab({ user, onChanged }) {
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  // SELL and WITHDRAW are one stored type split by channel; everything else filters by type
  const typeQuery = type === 'SELL' ? '&type=SELL&channel=BANK'
    : type === 'WITHDRAW' ? '&type=SELL&channel=CRYPTO'
    : type ? `&type=${type}` : '';
  const { data, loading, error, reload } = useFetch(`/api/admin/transactions?userId=${user._id}&page=${page}&pageSize=${TX_PAGE}${typeQuery}`);

  const columns = [
    {
      key: 'createdAt', label: 'Date', render: (t) => (
        <>
          <div style={{ color: '#e2e8f0' }}>{fmtDateTime(t.createdAt)}</div>
          <div className={styles.cellSub}>{timeAgo(t.createdAt)}</div>
        </>
      ),
    },
    { key: 'type', label: 'Type', render: (t) => <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{TYPE_LABELS[queueOf(t)] || t.type}</span> },
    {
      key: 'amount', label: 'Amount', align: 'right', render: (t) => (
        <>
          <div style={{ color: '#f1f5f9', fontWeight: 700 }}>{fmtUsdt(t.amount)}</div>
          {(t.kind || t.type) === 'SELL' ? <div className={styles.cellSub}>{payoutText(t)}</div> : null}
        </>
      ),
    },
    { key: 'status', label: 'Status', render: (t) => <StatusBadge status={t.status} tx={t} /> },
    {
      key: 'ref', label: 'Reference', render: (t) => (
        <>
          <div className={styles.mono} style={{ color: '#cbd5e1' }}>{t.depositId}</div>
          {(t.payoutRef || t.txnId || t.description) && (
            <div className={`${styles.cellSub} ${t.payoutRef || t.txnId ? styles.mono : ''}`}>
              {t.payoutRef ? `UTR ${t.payoutRef}` : t.txnId ? shortHash(t.txnId) : t.description}
            </div>
          )}
        </>
      ),
    },
    { key: 'open', label: '', align: 'right', render: (t) => (QUEUE[queueOf(t)] ? <Icon name="chevron-right" style={{ color: 'var(--text-muted)' }} /> : null) },
  ];

  return (
    <>
      <StatusTabs tabs={TX_TABS} value={type} onChange={(next) => { setType(next); setPage(1); }} />
      <DataTable
        columns={columns}
        rows={data?.rows}
        loading={loading}
        error={error}
        emptyIcon="receipt"
        emptyTitle="No transactions"
        onRowClick={(t) => QUEUE[queueOf(t)] && setOpenId(t._id)}
        activeKey={openId}
      />
      <Pagination page={page} pageSize={TX_PAGE} total={data?.total || 0} onPageChange={setPage} />
      <RequestDrawer id={openId} onClose={() => setOpenId(null)} onChanged={() => { reload(); onChanged(); }} />
    </>
  );
}

// ── Bank accounts ───────────────────────────────────────────────────────

export function BanksTab({ user, onChanged, canEdit }) {
  const { showToast } = useToast();
  const [removing, setRemoving] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try {
      await sendJson(`/api/admin/users/${user._id}/bank-cards/${removing._id}`, { method: 'DELETE', body: { reason } });
      showToast('Bank account removed', 'success');
      setRemoving(null);
      setReason('');
      onChanged();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  if (!user.bankCards.length) return <EmptyState compact icon="university" title="No bank accounts" desc="The user hasn't added a bank account yet." />;
  const holder = nameWords(user.fullName);
  return (
    <div className={styles.bankGrid}>
      {user.bankCards.map((card) => {
        const payee = nameWords(card.payeeName);
        const mismatch = holder.length && payee.length && !payee.some((w) => holder.includes(w));
        return (
          <article key={card._id} className={styles.bankCard}>
            <header className={styles.bankCardHead}>
              <div style={{ minWidth: 0 }}>
                <div className={styles.bankName}><Icon name="university" /> {card.bankName}</div>
                <div className={styles.cellSub}>Added {fmtDateTime(card.createdAt)}</div>
              </div>
              {card.isSelected && <span className={`${styles.statBadge} ${styles.badgeBlue}`}>Default for selling</span>}
            </header>
            <div className={styles.kvRow}><span className={styles.kvLabel}>Account number</span><span className={`${styles.kvValue} ${styles.mono}`}>{card.accountNo}<CopyButton value={card.accountNo} label="Copy account number" /></span></div>
            <div className={styles.kvRow}><span className={styles.kvLabel}>IFSC</span><span className={`${styles.kvValue} ${styles.mono}`}>{card.ifsc}<CopyButton value={card.ifsc} label="Copy IFSC" /></span></div>
            <div className={styles.kvRow}><span className={styles.kvLabel}>Account holder</span><span className={styles.kvValue}>{card.payeeName || '—'}</span></div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>Paid to this account</span>
              <span className={styles.kvValue}>{card.payouts.count ? `${fmtInr(card.payouts.inr)} · ${card.payouts.count} payout${card.payouts.count > 1 ? 's' : ''}` : 'No payouts yet'}</span>
            </div>
            {mismatch ? (
              <div className={styles.warningItem} style={{ marginTop: 10 }}>
                <Icon name="exclamation-triangle" /> Holder name doesn&apos;t match the user&apos;s name ({user.fullName}).
              </div>
            ) : null}
            {canEdit && (
              <button className={`${styles.btn} ${styles.btnDanger}`} style={{ marginTop: 12 }} onClick={() => { setRemoving(card); setReason(''); }}>
                <Icon name="trash" /> Remove account
              </button>
            )}
          </article>
        );
      })}
      <Modal
        isOpen={Boolean(removing)}
        onClose={() => !busy && setRemoving(null)}
        title="Remove this bank account?"
        footer={(
          <>
            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => setRemoving(null)} disabled={busy}>Cancel</button>
            <button className={`${styles.btn} ${styles.btnDanger}`} onClick={remove} disabled={busy || !reason.trim()}>Remove account</button>
          </>
        )}
      >
        <p className={styles.formHint} style={{ marginTop: 0, marginBottom: 12 }}>
          {removing?.bankName} account ending {String(removing?.accountNo || '').slice(-4)}. The user can no longer sell to it. Open withdrawals keep the details they were requested with, and the user can add an account again.
        </p>
        <label className={styles.formLabel} htmlFor="bank-reason">Reason</label>
        <textarea id="bank-reason" className={styles.formInput} rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </div>
  );
}

// ── Referrals ───────────────────────────────────────────────────────────

function PersonLink({ person }) {
  return (
    <>
      <Link href={`/admin/users/${person._id}`} className={styles.link}>{person.fullName || userContact(person)}</Link>
      {person.status === 'SUSPENDED' && <span className={`${styles.statBadge} ${styles.badgeRed}`} style={{ marginLeft: 6 }}>Suspended</span>}
    </>
  );
}

export function ReferralsTab({ user }) {
  const { data, error } = useFetch(`/api/admin/users/${user._id}/referrals`);
  const referrer = user.referrer;
  const total = data?.referredTotal ?? user.stats.referred;

  return (
    <div className={styles.profileGrid}>
      <div>
        <Panel title="Referred by" icon="user-tag">
          {referrer ? (
            <div className={styles.kvRow} style={{ borderBottom: 'none' }}>
              <span><PersonLink person={referrer} /></span>
              <span className={`${styles.kvValue} ${styles.mono}`}>{referrer.referralCode}</span>
            </div>
          ) : user.referredBy ? (
            <p className={styles.cellSub} style={{ margin: 0 }}>The referring account no longer exists.</p>
          ) : (
            <p className={styles.cellSub} style={{ margin: 0 }}>Signed up without a referral code.</p>
          )}
        </Panel>
        <Panel title="Commission earned" icon="gift">
          {error ? <LoadError message={error} /> : !data ? <SkeletonLines /> : (
            <>
              <div className={styles.walletBalance} style={{ fontSize: 24 }}>{fmtUsdt(data.totalCommission)}</div>
              {data.byLevel.length ? data.byLevel.map((l) => (
                <div key={l.level} className={styles.kvRow}>
                  <span className={styles.kvLabel}>Level {l.level}</span>
                  <span className={styles.kvValue}>{fmtUsdt(l.amount)} · {l.count} payment{l.count > 1 ? 's' : ''}</span>
                </div>
              )) : <p className={styles.cellSub}>No commission yet.</p>}
            </>
          )}
        </Panel>
      </div>
      <div>
        <Panel
          title={`People they referred (${total})`}
          icon="user-friends"
          flush
          action={total ? <Link href={`/admin/users?referrer=${user._id}`} className={styles.viewAllBtn}>Open in Users <Icon name="arrow-right" style={{ fontSize: 10 }} /></Link> : null}
        >
          {error ? <LoadError message={error} /> : !data ? <SkeletonLines /> : data.referred.length ? (
            <ul className={styles.miniList}>
              {data.referred.map((p) => (
                <li key={p._id} className={styles.miniListRow}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <PersonLink person={p} />
                    <div className={styles.cellSub}>Joined {fmtDateTime(p.createdAt)}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: '#e2e8f0', fontWeight: 600 }}>{fmtUsdt(p.commission)}</div>
                    <div className={styles.cellSub}>earned from them</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : <EmptyState compact icon="user-friends" title="Hasn't referred anyone yet" />}
        </Panel>
        <Panel title="Latest commissions" icon="coins" flush>
          {error ? <LoadError message={error} /> : !data ? <SkeletonLines /> : data.commissions.length ? (
            <ul className={styles.miniList}>
              {data.commissions.map((c) => (
                <li key={c._id} className={styles.miniListRow}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {c.fromUser ? <PersonLink person={c.fromUser} /> : <span className={styles.cellSub}>Deleted user</span>}
                    <div className={styles.cellSub}>Level {c.level} · {c.commissionPercent}% · {fmtDateTime(c.createdAt)}</div>
                  </div>
                  <span className={styles.amountIn}>+{fmtUsdt(c.amount)}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyState compact icon="coins" title="No commission yet" />}
        </Panel>
      </div>
    </div>
  );
}

// ── Activity (audit log entries about this user) ────────────────────────

const auditLink = (log) => {
  if (log.targetType !== 'transaction') return null;
  if (log.action.startsWith('DEPOSIT')) return `/admin/deposits?status=all&open=${log.targetId}`;
  if (log.action.startsWith('WITHDRAWAL')) return `/admin/withdrawals?status=all&open=${log.targetId}`;
  if (log.action.startsWith('SELL')) return `/admin/sells?status=all&open=${log.targetId}`;
  return null;
};

export function ActivityTab({ user, version }) {
  const [page, setPage] = useState(1);
  const { data, loading, error } = useFetch(`/api/admin/users/${user._id}/activity?page=${page}&v=${version}`);
  if (error) return <LoadError message={error} />;
  if (!data) return <SkeletonLines />;
  if (!data.rows.length) return <EmptyState compact icon="history" title="No admin activity yet" desc="Approvals, payouts, adjustments, status changes and notes about this user show up here." />;
  return (
    <>
      <Panel title="Admin activity" icon="history" flush>
        <ul className={styles.miniList} style={{ opacity: loading ? 0.6 : 1 }}>
          {data.rows.map((log) => {
            const href = auditLink(log);
            return (
              <li key={log._id} className={styles.miniListRow} style={{ alignItems: 'flex-start' }}>
                <div style={{ width: 150, flexShrink: 0 }}><AuditBadge action={log.action} /></div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ color: '#cbd5e1', wordBreak: 'break-word' }}>{log.summary || '—'}</div>
                  {href && <Link href={href} className={styles.link} style={{ fontSize: 12 }}>Open request <Icon name="arrow-right" style={{ fontSize: 10 }} /></Link>}
                  <AuditChanges changes={log.changes} />
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ color: '#e2e8f0', fontSize: 12 }}>{log.actorEmail || '—'}</div>
                  <div className={styles.cellSub} title={fmtDateTime(log.createdAt)}>{timeAgo(log.createdAt)}</div>
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>
      {data.total > data.pageSize && <Pagination page={page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} />}
    </>
  );
}

// ── Internal notes ──────────────────────────────────────────────────────

const NOTE_MAX = 2000;

export function NotesTab({ user, onChanged, canEdit }) {
  const { showToast } = useToast();
  const url = `/api/admin/users/${user._id}/notes`;
  const { data, error, reload } = useFetch(url);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(null);

  const add = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await sendJson(url, { body: { text } });
      setText('');
      reload();
      onChanged();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (noteId) => {
    try {
      await sendJson(`${url}?noteId=${noteId}`, { method: 'DELETE' });
      setConfirming(null);
      reload();
      onChanged();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <>
      {canEdit && <Panel title="Add a note" icon="pen">
        <textarea
          className={styles.formInput}
          rows={3}
          maxLength={NOTE_MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') add(); }}
          placeholder="Only admins can see notes"
          aria-label="New note"
        />
        <div className={styles.noteFormFoot}>
          <span className={styles.cellSub} style={{ marginTop: 0 }}>{text.length}/{NOTE_MAX} · Ctrl+Enter to save</span>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={add} disabled={busy || !text.trim()}>
            {busy ? <Icon name="spinner" /> : <Icon name="plus" />} Add note
          </button>
        </div>
      </Panel>}
      <Panel title="Notes" icon="sticky-note" flush>
        {error ? <LoadError message={error} /> : !data ? <SkeletonLines /> : data.notes.length ? data.notes.map((note) => (
          <article key={note._id} className={styles.noteItem}>
            <div className={styles.noteMeta}>
              <b>{note.author?.email || 'Unknown'}</b>
              <span title={fmtDateTime(note.createdAt)}>{timeAgo(note.createdAt)}</span>
              {canEdit && <span style={{ marginLeft: 'auto' }}>
                {confirming === note._id ? (
                  <>
                    Delete this note?{' '}
                    <button className={styles.linkBtn} style={{ color: 'var(--danger)' }} onClick={() => remove(note._id)}>Delete</button>{' '}
                    <button className={styles.linkBtn} onClick={() => setConfirming(null)}>Cancel</button>
                  </>
                ) : (
                  <button className={styles.iconBtn} onClick={() => setConfirming(note._id)} aria-label="Delete note" title="Delete note">
                    <Icon name="trash" />
                  </button>
                )}
              </span>}
            </div>
            <p className={styles.noteText}>{note.text}</p>
          </article>
        )) : <EmptyState compact icon="sticky-note" title="No notes yet" desc="Keep context here: calls, checks, why something was done." />}
      </Panel>
    </>
  );
}
