'use client';
import styles from '../../admin.module.css';
import Icon from '../../components/Icon';
import { useAdmin } from '../../components/AdminContext';
import PageHeader from '../../components/PageHeader';
import { CredentialsCard, TwoFactorCard, SessionsCard } from '../../components/SecurityCards';

// Agent account page (admins use Settings > Security)
export default function AdminProfilePage() {
  const { admin } = useAdmin();

  return (
    <>
      <PageHeader title="My Profile" subtitle={admin.email} icon="user-shield" />
      <div style={{ maxWidth: 640 }}>
        {!admin.isAdmin && (
          <section className={styles.sectionCard} style={{ marginBottom: 16 }}>
            <header className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>Agent Information</h3>
            </header>
            <div className={styles.panelBody}>
              <div className={styles.kvRow}>
                <span className={styles.kvLabel}>Role</span>
                <span className={styles.kvValue} style={{ color: 'var(--accent-1)', fontWeight: 600 }}>Affiliate Agent</span>
              </div>
              {admin.agent?.code && (
                <div className={styles.kvRow}>
                  <span className={styles.kvLabel}>Invite Code</span>
                  <span className={`${styles.kvValue} ${styles.mono}`}>{admin.agent.code}</span>
                </div>
              )}
              {admin.agent?.commissionPercent != null && (
                <div className={styles.kvRow}>
                  <span className={styles.kvLabel}>Commission Rate</span>
                  <span className={styles.kvValue} style={{ fontWeight: 600 }}>{admin.agent.commissionPercent}% on user deposits</span>
                </div>
              )}
            </div>
          </section>
        )}
        <CredentialsCard email={admin.email} canChangeEmail={admin.isAdmin} />
        <TwoFactorCard />
        <SessionsCard />
      </div>
    </>
  );
}
