'use client';
import { useState } from 'react';
import Icon from './Icon';
import styles from '../admin.module.css';
import CopyButton from './CopyButton';
import { useFetch, sendJson } from './useFetch';
import { useToast } from '@/app/components/ToastProvider';
import { fmtDateTime } from './format';

// Account security for whoever is signed in: credentials, two-factor login, sessions.
// Used by Settings > Security (admins) and My Profile (moderators).

function Card({ title, icon, children }) {
  return (
    <section className={styles.sectionCard}>
      <header className={styles.cardHeader}>
        <h3 className={styles.cardTitle}><Icon name={icon} style={{ color: 'var(--accent-1)', marginRight: 8 }} />{title}</h3>
      </header>
      <div className={styles.panelBody}>{children}</div>
    </section>
  );
}

function Field({ label, hint, id, children }) {
  return (
    <div className={styles.formGroup}>
      <label className={styles.formLabel} htmlFor={id}>{label}</label>
      {children}
      {hint && <p className={styles.formHint}>{hint}</p>}
    </div>
  );
}

// Password plus, when two-factor is on, a code
function ConfirmFields({ idPrefix, password, onPassword, code, onCode, withCode, autoFocus, passwordLabel = 'Your password' }) {
  return (
    <>
      <Field label={passwordLabel} id={`${idPrefix}-password`}>
        <input id={`${idPrefix}-password`} type="password" className={styles.formInput} value={password} onChange={(e) => onPassword(e.target.value)} autoComplete="current-password" autoFocus={autoFocus} />
      </Field>
      {withCode && (
        <Field label="Authenticator code" hint="The 6-digit code from your app, or a recovery code." id={`${idPrefix}-code`}>
          <input id={`${idPrefix}-code`} className={`${styles.formInput} ${styles.mono}`} value={code} onChange={(e) => onCode(e.target.value)} autoComplete="one-time-code" />
        </Field>
      )}
    </>
  );
}

export { ConfirmFields };

