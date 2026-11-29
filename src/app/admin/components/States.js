import styles from '../admin.module.css';
import Icon from './Icon';

// The shared "nothing here", "loading" and "failed" states for admin lists and panels

export function EmptyState({ icon = 'inbox', title, desc, compact = false, children }) {
  return (
    <div className={styles.emptyState} style={compact ? { padding: '32px 16px' } : undefined}>
      <div className={styles.emptyIcon}><Icon name={icon} /></div>
      <div className={styles.emptyTitle}>{title}</div>
      {desc && <div className={styles.emptyDesc}>{desc}</div>}
      {children}
    </div>
  );
}

export function Skeleton({ height = 14, width = '100%', style }) {
  return <div className={styles.skeleton} style={{ height, width, ...style }} aria-hidden="true" />;
}

// A few lines of placeholder text, for cards and lists whose content is on its way
export function SkeletonLines({ lines = 3 }) {
  return (
    <div className={styles.skeletonLines} role="status" aria-label="Loading">
      {Array.from({ length: lines }, (_, i) => <Skeleton key={i} width={`${100 - (i % 3) * 18}%`} />)}
    </div>
  );
}

export function LoadError({ message, onRetry }) {
  return (
    <p className={styles.inlineError} style={{ padding: 16, margin: 0 }}>
      <Icon name="exclamation-circle" /> {message}
      {onRetry && <button className={styles.linkBtn} onClick={onRetry}>Try again</button>}
    </p>
  );
}
