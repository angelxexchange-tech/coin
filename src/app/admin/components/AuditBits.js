'use client';
import { useState } from 'react';
import Icon from './Icon';
import styles from '../admin.module.css';
import { AUDIT_ACTIONS } from '@/lib/adminConstants';

const TONE_CLASS = { green: 'badgeGreen', red: 'badgeRed', blue: 'badgeBlue', yellow: 'badgeYellow', purple: 'badgePurple' };

// Coloured label for an audit log action (DEPOSIT_APPROVED -> "Deposit approved")
export function AuditBadge({ action }) {
  const meta = AUDIT_ACTIONS[action] || { label: action, tone: 'blue' };
  return <span className={`${styles.statBadge} ${styles[TONE_CLASS[meta.tone]]}`}>{meta.label}</span>;
}

// Expandable "field: from -> to" list for entries that changed values
export function AuditChanges({ changes }) {
  const [open, setOpen] = useState(false);
  const entries = Object.entries(changes || {});
  if (!entries.length) return null;
  return (
    <div style={{ marginTop: 6 }}>
      <button className={styles.linkBtn} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}>
        <Icon name={`chevron-${open ? 'up' : 'down'}`} /> {entries.length} change{entries.length > 1 ? 's' : ''}
      </button>
      {open && (
        <div className={styles.changeList}>
          {entries.map(([field, { from, to }]) => (
            <div key={field} className={styles.changeRow}>
              <span className={styles.mono}>{field}</span>
              <span className={styles.changeFrom}>{JSON.stringify(from)}</span>
              <Icon name="arrow-right" />
              <span className={styles.changeTo}>{JSON.stringify(to)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
