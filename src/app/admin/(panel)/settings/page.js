'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '../../components/Icon';
import { useSearchParams } from 'next/navigation';
import styles from '../../admin.module.css';
import { useToast } from '@/app/components/ToastProvider';
import { useAdmin } from '../../components/AdminContext';
import { useFetch } from '../../components/useFetch';
import Drawer from '../../components/Drawer';
import PageHeader from '../../components/PageHeader';
import { EmptyState, SkeletonLines } from '../../components/States';
import { Pagination } from '../../components/DataTable';
import { ConfirmFields, CredentialsCard, TwoFactorCard, SessionsCard } from '../../components/SecurityCards';
import { SETTING_LABELS } from '@/lib/adminConstants';
import { SETTINGS_SECTIONS, settingsSection } from '../../components/settingsSections';
import { fmtDateTime, timeAgo } from '../../components/format';
import { getJson, postJson } from '@/lib/apiMessages';

const MAX_QR_BYTES = 1024 * 1024;

const pick = (source, fields) => Object.fromEntries(fields.map((f) => [f, source[f]]));
// Inputs hold strings and saved values numbers: "102" and 102 are not a change
const fingerprint = (value) => JSON.stringify(value, (_, v) => (typeof v === 'number' ? String(v) : v ?? ''));
const isDirty = (section, form, saved) => Boolean(section.fields) && fingerprint(pick(form, section.fields)) !== fingerprint(pick(saved, section.fields));

function showValue(value) {
  if (value === null || value === undefined || value === '') return '(empty)';
  if (Array.isArray(value)) return `${value.length} ${value.length === 1 ? 'entry' : 'entries'}`;
  return String(value);
}

