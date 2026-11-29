'use client';
import Link from 'next/link';
import styles from '../admin.module.css';
import Icon from './Icon';
import { useAdmin } from './AdminContext';

// items: [{ label, href? }]; the last one is the current page. Starts at the dashboard for
// admins (moderators don't have one).
export default function Breadcrumbs({ items }) {
  const { admin } = useAdmin();
  const trail = admin?.isAdmin ? [{ label: 'Dashboard', href: '/admin/dashboard' }, ...items] : items;
  return (
    <nav className={styles.breadcrumb} aria-label="Breadcrumb">
      {trail.map((item, i) => {
        const last = i === trail.length - 1;
        return (
          <span key={item.label} className={styles.breadcrumbItem}>
            {i > 0 && <Icon name="chevron-right" />}
            {last || !item.href
              ? <span aria-current={last ? 'page' : undefined}>{item.label}</span>
              : <Link href={item.href} className={styles.link}>{item.label}</Link>}
          </span>
        );
      })}
    </nav>
  );
}
