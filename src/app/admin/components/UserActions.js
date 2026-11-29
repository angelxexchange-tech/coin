'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from './Icon';
import styles from '../admin.module.css';
import Drawer from './Drawer';
import { sendJson, useFetch } from './useFetch';
import { ConfirmFields } from './SecurityCards';
import { useToast } from '@/app/components/ToastProvider';
import { ADJUSTMENT_REASONS, SUSPEND_REASONS } from '@/lib/adminConstants';
import { fmtUsdt, fmtDateTime } from './format';

const OTHER = '__other';

// Credit or debit a user's balance with a reason category and an internal note
export function AdjustWalletDrawer({ open, user, onClose, onDone }) {
  const { showToast } = useToast();
  const [type, setType] = useState('CREDIT');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setType('CREDIT'); setAmount(''); setCategory(''); setNote(''); setError('');
  }, [open]);

  const balance = user.wallet?.usdtAvailable ?? 0;
  const value = Number(amount);
  const valid = amount !== '' && Number.isFinite(value) && value > 0;
  const after = valid ? balance + (type === 'CREDIT' ? value : -value) : null;
  const overdraw = type === 'DEBIT' && valid && after < -1e-9;
  const noteMissing = category === 'OTHER' && !note.trim();
  const canSubmit = valid && category && !overdraw && !noteMissing && !busy;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await sendJson('/api/admin/users/adjust-wallet', { body: { userId: user._id, type, amount, category, note: note.trim() } });
      showToast(`${type === 'CREDIT' ? 'Credited' : 'Debited'} ${fmtUsdt(value)}`, 'success');
      onDone();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Adjust balance"
      subtitle={`Available now: ${fmtUsdt(balance)}`}
      width={480}
      footer={(
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${type === 'CREDIT' ? styles.btnPrimary : styles.btnDanger}`} onClick={submit} disabled={!canSubmit}>
            {busy ? <Icon name="spinner" /> : <Icon name="check" />}
            {` ${type === 'CREDIT' ? 'Credit' : 'Debit'}${valid ? ` ${fmtUsdt(value)}` : ''}`}
          </button>
        </div>
      )}
    >
      <div className={styles.formGroup}>
        <div className={styles.segmented} role="group" aria-label="Credit or debit">
          {[['CREDIT', 'Credit (add)'], ['DEBIT', 'Debit (remove)']].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={type === id} className={type === id ? styles.segmentedActive : ''} onClick={() => setType(id)}>{label}</button>
          ))}
        </div>
      </div>

      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="adj-amount">Amount (USDT)</label>
        <input id="adj-amount" className={styles.formInput} type="number" inputMode="decimal" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" autoFocus />
        {overdraw && <p className={styles.formHint} style={{ color: 'var(--danger)' }}>That&apos;s more than the available balance.</p>}
      </div>

      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="adj-reason">Reason</label>
        <select id="adj-reason" className={styles.formInput} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Choose a reason…</option>
          {Object.entries(ADJUSTMENT_REASONS).map(([key, r]) => <option key={key} value={key}>{r.label}</option>)}
        </select>
      </div>

      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="adj-note">Internal note {category === 'OTHER' ? '' : '(optional)'}</label>
        <textarea id="adj-note" className={styles.formInput} rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ticket number, what happened…" />
        <p className={styles.formHint}>Only admins see this note (in the ledger and the audit log).</p>
      </div>

      {valid && category && !overdraw && (
        <div className={styles.previewBox}>
          <div className={styles.kvRow}><span className={styles.kvLabel}>Balance</span><span className={styles.kvValue}>{fmtUsdt(balance)} → {fmtUsdt(after)}</span></div>
          <div className={styles.kvRow}><span className={styles.kvLabel}>The user sees</span><span className={styles.kvValue}>&ldquo;{ADJUSTMENT_REASONS[category].user}&rdquo; in their history</span></div>
        </div>
      )}
      {error && <p className={styles.inlineError} style={{ marginTop: 12 }}><Icon name="exclamation-circle" /> {error}</p>}
    </Drawer>
  );
}

// Name, mobile and email (admins). A new mobile needs the admin's password, since it's the login.
export function EditUserDrawer({ open, user, onClose, onDone }) {
  const { showToast } = useToast();
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const security = useFetch(open ? '/api/admin/security' : null);

  useEffect(() => {
    if (!open) return;
    setFullName(user.fullName || ''); setMobile(user.mobile || ''); setEmail(user.email || '');
    setPassword(''); setCode(''); setError('');
  }, [open, user.fullName, user.mobile, user.email]);

  const mobileChanged = mobile.trim() !== (user.mobile || '');
  const changed = mobileChanged || fullName.trim() !== (user.fullName || '') || email.trim() !== (user.email || '');
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await sendJson(`/api/admin/users/${user._id}`, {
        method: 'PATCH',
        body: { fullName, email, ...(mobileChanged && { mobile, confirm: { password, code } }) },
      });
      showToast('User details saved', 'success');
      onDone();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Edit details"
      subtitle={user.fullName || (user.mobile ? `+91 ${user.mobile}` : user.email)}
      width={480}
      footer={(
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={submit} disabled={busy || !changed || (mobileChanged && !password)}>
            {busy ? <Icon name="spinner" /> : <Icon name="save" />} Save
          </button>
        </div>
      )}
    >
      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="edit-name">Name</label>
        <input id="edit-name" className={styles.formInput} maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} />
      </div>
      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="edit-mobile">Mobile number (their login)</label>
        <input id="edit-mobile" inputMode="numeric" className={styles.formInput} value={mobile} onChange={(e) => setMobile(e.target.value)} />
        {mobileChanged && <p className={styles.formHint}>Check it really is them first. They&apos;re signed out everywhere, and whoever holds the new number can log in to this account and its balance.</p>}
      </div>
      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="edit-email">Email (optional)</label>
        <input id="edit-email" type="email" className={styles.formInput} value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {mobileChanged && <ConfirmFields idPrefix="edit-user" password={password} onPassword={setPassword} code={code} onCode={setCode} withCode={Boolean(security.data?.twoFactor?.enabled)} />}
      {error && <p className={styles.inlineError}><Icon name="exclamation-circle" /> {error}</p>}
    </Drawer>
  );
}

// Put a user under an agent, move them or remove them (admins)
export function AgentDrawer({ open, user, onClose, onDone }) {
  const { showToast } = useToast();
  const [agents, setAgents] = useState(null);
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setChoice(user.agent?._id || ''); setError(''); setAgents(null);
    fetch('/api/admin/agents', { cache: 'no-store' })
      .then((res) => res.json())
      .then((d) => setAgents((d.rows || []).filter((a) => a.active)))
      .catch(() => setError("Couldn't load the agents"));
  }, [open, user.agent?._id]);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await sendJson(`/api/admin/users/${user._id}/agent`, { body: { agentId: choice || null } });
      showToast(choice ? 'Agent updated' : 'Agent removed', 'success');
      onDone();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Change agent"
      subtitle={user.fullName || (user.mobile ? `+91 ${user.mobile}` : user.email)}
      width={480}
      footer={(
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={submit} disabled={busy || !agents || choice === (user.agent?._id || '')}>
            {busy ? <Icon name="spinner" /> : <Icon name="check" />} Save
          </button>
        </div>
      )}
    >
      <div className={styles.formGroup}>
        <label className={styles.formLabel} htmlFor="agent-choice">Agent</label>
        <select id="agent-choice" className={styles.formInput} value={choice} onChange={(e) => setChoice(e.target.value)} disabled={!agents}>
          <option value="">No agent</option>
          {(agents || []).map((a) => <option key={a._id} value={a._id}>{a.email} ({a.commissionPercent}%)</option>)}
        </select>
        <p className={styles.formHint}>Only affects future deposits. Commission already earned stays with the agent who earned it.</p>
      </div>
      {error && <p className={styles.inlineError}><Icon name="exclamation-circle" /> {error}</p>}
    </Drawer>
  );
}

// Suspend (with a reason) or reactivate an account
export function StatusDrawer({ open, user, onClose, onDone }) {
  const { showToast } = useToast();
  const suspended = user.status === 'SUSPENDED';
  const [choice, setChoice] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setChoice(''); setDetails(''); setError('');
  }, [open]);

  const extra = details.trim();
  const reason = suspended ? extra : choice === OTHER ? extra : [choice, extra].filter(Boolean).join(' — ');
  const canSubmit = !busy && (suspended || Boolean(reason));
  const openCount = (user.stats?.openDeposits.count || 0) + (user.stats?.openWithdrawals.count || 0);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await sendJson(`/api/admin/users/${user._id}/status`, { body: { status: suspended ? 'ACTIVE' : 'SUSPENDED', reason } });
      showToast(suspended ? 'Account reactivated' : 'Account suspended', 'success');
      onDone();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={suspended ? 'Reactivate account' : 'Suspend account'}
      subtitle={user.fullName || (user.mobile ? `+91 ${user.mobile}` : user.email)}
      width={480}
      footer={(
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${suspended ? styles.btnPrimary : styles.btnDanger}`} onClick={submit} disabled={!canSubmit}>
            {busy ? <Icon name="spinner" /> : <Icon name={suspended ? 'unlock' : 'ban'} />}
            {suspended ? ' Reactivate account' : ' Suspend account'}
          </button>
        </div>
      )}
    >
      {suspended ? (
        <>
          <div className={styles.previewBox}>
            <div className={styles.kvRow}><span className={styles.kvLabel}>Suspended</span><span className={styles.kvValue}>{fmtDateTime(user.suspension?.at)}</span></div>
            <div className={styles.kvRow}><span className={styles.kvLabel}>By</span><span className={styles.kvValue}>{user.suspension?.by?.email || '—'}</span></div>
            <div className={styles.kvRow}><span className={styles.kvLabel}>Reason</span><span className={styles.kvValue}>{user.suspension?.reason || '—'}</span></div>
          </div>
          <div className={styles.formGroup} style={{ marginTop: 18 }}>
            <label className={styles.formLabel} htmlFor="status-note">Note (optional)</label>
            <textarea id="status-note" className={styles.formInput} rows={3} maxLength={300} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Why the account is being reactivated" />
          </div>
          <p className={styles.formHint}>They can log in and use the app again straight away.</p>
        </>
      ) : (
        <>
          <div className={styles.formGroup}>
            <label className={styles.formLabel} htmlFor="status-reason">Reason</label>
            <select id="status-reason" className={styles.formInput} value={choice} onChange={(e) => setChoice(e.target.value)}>
              <option value="">Choose a reason…</option>
              {SUSPEND_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
              <option value={OTHER}>Other…</option>
            </select>
          </div>
          <div className={styles.formGroup}>
            <label className={styles.formLabel} htmlFor="status-details">Details {choice === OTHER ? '' : '(optional)'}</label>
            <textarea id="status-details" className={styles.formInput} rows={3} maxLength={250} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="What happened" />
            <p className={styles.formHint}>Kept in the audit log. The user only sees that the account is suspended.</p>
          </div>
          <div className={styles.warningBox}>
            <div className={styles.warningItem}><Icon name="sign-out-alt" /> They&apos;re signed out on every device right away.</div>
            <div className={styles.warningItem}><Icon name="lock" /> They can&apos;t log in, deposit or sell until reactivated.</div>
            <div className={styles.warningItem}>
              <Icon name="inbox" />
              {openCount
                ? `Their ${openCount} open request${openCount > 1 ? 's stay' : ' stays'} in the queues, marked as suspended, for you to approve or reject.`
                : 'They have no open requests.'}
            </div>
          </div>
        </>
      )}
      {error && <p className={styles.inlineError} style={{ marginTop: 12 }}><Icon name="exclamation-circle" /> {error}</p>}
    </Drawer>
  );
}

