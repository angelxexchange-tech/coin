'use client';
import { useEffect } from 'react';
import Icon from './Icon';
import styles from '../admin.module.css';

// Right-hand side panel. Closes on Escape or a click on the backdrop.
export default function Drawer({ open, onClose, title, subtitle, headerExtra, children, footer, width = 560 }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className={styles.drawerOverlay} onClick={onClose}>
      <aside
        className={styles.drawer}
        style={{ maxWidth: width }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : 'Details'}
      >
        <header className={styles.drawerHeader}>
          <div style={{ minWidth: 0 }}>
            <div className={styles.drawerTitle}>{title}</div>
            {subtitle && <div className={styles.drawerSubtitle}>{subtitle}</div>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {headerExtra}
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close panel">
              <Icon name="times" />
            </button>
          </div>
        </header>
        <div className={styles.drawerBody}>{children}</div>
        {footer && <footer className={styles.drawerFooter}>{footer}</footer>}
      </aside>
    </div>
  );
}
