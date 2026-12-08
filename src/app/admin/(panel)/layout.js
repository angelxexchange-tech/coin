'use client';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import styles from '../admin.module.css';
import { AdminContext } from '../components/AdminContext';
import CommandMenu from '../components/CommandMenu';
import { ConfirmDialogProvider } from '../components/ConfirmDialog';
import NotificationBell, { loadNotifyPrefs, playChime } from '../components/NotificationBell';
import { useToast } from '@/app/components/ToastProvider';
import { fmtUsdt, timeAgo } from '../components/format';
import { EmptyState } from '../components/States';
import { adminCan } from '@/lib/adminConstants';
import { SETTINGS_SECTIONS, settingsSection } from '../components/settingsSections';
import { getJson } from '@/lib/apiMessages';

const POLL_MS = 30 * 1000;
const HEALTH_POLL_MS = 2 * 60 * 1000;

const NAV = [
  {
    label: 'Main', items: [
      { href: '/admin/dashboard', label: 'Dashboard', icon: 'th-large', adminOnly: true },
      { href: '/admin/users', label: 'Users', icon: 'users', adminOnly: true },
      { href: '/admin/agents', label: 'Agents', icon: 'user-tag', adminOnly: true },
      { href: '/admin/referrals', label: 'Referrals', icon: 'gift', adminOnly: true },
      { href: '/admin/my-agent', label: 'My Agent Page', icon: 'user-tag', agentOnly: true },
    ],
  },
  {
    label: 'Operations', adminOnly: true, items: [
      { href: '/admin/deposits', label: 'Deposits', icon: 'arrow-circle-down', color: '#34d399', count: 'deposits', adminOnly: true },
      { href: '/admin/sells', label: 'Sells', icon: 'indian-rupee-sign', color: '#fbbf24', count: 'sells', adminOnly: true },
      { href: '/admin/withdrawals', label: 'Withdrawals', icon: 'arrow-circle-up', color: '#c084fc', count: 'withdrawals', adminOnly: true },
      { href: '/admin/agents/withdrawals', label: 'Agent Withdrawals', icon: 'wallet', color: '#38bdf8', count: 'agentWithdrawals', adminOnly: true },
      { href: '/admin/transactions', label: 'Transactions', icon: 'history', adminOnly: true },
    ],
  },
  {
    label: 'System', items: [
      { href: '/admin/settings', label: 'Settings', icon: 'sliders-h', color: '#31A9F6', adminOnly: true },
      { href: '/admin/audit-logs', label: 'Audit Log', icon: 'clipboard-list', color: '#F5B301', adminOnly: true },
      { href: '/admin/profile', label: 'My Profile', icon: 'user-shield', color: '#fb7185', agentOnly: true },
    ],
  },
];

const PILL = {
  operational: { label: 'Operational', className: '', title: 'Database and SMS login are working' },
  degraded: { label: 'Degraded', className: 'statusPillWarn', title: "SMS login isn't working: users can't receive login codes" },
  down: { label: 'Connection issue', className: 'statusPillDown', title: "Can't reach the server or the database" },
};

function HealthRow({ ok, label, detail }) {
  return (
    <li className={styles.healthRow}>
      <Icon name={ok === undefined ? 'circle-notch' : ok ? 'check-circle' : 'exclamation-circle'} style={{ color: ok === undefined ? '#64748b' : ok ? 'var(--success)' : 'var(--danger)' }} />
      <span>{label}</span>
      <span className={styles.healthDetail}>{detail}</span>
    </li>
  );
}

// Pages an agent may open; anything else sends them to their agent home
const agentHome = () => '/admin/my-agent';
const pageAllowed = (admin, pathname) => admin.isAdmin
  || pathname.startsWith('/admin/profile')
  || pathname.startsWith('/admin/my-agent');