function ChangeLines({ changes }) {
  return (
    <div className={styles.changeList} style={{ marginTop: 0 }}>
      {Object.entries(changes || {}).map(([field, { from, to }]) => (
        <div key={field} className={styles.changeRow}>
          <span>{SETTING_LABELS[field] || field}</span>
          <span className={styles.changeFrom}>{showValue(from)}</span>
          <Icon name="arrow-right" />
          <span className={styles.changeTo}>{showValue(to)}</span>
        </div>
      ))}
    </div>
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

function SectionTitle({ icon, children }) {
  return <div className={styles.settingsSectionTitle}><Icon name={icon} style={{ color: 'var(--accent-1)' }} />{children}</div>;
}

function NumberInput({ id, value, onChange, ...rest }) {
  return <input id={id} type="number" className={styles.formInput} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />;
}

function SaveBar({ dirty, saving, onSave, onDiscard }) {
  return (
    <div className={`${styles.saveBar} ${dirty ? styles.saveBarDirty : ''}`} role="status">
      <span className={styles.saveBarText}>
        <Icon name={dirty ? 'circle' : 'check-circle'} />
        {dirty ? 'Unsaved changes' : 'All changes saved'}
      </span>
      {dirty && <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onDiscard} disabled={saving}>Discard</button>}
      <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={onSave} disabled={!dirty || saving}>
        {saving ? <Icon name="spinner" /> : <Icon name="save" />} Save
      </button>
    </div>
  );
}

// ── Sections ──

function MarketPrice({ rate }) {
  const { data } = useFetch('/api/admin/market-price');
  if (!data?.price) return null;
  const diff = Number(rate) - data.price;
  return (
    <p className={styles.formHint} data-market-price>
      Market right now: <b>₹{data.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</b> per USDT ({data.source}).
      {Number(rate) > 0 && ` Your rate is ₹${Math.abs(diff).toFixed(2)} ${diff >= 0 ? 'above' : 'below'} it.`}
    </p>
  );
}

function ListRow({ children, onRemove }) {
  return (
    <div className={styles.listRow}>
      {children}
      <button type="button" className={styles.listRemove} onClick={onRemove} aria-label="Remove"><Icon name="trash-alt" /></button>
    </div>
  );
}

// Figures users see in the app that are only for display: nothing is calculated from them
function DisplaySection({ form, set }) {
  const tickers = form.tickers || [];
  const setTicker = (i, field, value) => set('tickers', tickers.map((t, n) => (n === i ? { ...t, [field]: value } : t)));
  const exchange = (name, key) => (
    <div className={styles.threeCol}>
      {[['Avg', 'Avg'], ['Min', 'Min'], ['Max', 'Max']].map(([label, suffix]) => (
        <Field key={suffix} label={`${name} ${label.toLowerCase()}`} id={`${key}${suffix}`}>
          <NumberInput id={`${key}${suffix}`} step="0.01" min="0" value={form[`${key}${suffix}`]} onChange={(v) => set(`${key}${suffix}`, v)} />
        </Field>
      ))}
    </div>
  );
  return (
    <>
      <SectionTitle icon="chart-bar">Home page tickers</SectionTitle>
      {tickers.map((t, i) => (
        <ListRow key={i} onRemove={() => set('tickers', tickers.filter((_, n) => n !== i))}>
          <input className={styles.formInput} aria-label="Pair" placeholder="Pair, e.g. BTC USDT" value={t.pair} onChange={(e) => setTicker(i, 'pair', e.target.value)} />
          <input className={styles.formInput} aria-label="Price" placeholder="Price" value={t.price} onChange={(e) => setTicker(i, 'price', e.target.value)} />
          <input className={styles.formInput} aria-label="Change" placeholder="Change, e.g. +1.2%" value={t.change} onChange={(e) => setTicker(i, 'change', e.target.value)} />
        </ListRow>
      ))}
      <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} style={{ marginBottom: 24 }} onClick={() => set('tickers', [...tickers, { pair: '', price: '', change: '' }])}><Icon name="plus" /> Add ticker</button>
      <SectionTitle icon="exchange-alt">Other exchanges</SectionTitle>
      {exchange('WazirX', 'wazirx')}
      {exchange('Binance', 'binance')}
    </>
  );
}

function WalletField({ label, network, form, saved, set }) {
  const addressKey = `${network}Address`;
  const qrKey = `${network}QrUrl`;
  const { showToast } = useToast();
  const staleQr = form[addressKey] !== saved[addressKey] && saved[addressKey] && form[qrKey] && form[qrKey] === saved[qrKey];
  const onFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > MAX_QR_BYTES) { showToast('QR code images must be under 1 MB', 'error'); return; }
    const reader = new FileReader();
    reader.onloadend = () => set(qrKey, reader.result);
    reader.readAsDataURL(file);
  };
  return (
    <div className={styles.walletField}>
      <Field label={`${label} address`} id={addressKey}>
        <input id={addressKey} className={`${styles.formInput} ${styles.mono}`} value={form[addressKey] ?? ''} onChange={(e) => set(addressKey, e.target.value)} spellCheck={false} />
      </Field>
      <Field label={`${label} QR code`} id={qrKey}>
        {form[qrKey] && (
          <div className={styles.qrPreview}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={form[qrKey]} alt={`${label} QR code`} />
            <button type="button" className={styles.linkBtn} onClick={() => set(qrKey, '')}><Icon name="times" /> Remove</button>
          </div>
        )}
        <input id={qrKey} type="file" accept="image/*" className={styles.formInput} onChange={onFile} />
      </Field>
      {staleQr && (
        <div className={styles.warningBox} style={{ marginBottom: 18 }}>
          <div className={styles.warningItem}><Icon name="exclamation-triangle" /> This QR code still shows the old address. Upload a new one or remove it: users scan it to deposit.</div>
        </div>
      )}
    </div>
  );
}

