'use client';
import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import Link from 'next/link';
import styles from '../admin.module.css';
import { fmtUsdt, fmtInr, timeAgo } from './format';

const PREFS_KEY = 'adminNotifyPrefs';

export function loadNotifyPrefs() {
  try {
    return { sound: false, desktop: false, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return { sound: false, desktop: false };
  }
}

function saveNotifyPrefs(prefs) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch {}
}

// Short two-tone chime generated in the browser, so no audio file is needed
let audioCtx = null;
export function playChime() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    [880, 1320].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const start = audioCtx.currentTime + i * 0.16;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.15, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  } catch {}
}

// Three queues: deposits, sells (INR to a bank) and withdrawals (USDT to a wallet)
const QUEUE_PATH = { DEPOSIT: '/admin/deposits', SELL: '/admin/sells', WITHDRAW: '/admin/withdrawals' };
const queueOf = (item) => item.kind || item.type;
const queueHref = (item) => `${QUEUE_PATH[queueOf(item)] || '/admin/sells'}?open=${item._id}`;
const QUEUE_NOUN = { DEPOSIT: 'Deposit', SELL: 'Sell', WITHDRAW: 'Withdrawal' };

export default function NotificationBell({ summary, prefs, onPrefsChange, healthy }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const counts = summary?.counts || { deposits: 0, withdrawals: 0, processing: 0, agentWithdrawals: 0 };
  const pending = counts.deposits + counts.withdrawals + (counts.agentWithdrawals || 0);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const update = (patch) => {
    const next = { ...prefs, ...patch };
    saveNotifyPrefs(next);
    onPrefsChange(next);
  };

  const toggleDesktop = async () => {
    if (prefs.desktop) return update({ desktop: false });
    if (!('Notification' in window)) return;
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    update({ desktop: permission === 'granted' });
  };

  const toggleSound = () => {
    const next = !prefs.sound;
    update({ sound: next });
    if (next) playChime(); // preview, and unlocks audio playback after this click
  };

  return (
    <div className={styles.bellWrap} ref={ref}>
      <button className={styles.bellBtn} onClick={() => setOpen((o) => !o)} aria-label={`${pending} pending requests`} aria-expanded={open}>
        <Icon name="bell" />
        {pending > 0 && <span className={styles.bellCount}>{pending > 99 ? '99+' : pending}</span>}
      </button>

      {open && (
        <div className={styles.bellPanel}>
          <div className={styles.bellPanelHeader}>
            <span>Pending requests</span>
            <span className={styles.cellSub} style={{ marginTop: 0 }}>
              {healthy === false ? 'Connection problem' : 'Updates every 30s'}
            </span>
          </div>

          <div className={styles.bellCounts}>
            <Link href="/admin/deposits" onClick={() => setOpen(false)}><b>{counts.deposits}</b><span>Deposits</span></Link>
            <Link href="/admin/sells" onClick={() => setOpen(false)}><b>{counts.sells}</b><span>Sells</span></Link>
            <Link href="/admin/withdrawals" onClick={() => setOpen(false)}><b>{counts.withdrawals}</b><span>Withdrawals</span></Link>
          </div>
          {(counts.agentWithdrawals || 0) > 0 && (
            <Link href="/admin/agents/withdrawals" className={styles.bellItem} onClick={() => setOpen(false)} style={{ borderBottom: '1px solid var(--border)' }}>
              <span className={styles.bellItemIcon} style={{ color: '#38bdf8' }}><Icon name="wallet" /></span>
              <span className={styles.bellItemTitle}>
                {counts.agentWithdrawals} pending agent withdrawal{counts.agentWithdrawals === 1 ? '' : 's'}
              </span>
            </Link>
          )}

          <div className={styles.bellList}>
            {!summary?.latest?.length ? (
              <div className={styles.bellEmpty}><Icon name="check-circle" /> Nothing waiting</div>
            ) : summary.latest.map((item) => (
              <Link key={item._id} href={queueHref(item)} className={styles.bellItem} onClick={() => setOpen(false)}>
                <span className={styles.bellItemIcon} style={{ color: queueOf(item) === 'DEPOSIT' ? 'var(--success)' : queueOf(item) === 'SELL' ? '#fbbf24' : '#c084fc' }}>
                  <Icon name={queueOf(item) === 'DEPOSIT' ? 'arrow-down' : 'arrow-up'} />
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className={styles.bellItemTitle}>
                    {QUEUE_NOUN[queueOf(item)] || 'Request'} · {fmtUsdt(item.amount)}
                    {queueOf(item) === 'SELL' && item.inrAmount ? ` (${fmtInr(item.inrAmount)})` : ''}
                  </span>
                  <span className={styles.cellSub}>{item.user?.fullName || (item.user?.mobile ? `+91 ${item.user.mobile}` : 'User')} · {timeAgo(item.createdAt)}</span>
                </span>
              </Link>
            ))}
          </div>

          <div className={styles.bellPrefs}>
            <label className={styles.toggleRow}>
              <span><Icon name="volume-up" /> Sound for new requests</span>
              <input type="checkbox" className={styles.toggle} checked={prefs.sound} onChange={toggleSound} />
            </label>
            <label className={styles.toggleRow}>
              <span><Icon name="desktop" /> Desktop notifications</span>
              <input type="checkbox" className={styles.toggle} checked={prefs.desktop} onChange={toggleDesktop} />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