// Permanently erase an account and its data (admins). Irreversible, so it asks for the admin's
// password, the user's own mobile number typed back, and shows exactly what goes and what stays.
export function DeleteUserDrawer({ open, user, onClose }) {
  const { showToast } = useToast();
  const router = useRouter();
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const security = useFetch(open ? '/api/admin/security' : null);

  useEffect(() => {
    if (!open) return;
    setMobile(''); setPassword(''); setCode(''); setError('');
  }, [open]);

  const stats = user.stats || {};
  const openCount = (stats.openDeposits?.count || 0) + (stats.openSells?.count || 0) + (stats.openWithdrawals?.count || 0);
  const balance = user.wallet?.usdtAvailable ?? 0;
  // Accounts from before mobile login have no number to type back, so they are confirmed by
  // whatever does identify them
  const expected = user.mobile || user.email || String(user._id);
  const typedMatches = user.mobile
    ? mobile.replace(/\D/g, '').slice(-10) === user.mobile
    : mobile.trim().toLowerCase() === expected.toLowerCase();
  const canSubmit = !busy && typedMatches && Boolean(password) && !openCount;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await sendJson(`/api/admin/users/${user._id}`, {
        method: 'DELETE',
        body: { mobile, confirm: { password, code } },
      });
      const n = result?.deleted?.transactions ?? 0;
      showToast(`Account deleted — ${n} transaction${n === 1 ? '' : 's'} removed`, 'success');
      // The user page it was opened from no longer exists
      router.replace('/admin/users');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Delete account"
      subtitle={user.fullName || (user.mobile ? `+91 ${user.mobile}` : user.email)}
      width={520}
      footer={(
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnDanger}`} onClick={submit} disabled={!canSubmit}>
            {busy ? <Icon name="spinner" /> : <Icon name="trash" />} Delete permanently
          </button>
        </div>
      )}
    >
      {openCount > 0 ? (
        <div className={styles.warningBox}>
          <div className={styles.warningItem}>
            <Icon name="inbox" />
            {`They have ${openCount} request${openCount > 1 ? 's' : ''} still open. Approve or reject ${openCount > 1 ? 'them' : 'it'} before deleting, or the queues keep work for an account that no longer exists.`}
          </div>
        </div>
      ) : (
        <>
          <div className={styles.warningBox}>
            <div className={styles.warningItem}><Icon name="exclamation-triangle" /> This cannot be undone. There is no restore.</div>
            {balance > 0 && (
              <div className={styles.warningItem}>
                <Icon name="wallet" /> {`Their balance of ${fmtUsdt(balance)} is destroyed with the account. Pay it out first if they are owed it.`}
              </div>
            )}
            <div className={styles.warningItem}><Icon name="sign-out-alt" /> They can sign up again with the same number afterwards, as a new account.</div>
          </div>

          <div className={styles.previewBox} style={{ marginTop: 16 }}>
            <div className={styles.kvRow}><span className={styles.kvLabel}>Deleted</span><span className={styles.kvValue}>Profile, balance, transactions, ledger, bank accounts, crypto wallets, notes, their own referral earnings</span></div>
            <div className={styles.kvRow}><span className={styles.kvLabel}>Kept</span><span className={styles.kvValue}>Audit log, commission other users and agents earned from them</span></div>
            {stats.referred ? (
              <div className={styles.kvRow}><span className={styles.kvLabel}>Referrals</span><span className={styles.kvValue}>{stats.referred} user{stats.referred > 1 ? 's' : ''} stop being linked to them, and stay</span></div>
            ) : null}
          </div>

          <div className={styles.formGroup} style={{ marginTop: 18 }}>
            <label className={styles.formLabel} htmlFor="del-mobile">
              {user.mobile ? 'Type their mobile number to confirm' : `Type ${user.email ? 'their email' : 'the user ID'} to confirm`}
            </label>
            <input id="del-mobile" inputMode={user.mobile ? 'numeric' : 'text'} autoComplete="off" className={styles.formInput} value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder={user.mobile ? `${user.mobile.slice(0, 2)}········` : expected} />
            {mobile && !typedMatches && <p className={styles.formHint} style={{ color: 'var(--danger)' }}>That does not match this account.</p>}
          </div>

          <ConfirmFields idPrefix="delete-user" password={password} onPassword={setPassword} code={code} onCode={setCode} withCode={Boolean(security.data?.twoFactor?.enabled)} />
        </>
      )}
      {error && <p className={styles.inlineError} style={{ marginTop: 12 }}><Icon name="exclamation-circle" /> {error}</p>}
    </Drawer>
  );
}
