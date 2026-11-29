import styles from '../admin.module.css';
import Icon from './Icon';
import Breadcrumbs from './Breadcrumbs';

// Page title with breadcrumbs and actions. crumbs: pages above this one, [{ label, href }].
// Pass trail to replace the whole breadcrumb (e.g. to end on a sub-section).
export default function PageHeader({ title, subtitle, icon, actions, crumbs = [], trail }) {
  return (
    <>
      <Breadcrumbs items={trail || [...crumbs, { label: title }]} />
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>
            {icon && <Icon name={icon} style={{ color: 'var(--accent-1)', marginRight: '10px', fontSize: '16px' }} />}
            {title}
          </h1>
          {subtitle && <p className={styles.pageSubtitle}>{subtitle}</p>}
        </div>
        {actions && <div className={styles.pageActions}>{actions}</div>}
      </div>
    </>
  );
}