// Settings in the sidebar: expands to its sections while on the settings page, and its row
// collapses or expands them there. Going to another page closes it again.
function SettingsNav({ item, dirtySections, onNavigate }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const onSettings = pathname === item.href;
  const [open, setOpen] = useState(onSettings);
  useEffect(() => { setOpen(onSettings); }, [onSettings]);
  const current = settingsSection(searchParams.get('tab'));
  const hidden = onSettings && !open;

  return (
    <>
      <Link
        href={item.href}
        className={`${styles.navItem} ${hidden ? styles.active : ''} ${onSettings && open ? styles.navItemOpen : ''}`}
        aria-expanded={open}
        aria-controls="settings-sections"
        onClick={(e) => {
          if (!onSettings) return;
          e.preventDefault();
          setOpen((o) => !o);
        }}
      >
        <span className={styles.navIcon} style={!hidden && item.color ? { color: item.color } : undefined}>
          <Icon name={item.icon} />
        </span>
        <span style={{ flex: 1 }}>{item.label}</span>
        {!open && dirtySections.length > 0 && <span className={styles.settingsDot} title="Unsaved changes" aria-label="Unsaved changes" />}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} className={styles.navChevron} />
      </Link>
      {open && (
        <nav id="settings-sections" className={styles.navSubList} aria-label="Settings sections">
          {SETTINGS_SECTIONS.map((s) => (
            <Link
              key={s.id}
              href={`${item.href}?tab=${s.id}`}
              replace
              scroll={false}
              className={`${styles.navSubItem} ${s.id === current.id ? styles.navSubActive : ''}`}
              aria-current={s.id === current.id ? 'page' : undefined}
              onClick={onNavigate}
            >
              <Icon name={s.icon} />
              <span style={{ flex: 1 }}>{s.label}</span>
              {dirtySections.includes(s.id) && <span className={styles.settingsDot} title="Unsaved changes" aria-label="Unsaved changes" />}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}

export default function AdminPanelLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { showToast } = useToast();
  const [admin, setAdmin] = useState(null);
  const [summary, setSummary] = useState(null);
  const [healthy, setHealthy] = useState(null); // did the last queue poll reach the server
  const [health, setHealth] = useState(null);   // /api/admin/health: database + SMS service
  const [lastPoll, setLastPoll] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [dirtySections, setDirtySections] = useState([]); // settings sections with unsaved changes
  const [prefs, setPrefs] = useState({ sound: false, desktop: false });
  const prefsRef = useRef(prefs);
  const lastSeenRef = useRef(null);

  useEffect(() => { const p = loadNotifyPrefs(); setPrefs(p); prefsRef.current = p; }, []);
  useEffect(() => { prefsRef.current = prefs; }, [prefs]);

  // Only a rejected session goes back to the login page; a server or network problem offers a retry
  const [sessionError, setSessionError] = useState(false);
  const checkSession = useCallback(() => {
    setSessionError(false);
    getJson('/api/admin/check-session').then((result) => {
      if (result.status === 401) return router.replace('/admin/login');
      if (!result.ok) return setSessionError(true);
      const d = result.data;
      setAdmin({ email: d.email, role: d.role, isAdmin: d.role === 'admin', agent: d.agent || null });
    });
  }, [router]);
  useEffect(() => { checkSession(); }, [checkSession]);

  const allowed = admin && pageAllowed(admin, pathname);
  useEffect(() => {
    if (admin && !allowed) router.replace(agentHome());
  }, [admin, allowed, router]);

  // Stays open on arriving at settings, so a phone user can pick a section
  useEffect(() => { if (pathname !== '/admin/settings') setMobileOpen(false); }, [pathname]);

  // Tell the admin about requests that arrived since the last poll
  const announce = useCallback((latest) => {
    const newest = latest[0]?.createdAt || null;
    if (lastSeenRef.current === null) {
      lastSeenRef.current = newest || new Date(0).toISOString();
      return;
    }
    const fresh = latest.filter((i) => new Date(i.createdAt) > new Date(lastSeenRef.current));
    if (!fresh.length) return;
    lastSeenRef.current = newest;

    const first = fresh[0];
    // `kind` is set by the queue summary: DEPOSIT, SELL (bank payout) or WITHDRAW (wallet)
    const queue = first.kind || first.type;
    const kind = queue === 'DEPOSIT' ? 'deposit' : queue === 'WITHDRAW' ? 'withdrawal' : 'sell';
    const message = fresh.length === 1
      ? `New ${kind}: ${fmtUsdt(first.amount)}${first.user?.fullName ? ` from ${first.user.fullName}` : ''}`
      : `${fresh.length} new requests`;
    showToast(message);
    if (prefsRef.current.sound) playChime();
    if (prefsRef.current.desktop && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      const n = new Notification('CoinSwitch Admin', { body: message, tag: 'coinswitch-queue' });
      const href = queue === 'DEPOSIT' ? '/admin/deposits' : queue === 'WITHDRAW' ? '/admin/withdrawals' : '/admin/sells';
      n.onclick = () => { window.focus(); router.push(href); };
    }
  }, [showToast, router]);

  const refreshQueue = useCallback(async () => {
    // Polled every 30s: a request that hangs must give up before the next one starts
    const result = await getJson('/api/admin/queue-summary');
    if (result.status === 401) return router.replace('/admin/login');
    if (!result.ok) return setHealthy(false);

    setSummary(result.data);
    setHealthy(true);
    setLastPoll(new Date());
    announce(result.data.latest || []);
  }, [announce, router]);

  const refreshHealth = useCallback(async () => {
    const result = await getJson('/api/admin/health');
    setHealth(result.data?.checks ? result.data : null); // 503 still carries a report; 401/500 don't
  }, []);

  useEffect(() => {
    if (!admin) return;
    refreshQueue();
    refreshHealth();
    const queueTimer = setInterval(refreshQueue, POLL_MS);
    const healthTimer = setInterval(refreshHealth, HEALTH_POLL_MS);
    const onFocus = () => refreshQueue();
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(queueTimer); clearInterval(healthTimer); window.removeEventListener('focus', onFocus); };
  }, [admin, refreshQueue, refreshHealth]);

  // Pending count in the browser tab title
  useEffect(() => {
    const n = (summary?.counts.deposits || 0) + (summary?.counts.sells || 0) + (summary?.counts.withdrawals || 0) + (summary?.counts.agentWithdrawals || 0);
    document.title = n ? `(${n}) CoinSwitch Admin` : 'CoinSwitch Admin';
  }, [summary]);

  // Re-render "updated Xs ago" every few seconds
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 10000); return () => clearInterval(t); }, []);

  const handleLogout = async () => {
    try { await fetch('/api/admin/logout', { method: 'POST' }); } catch {}
    router.replace('/admin/login');
  };

  if (!admin || !allowed) {
    return (
      <div className={styles.adminShell} style={{ alignItems: 'center', justifyContent: 'center' }}>
        {sessionError ? (
          <EmptyState icon="plug" title="Can't reach the server">
            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={checkSession} style={{ marginTop: 12 }}>Try again</button>
          </EmptyState>
        ) : (
          <div className={styles.loadingState}><div className={styles.spinner} />Loading admin panel…</div>
        )}
      </div>
    );
  }

  const roleLabel = admin.isAdmin ? 'Administrator' : 'Agent';
  // Can't reach the server at all > database down > SMS login down > fine
  const status = healthy === false || health?.status === 'down' ? 'down' : health?.status === 'degraded' ? 'degraded' : 'operational';
  const nav = NAV
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => (admin.isAdmin ? !i.agentOnly : i.agentOnly)),
    }))
    .filter((g) => g.items.length);

  return (
    <AdminContext.Provider value={{ admin, summary, refreshQueue, health, setDirtySections }}>
      <div className={styles.adminShell}>
        {/* Inside the shell: the dialog needs its theme colours */}
        <ConfirmDialogProvider>
        {mobileOpen && <div className={styles.sidebarOverlay} onClick={() => setMobileOpen(false)} />}

        <header className={styles.topBar}>
          <div className={styles.brand}>
            <button className={styles.mobileMenuBtn} onClick={() => setMobileOpen((o) => !o)} aria-label="Toggle sidebar">
              <Icon name="bars" />
            </button>
            <div className={styles.brandIcon}>
              <span className={styles.brandIconInner}><Icon name="shield-alt" /></span>
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className={styles.brandText}>CoinSwitch <span className={styles.brandAccent}>Admin</span></span>
                <span className={`${styles.statusPill} ${styles[PILL[status].className] || ''} ${styles.hideOnMobile}`} title={PILL[status].title}>
                  <span className={styles.statusPillDot} />
                  {PILL[status].label}
                </span>
              </div>
              <div className={`${styles.brandSub} ${styles.hideOnMobile}`}>Admin Control Panel</div>
            </div>
          </div>

          <div className={styles.topBarRight}>
            <button className={styles.searchTrigger} onClick={() => setSearchOpen(true)} aria-label="Search users, requests or pages">
              <Icon name="search" />
              <span className={styles.hideOnMobile}>Search</span>
              <kbd className={styles.hideOnMobile}>Ctrl K</kbd>
            </button>
            <NotificationBell summary={summary} prefs={prefs} onPrefsChange={setPrefs} healthy={healthy} />
            <div className={`${styles.topBarDivider} ${styles.hideOnMobile}`} />
            <div className={styles.userMenuBtn}>
              <div className={`${styles.userAvatar} ${admin.isAdmin ? '' : styles.userAvatarMod}`}>{admin.email.charAt(0).toUpperCase()}</div>
              <div className={styles.hideOnMobile} style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                <span className={styles.userName}>{admin.email}</span>
                <span className={styles.userRole} style={admin.isAdmin ? undefined : { color: '#F5B301' }}>{roleLabel}</span>
              </div>
              <button className={styles.logoutIconBtn} onClick={handleLogout} title="Logout" aria-label="Logout">
                <Icon name="sign-out-alt" />
              </button>
            </div>
          </div>
        </header>

        <aside className={`${styles.adminSidebar} ${mobileOpen ? styles.sidebarOpen : ''}`}>
          <div className={styles.mobileSidebarHeader}>
            <span className={styles.brandText}>CoinSwitch <span className={styles.brandAccent}>Admin</span></span>
            <button className={styles.closeSidebarBtn} onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <Icon name="times" />
            </button>
          </div>

          {nav.map((group) => (
            <div key={group.label} className={styles.navSection}>
              <div className={styles.navLabel}>{group.label}</div>
              {group.items.map((item) => {
                if (item.href === '/admin/settings') {
                  return (
                    <Suspense key={item.href} fallback={null}>
                      <SettingsNav item={item} dirtySections={dirtySections} onNavigate={() => setMobileOpen(false)} />
                    </Suspense>
                  );
                }
                const active = (pathname === item.href || pathname.startsWith(`${item.href}/`))
                  && !(item.href === '/admin/agents' && pathname.startsWith('/admin/agents/withdrawals'));
                const count = item.count ? summary?.counts?.[item.count] : 0;
                return (
                  <Link key={item.href} href={item.href} className={`${styles.navItem} ${active ? styles.active : ''}`}>
                    <span className={styles.navIcon} style={!active && item.color ? { color: item.color } : undefined}>
                      <Icon name={item.icon} />
                    </span>
                    <span style={{ flex: 1 }}>{item.label}</span>
                    {count > 0 && <span className={styles.navCount}>{count}</span>}
                  </Link>
                );
              })}
            </div>
          ))}

          <div className={styles.systemCard}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className={`${styles.statusPillDot} ${status === 'down' ? styles.statusDotDown : status === 'degraded' ? styles.statusDotWarn : ''}`} style={{ width: 8, height: 8 }} />
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#ffffff' }}>System status</span>
            </div>
            <ul className={styles.healthList}>
              <HealthRow
                ok={health?.checks?.database?.ok && healthy !== false}
                label="Database"
                detail={healthy === false || health?.checks?.database?.ok === false ? 'Unreachable' : health?.checks?.database?.ok ? `${health.checks.database.latencyMs} ms` : '…'}
              />
              <HealthRow
                ok={health?.checks?.sms?.ok}
                label="SMS login"
                detail={!health ? '…' : !health.checks.sms.configured ? 'Not configured' : health.checks.sms.ok ? 'Working' : 'Unreachable'}
              />
              <HealthRow
                ok={healthy !== false}
                label="Queue"
                detail={healthy === false ? 'Retrying' : lastPoll ? `Updated ${timeAgo(lastPoll)}` : '…'}
              />
            </ul>
            {health?.lastDepositAt && (
              <p style={{ fontSize: '10px', color: '#94a3b8', margin: '8px 0 0' }}>Last deposit {timeAgo(health.lastDepositAt)}</p>
            )}
          </div>
        </aside>

        <main className={styles.adminMain}>
          <Suspense fallback={<div className={styles.loadingState}><div className={styles.spinner} /></div>}>
            {children}
          </Suspense>
        </main>

        <CommandMenu navigate={(href) => router.push(href)} admin={admin} open={searchOpen} setOpen={setSearchOpen} />
        </ConfirmDialogProvider>
      </div>
    </AdminContext.Provider>
  );
}