export function CredentialsCard({ email: initialEmail, canChangeEmail }) {
  const { showToast } = useToast();
  const status = useFetch('/api/admin/security');
  const [email, setEmail] = useState(initialEmail);
  const [newPassword, setNewPassword] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const emailChanged = canChangeEmail && email.trim().toLowerCase() !== initialEmail.toLowerCase();
  const canSave = !busy && password && (newPassword || emailChanged);

  const save = async () => {
    setBusy(true);
    try {
      const data = await sendJson('/api/admin/profile', {
        body: { currentPassword: password, newPassword: newPassword || undefined, newEmail: emailChanged ? email : undefined, code: code || undefined },
      });
      showToast('Account details updated', 'success');
      setPassword(''); setNewPassword(''); setCode('');
      if (data.emailChanged) window.location.reload(); // the shell shows the email
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Email and password" icon="key">
      <Field label="Email" id="sec-email" hint={canChangeEmail ? undefined : 'Only an administrator can change this.'}>
        <input id="sec-email" type="email" className={styles.formInput} value={email} onChange={(e) => setEmail(e.target.value)} disabled={!canChangeEmail} />
      </Field>
      <Field label="New password (optional)" id="sec-new-password" hint="At least 8 characters. Changing it signs out your other sessions.">
        <input id="sec-new-password" type="password" className={styles.formInput} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
      </Field>
      <ConfirmFields idPrefix="sec" passwordLabel="Current password" password={password} onPassword={setPassword} code={code} onCode={setCode} withCode={status.data?.twoFactor?.enabled} />
      <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={save} disabled={!canSave}>
        {busy ? <Icon name="spinner" /> : <Icon name="save" />} Save changes
      </button>
    </Card>
  );
}

function RecoveryCodes({ codes, onDone }) {
  const text = codes.join('\n');
  const download = () => {
    const url = URL.createObjectURL(new Blob([`CoinSwitch admin recovery codes\nEach works once.\n\n${text}\n`], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'coinswitch-recovery-codes.txt';
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <div className={styles.warningBox} style={{ marginBottom: 14 }}>
        <div className={styles.warningItem}>
          <Icon name="exclamation-triangle" />
          Save these now: they won&apos;t be shown again. Each one gets you in once if you lose your phone.
        </div>
      </div>
      <div className={styles.recoveryGrid}>{codes.map((c) => <code key={c}>{c}</code>)}</div>
      <div className={styles.drawerActions} style={{ justifyContent: 'flex-start', marginTop: 14 }}>
        <span className={`${styles.btn} ${styles.btnSecondary}`}>Copy all <CopyButton value={text} label="Copy recovery codes" /></span>
        <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={download}><Icon name="download" /> Download</button>
        <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={onDone}><Icon name="check" /> I&apos;ve saved them</button>
      </div>
    </>
  );
}

export function TwoFactorCard() {
  const { showToast } = useToast();
  const { data, reload } = useFetch('/api/admin/security');
  const [mode, setMode] = useState(null); // null | start | scan | codes | disable | renew
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState(null);
  const [codes, setCodes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const status = data?.twoFactor;

  const open = (next) => { setMode(next); setPassword(''); setCode(''); setError(''); };
  const act = async (body, then) => {
    setBusy(true);
    setError('');
    try {
      then(await sendJson('/api/admin/security', { body }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const start = () => act({ action: '2fa-start', password }, (res) => { setSetup(res); open('scan'); });
  const confirm = () => act({ action: '2fa-confirm', code: code.trim() }, (res) => { setCodes(res.recoveryCodes); setMode('codes'); setSetup(null); reload(); });
  const disable = () => act({ action: '2fa-disable', password, code: code.trim() }, () => { showToast('Two-factor login is off', 'success'); open(null); reload(); });
  const renew = () => act({ action: 'recovery-renew', password, code: code.trim() }, (res) => { setCodes(res.recoveryCodes); setMode('codes'); reload(); });

  let body;
  if (!status) {
    body = <div className={styles.loadingState} style={{ height: 80 }}><div className={styles.spinner} /></div>;
  } else if (mode === 'codes') {
    body = <RecoveryCodes codes={codes} onDone={() => { setCodes(null); open(null); }} />;
  } else if (mode === 'start') {
    body = (
      <>
        <ConfirmFields idPrefix="tfa" password={password} onPassword={setPassword} autoFocus />
        <div className={styles.drawerActions} style={{ justifyContent: 'flex-start' }}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => open(null)} disabled={busy}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={start} disabled={busy || !password}>Continue</button>
        </div>
      </>
    );
  } else if (mode === 'scan') {
    body = (
      <>
        <p className={styles.formHint} style={{ marginTop: 0, marginBottom: 12 }}>
          Scan this with an authenticator app (Google Authenticator, Authy, 1Password…), then enter the code it shows.
        </p>
        <div className={styles.qrSetup}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt="Two-factor setup QR code" width={180} height={180} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className={styles.formLabel}>Can&apos;t scan? Enter this key</div>
            <div className={styles.mono} style={{ color: '#e2e8f0', wordBreak: 'break-all', fontSize: 13 }}>
              {setup.secret}<CopyButton value={setup.secret} label="Copy setup key" />
            </div>
            <div className={styles.formGroup} style={{ marginTop: 14, marginBottom: 12 }}>
              <label className={styles.formLabel} htmlFor="tfa-confirm">Code from the app</label>
              <input id="tfa-confirm" className={`${styles.formInput} ${styles.mono}`} inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" autoFocus />
            </div>
            <div className={styles.drawerActions} style={{ justifyContent: 'flex-start' }}>
              <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => open(null)} disabled={busy}>Cancel</button>
              <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={confirm} disabled={busy || code.trim().length !== 6}>Turn on</button>
            </div>
          </div>
        </div>
      </>
    );
  } else if (mode === 'disable' || mode === 'renew') {
    body = (
      <>
        <ConfirmFields idPrefix="tfa" password={password} onPassword={setPassword} code={code} onCode={setCode} withCode autoFocus />
        <div className={styles.drawerActions} style={{ justifyContent: 'flex-start' }}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => open(null)} disabled={busy}>Cancel</button>
          {mode === 'disable'
            ? <button className={`${styles.btn} ${styles.btnDanger}`} onClick={disable} disabled={busy || !password || !code.trim()}>Turn off two-factor</button>
            : <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={renew} disabled={busy || !password || !code.trim()}>Create new codes</button>}
        </div>
      </>
    );
  } else if (status.enabled) {
    body = (
      <>
        <div className={styles.kvRow}><span className={styles.kvLabel}>Status</span><span className={`${styles.statBadge} ${styles.badgeGreen}`}><Icon name="check-circle" /> On</span></div>
        <div className={styles.kvRow}><span className={styles.kvLabel}>Turned on</span><span className={styles.kvValue}>{fmtDateTime(status.enabledAt)}</span></div>
        <div className={styles.kvRow}><span className={styles.kvLabel}>Recovery codes left</span><span className={styles.kvValue}>{status.recoveryLeft}</span></div>
        <div className={styles.drawerActions} style={{ justifyContent: 'flex-start', marginTop: 14 }}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => open('renew')}><Icon name="sync-alt" /> New recovery codes</button>
          <button className={`${styles.btn} ${styles.btnDanger}`} onClick={() => open('disable')}><Icon name="times" /> Turn off</button>
        </div>
      </>
    );
  } else {
    body = (
      <>
        <p className={styles.formHint} style={{ marginTop: 0, marginBottom: 14 }}>
          Asks for a code from your phone at sign-in and for risky changes, so a stolen password alone isn&apos;t enough.
        </p>
        <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => open('start')}><Icon name="mobile-alt" /> Set up two-factor</button>
      </>
    );
  }

  return (
    <Card title="Two-factor login" icon="mobile-alt">
      {body}
      {error && <p className={styles.inlineError} style={{ marginTop: 12 }}><Icon name="exclamation-circle" /> {error}</p>}
    </Card>
  );
}

export function SessionsCard() {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const signOut = async () => {
    setBusy(true);
    try {
      await sendJson('/api/admin/security', { body: { action: 'signout-others' } });
      showToast('All other sessions are signed out', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Sessions" icon="laptop">
      <p className={styles.formHint} style={{ marginTop: 0, marginBottom: 14 }}>
        Signed in somewhere you shouldn&apos;t be, or lost a device? This signs out every other browser. You stay signed in here.
      </p>
      <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={signOut} disabled={busy}>
        {busy ? <Icon name="spinner" /> : <Icon name="sign-out-alt" />} Sign out other sessions
      </button>
    </Card>
  );
}