function PaymentsSection({ form, saved, set, onReSign }) {
  const tiers = form.rateTiers || [];
  const setTier = (i, field, value) => set('rateTiers', tiers.map((t, n) => (n === i ? { ...t, [field]: value } : t)));
  const integrity = saved?.walletIntegrity;
  const is2faActive = saved?.adminTwoFactorEnabled;

  return (
    <>
      <SectionTitle icon="chart-line">Exchange rate</SectionTitle>
      <Field label="Rate (₹ per USDT)" id="rate">
        <NumberInput id="rate" step="0.01" min="0" value={form.rate} onChange={(v) => set('rate', v)} />
        <MarketPrice rate={form.rate} />
      </Field>
      <Field label="Price tiers" hint="Sells of at least the minimum get the bonus (₹ per USDT) on top of the rate. Remove all for a flat rate.">
        {tiers.map((t, i) => (
          <ListRow key={i} onRemove={() => set('rateTiers', tiers.filter((_, n) => n !== i))}>
            <span className={styles.listText}>From</span>
            <input type="number" className={styles.formInput} aria-label="Minimum USDT" step="0.01" min="0" value={t.minAmount} onChange={(e) => setTier(i, 'minAmount', e.target.value)} />
            <span className={styles.listText}>USDT +₹</span>
            <input type="number" className={styles.formInput} aria-label="Bonus" step="0.01" min="0" value={t.bonus} onChange={(e) => setTier(i, 'bonus', e.target.value)} />
            <span className={styles.listText}>= ₹{((Number(form.rate) || 0) + (Number(t.bonus) || 0)).toFixed(2)}</span>
          </ListRow>
        ))}
        <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => set('rateTiers', [...tiers, { minAmount: '', bonus: '' }])}><Icon name="plus" /> Add tier</button>
      </Field>
      <SectionTitle icon="sliders-h">Limits & withdrawal charges</SectionTitle>
      <div className={styles.twoCol}>
        <Field label="Minimum deposit (USDT)" id="depositMin" hint="Users cannot deposit less than this amount">
          <NumberInput id="depositMin" min="0" value={form.depositMin} onChange={(v) => set('depositMin', v)} />
        </Field>
        <Field label="Minimum withdrawal (USDT)" id="withdrawMin" hint="Users cannot withdraw/sell less than this amount">
          <NumberInput id="withdrawMin" min="0" value={form.withdrawMin} onChange={(v) => set('withdrawMin', v)} />
        </Field>
      </div>
      <div className={styles.twoCol}>
        <Field label="Maximum withdrawal (USDT)" id="withdrawMax" hint="Maximum amount per withdrawal (set 0 for no limit)">
          <NumberInput id="withdrawMax" min="0" value={form.withdrawMax} onChange={(v) => set('withdrawMax', v)} />
        </Field>
        <Field label="Withdrawal flat fee (USDT)" id="withdrawFee" hint="Fixed fee deducted per withdrawal (0 for free)">
          <NumberInput id="withdrawFee" step="0.01" min="0" value={form.withdrawFee} onChange={(v) => set('withdrawFee', v)} />
        </Field>
      </div>
      <div className={styles.twoCol}>
        <Field label="Withdrawal percentage fee (%)" id="withdrawFeePercent" hint="Percentage fee deducted from withdrawal amount (0 for none)">
          <NumberInput id="withdrawFeePercent" step="0.01" min="0" max="100" value={form.withdrawFeePercent} onChange={(v) => set('withdrawFeePercent', v)} />
        </Field>
      </div>
      <SectionTitle icon="coins">Crypto wallet addresses</SectionTitle>

      {/* Security Status Cards */}
      {integrity?.valid === false && (
        <div className={styles.warningBox} style={{ marginBottom: 18, borderLeft: '4px solid #ef4444', background: 'rgba(239, 68, 68, 0.12)', padding: 14 }}>
          <div className={styles.warningItem} style={{ color: '#ef4444', alignItems: 'flex-start' }}>
            <Icon name="exclamation-triangle" style={{ fontSize: 20, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <strong style={{ display: 'block', fontSize: 14 }}>CRITICAL WARNING: Database Tampering Detected!</strong>
              <p style={{ margin: '4px 0 0 0', fontSize: 13, color: '#fca5a5' }}>
                {integrity.message || 'The wallet addresses or QR codes in the database do not match the Authenticator App cryptographic seal.'}
              </p>
              <p style={{ margin: '6px 0 10px 0', fontSize: 13, color: '#fca5a5' }}>
                <strong>Public user deposits are automatically PAUSED</strong> to prevent deposits to unauthorized wallets.
              </p>
              {onReSign && (
                <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={onReSign} style={{ background: '#ef4444', borderColor: '#dc2626' }}>
                  <Icon name="shield-alt" /> Re-sign & Restore Deposits with Authenticator App
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {integrity?.valid === true && !integrity.isUnset && (
        <div className={styles.infoCard} style={{ marginBottom: 18, borderLeft: '4px solid #10b981', background: 'rgba(16, 185, 129, 0.08)', padding: 14 }}>
          <Icon name="shield-alt" style={{ color: '#10b981', fontSize: 20, flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong style={{ color: '#10b981', fontSize: 14 }}>Protected by Authenticator App Seal</strong>
            <div style={{ fontSize: 13, marginTop: 4, color: 'var(--text-muted)' }}>
              Wallet configuration is cryptographically signed and verified. Any direct DB modifications will be automatically rejected.
              {saved.walletSeal?.signedByEmail && ` Signed by ${saved.walletSeal.signedByEmail}`}
              {saved.walletSeal?.signedAt && ` on ${fmtDateTime(saved.walletSeal.signedAt)}`}.
            </div>
          </div>
        </div>
      )}

      {!is2faActive && (
        <div className={styles.warningBox} style={{ marginBottom: 18 }}>
          <div className={styles.warningItem}>
            <Icon name="exclamation-triangle" />
            <span>
              <strong>Two-Factor Authentication Required:</strong> You cannot update deposit wallets until you configure an Authenticator App in <a href="/admin/settings?tab=security" style={{ color: 'var(--accent-1)', textDecoration: 'underline' }}>Security Settings</a>.
            </span>
          </div>
        </div>
      )}

      <div className={styles.infoCard} style={{ marginBottom: 18 }}>
        <Icon name="info-circle" style={{ color: 'var(--accent-1)', flexShrink: 0, marginTop: 2 }} />
        <span>Users send deposits to these. Changing addresses or QR codes requires entering a 6-digit code from your Authenticator App.</span>
      </div>
      <WalletField label="TRC20" network="trc20" form={form} saved={saved} set={set} />
      <WalletField label="ERC20" network="erc20" form={form} saved={saved} set={set} />
    </>
  );
}

function ContentSection({ form, set }) {
  return (
    <>
      <SectionTitle icon="link">Links</SectionTitle>
      <Field label="Customer support link (Live Chat)" id="supportUrl" hint="Live Chat link used for Customer Support (e.g. Crisp, Tawk.to, WhatsApp)"><input id="supportUrl" className={styles.formInput} value={form.supportUrl ?? ''} onChange={(e) => set('supportUrl', e.target.value)} /></Field>
      <Field label="Android APK link" id="apkUrl" hint="Used by the app download banner"><input id="apkUrl" className={styles.formInput} value={form.apkUrl ?? ''} onChange={(e) => set('apkUrl', e.target.value)} /></Field>
      <Field label="Business / Telegram channel link" id="businessUrl" hint="Telegram channel link for Business cooperation & Contact Us"><input id="businessUrl" className={styles.formInput} value={form.businessUrl ?? ''} onChange={(e) => set('businessUrl', e.target.value)} /></Field>
      <Field label="App version" id="appVersion"><input id="appVersion" className={styles.formInput} value={form.appVersion ?? ''} onChange={(e) => set('appVersion', e.target.value)} /></Field>
    </>
  );
}

function ReferralSection({ form, set }) {
  return (
    <>
      <SectionTitle icon="share-alt">Commission rates</SectionTitle>
      <div className={styles.infoCard} style={{ marginBottom: 18 }}>
        <Icon name="info-circle" style={{ color: 'var(--accent-1)', flexShrink: 0, marginTop: 2 }} />
        <span>The percentage of each completed deposit and withdrawal paid to the people above the user in their referral chain.</span>
      </div>
      {[1, 2, 3, 4, 5].map((level) => (
        <Field key={level} label={`Level ${level}${level === 1 ? ' (direct referrer)' : ''} (%)`} id={`referralLevel${level}`}>
          <NumberInput id={`referralLevel${level}`} step="0.01" min="0" max="100" value={form[`referralLevel${level}`]} onChange={(v) => set(`referralLevel${level}`, v)} />
        </Field>
      ))}
    </>
  );
}

function HistorySection() {
  const [page, setPage] = useState(1);
  const { data, loading, error } = useFetch(`/api/admin/audit-logs?action=SETTINGS_UPDATED&page=${page}&pageSize=20`);
  if (error) return <p className={styles.inlineError}><Icon name="exclamation-circle" /> {error}</p>;
  if (!data) return <SkeletonLines lines={5} />;
  return (
    <>
      <SectionTitle icon="history">Settings history</SectionTitle>
      {data.rows.length ? (
        <ul className={styles.miniList} style={{ opacity: loading ? 0.6 : 1 }}>
          {data.rows.map((log) => (
            <li key={log._id} className={styles.historyRow}>
              <div className={styles.noteMeta}>
                <b>{log.actorEmail || 'Unknown'}</b>
                <span title={timeAgo(log.createdAt)}>{fmtDateTime(log.createdAt)}</span>
              </div>
              <ChangeLines changes={log.changes} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState compact icon="history" title="No changes recorded yet" />
      )}
      {data.total > data.pageSize && <Pagination page={page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} />}
    </>
  );
}

// Risky changes: the server asks, this shows what's about to change and takes the password
function ConfirmDrawer({ pending, saving, onCancel, onConfirm }) {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  useEffect(() => { setPassword(''); setCode(''); }, [pending?.changes]);
  useEffect(() => { if (pending?.error) { setPassword(''); setCode(''); } }, [pending?.error]);
  if (!pending) return null;

  const isWallet = Boolean(pending.walletChange);

  return (
    <Drawer
      open
      onClose={onCancel}
      title={isWallet ? "Authorize Wallet Modification" : "Confirm this change"}
      subtitle={isWallet ? "Deposit wallet addresses require strict Authenticator App verification" : "These settings affect where money goes or how much is paid"}
      width={520}
      footer={(
        <div className={styles.drawerActions}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onCancel} disabled={saving}>Cancel</button>
          <button
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={() => onConfirm({ password, code: code.trim() })}
            disabled={saving || !password || ((pending.twoFactor || isWallet) && !code.trim())}
          >
            {saving ? <Icon name="spinner" /> : <Icon name="check" />} Confirm and save
          </button>
        </div>
      )}
    >
      <div className={styles.formGroup}><ChangeLines changes={pending.changes} /></div>
      {isWallet && (
        <div className={styles.infoCard} style={{ marginBottom: 14, borderLeft: '3px solid var(--accent-1)' }}>
          <Icon name="shield-alt" style={{ color: 'var(--accent-1)', flexShrink: 0, marginTop: 2 }} />
          <span style={{ fontSize: 13 }}>
            <strong>Mandatory Authenticator App Verification:</strong> Enter the live 6-digit code from your Authenticator App. Direct database changes without this seal are rejected automatically.
          </span>
        </div>
      )}
      <ConfirmFields
        idPrefix="confirm"
        password={password}
        onPassword={setPassword}
        code={code}
        onCode={setCode}
        withCode={pending.twoFactor || isWallet}
        autoFocus
      />
      {pending.error && <p className={styles.inlineError}><Icon name="exclamation-circle" /> {pending.error}</p>}
    </Drawer>
  );
}

export default function AdminSettingsPage() {
  const { admin, setDirtySections } = useAdmin();
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const active = settingsSection(searchParams.get('tab'));

  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState(null); // confirmation being asked for

  const load = useCallback(async () => {
    const result = await getJson('/api/admin/settings', { fallback: 'Failed to load settings' });
    if (!result.ok) return setLoadError(result.error);

    setSaved(result.data.settings);
    setForm(result.data.settings);
  }, []);
  useEffect(() => { load(); }, [load]);

  const anyDirty = Boolean(form) && SETTINGS_SECTIONS.some((s) => isDirty(s, form, saved));
  // The sidebar marks sections with unsaved changes
  const dirtyIds = form ? SETTINGS_SECTIONS.filter((s) => isDirty(s, form, saved)).map((s) => s.id).join() : '';
  useEffect(() => {
    setDirtySections(dirtyIds ? dirtyIds.split(',') : []);
    return () => setDirtySections([]);
  }, [dirtyIds, setDirtySections]);
  useEffect(() => {
    if (!anyDirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [anyDirty]);

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  const save = async (confirm, extra = {}) => {
    const section = active;
    setSaving(true);
    {
      const result = await postJson(
        '/api/admin/settings',
        { ...pick(form, section.fields), ...(confirm && { confirm }), ...extra },
        { fallback: 'Failed to save' }
      );
      const data = result.data;
      if (result.ok) {
        // Only this section: unsaved edits elsewhere stay as they are
        setSaved(data.settings);
        setForm((f) => ({ ...f, ...pick(data.settings, section.fields) }));
        setPending(null);
        showToast(`${section.label} saved`, 'success');
      } else if (data.needsConfirmation) {
        setPending({
          changes: data.changes,
          twoFactor: data.twoFactor,
          walletChange: data.walletChange,
          extra,
          error: data.error || null,
        });
      } else {
        // A settings write that never got an answer may still have been applied
        showToast(result.status === 0 ? `${result.error} Reload to see the current values.` : result.error, 'error');
      }
    }
    setSaving(false);
  };

  if (loadError) return <p className={styles.inlineError}><Icon name="exclamation-circle" /> {loadError}</p>;
  if (!form) return <div className={styles.sectionCard}><SkeletonLines lines={6} /></div>;

  return (
    <>
      <PageHeader
        title={active.label}
        subtitle="Settings"
        icon={active.icon}
        trail={[{ label: 'Settings', href: '/admin/settings' }, { label: active.label }]}
      />

      <div className={styles.settingsMain}>
        {active.id === 'security' ? (
          <>
            <CredentialsCard email={admin.email} canChangeEmail />
            <TwoFactorCard />
            <SessionsCard />
          </>
        ) : (
          <section className={styles.sectionCard} style={{ overflow: 'visible' }}>
            <div className={styles.settingsBody}>
              {active.id === 'display' && <DisplaySection form={form} set={set} />}
              {active.id === 'payments' && <PaymentsSection form={form} saved={saved} set={set} onReSign={() => save(null, { reSignWallet: true })} />}
              {active.id === 'content' && <ContentSection form={form} set={set} />}
              {active.id === 'referral' && <ReferralSection form={form} set={set} />}
              {active.id === 'team' && (
                <>
                  <SectionTitle icon="user-tag">Agent Commission Global Settings</SectionTitle>
                  <div className={styles.twoCol}>
                    <Field label="Highest allowed agent commission (%)" id="agentMaxCommission" hint="Ceiling for individual agent commission rates. Each agent has their own rate configured on their account.">
                      <NumberInput id="agentMaxCommission" step="0.01" min="0" max="100" value={form.agentMaxCommission} onChange={(v) => set('agentMaxCommission', v)} />
                    </Field>
                    <Field label="Commission hold (days)" id="agentHoldDays" hint="Commission can be paid this long after the deposit, which leaves time to spot money being cycled.">
                      <NumberInput id="agentHoldDays" min="0" max="365" value={form.agentHoldDays} onChange={(v) => set('agentHoldDays', v)} />
                    </Field>
                  </div>
                  <div className={styles.twoCol}>
                    <Field label="Minimum agent withdrawal (USDT)" id="agentWithdrawMin" hint="Smallest amount an agent can request in one withdrawal (0 for no minimum).">
                      <NumberInput id="agentWithdrawMin" step="0.01" min="0" value={form.agentWithdrawMin} onChange={(v) => set('agentWithdrawMin', v)} />
                    </Field>
                    <Field label="Maximum agent withdrawal (USDT)" id="agentWithdrawMax" hint="Largest amount per agent withdrawal request (0 for no maximum).">
                      <NumberInput id="agentWithdrawMax" step="0.01" min="0" value={form.agentWithdrawMax} onChange={(v) => set('agentWithdrawMax', v)} />
                    </Field>
                  </div>
                  <div style={{ marginTop: 24, padding: 16, background: '#0b1329', borderRadius: 12, border: '1px solid #1e293b' }}>
                    <div style={{ fontWeight: 600, color: '#f1f5f9', marginBottom: 6 }}>Manage Individual Agents</div>
                    <p style={{ color: '#94a3b8', fontSize: 13, margin: '0 0 12px 0' }}>Create and manage affiliate agent accounts, configure individual commission rates, and track payouts.</p>
                    <Link className={`${styles.btn} ${styles.btnPrimary}`} href="/admin/agents">
                      <Icon name="user-tag" /> Go to Agents Dashboard
                    </Link>
                  </div>
                </>
              )}
              {active.id === 'history' && <HistorySection />}
            </div>
            {active.fields && (
              <SaveBar
                dirty={isDirty(active, form, saved)}
                saving={saving}
                onSave={() => save()}
                onDiscard={() => setForm((f) => ({ ...f, ...pick(saved, active.fields) }))}
              />
            )}
          </section>
        )}
      </div>

      <ConfirmDrawer pending={pending} saving={saving} onCancel={() => setPending(null)} onConfirm={(confirm) => save(confirm, pending.extra)} />
    </>
  );
}
