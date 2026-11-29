import Link from 'next/link';
import styles from '../admin.module.css';
import Icon from './Icon';

// Headline number with an icon and either a change (delta + period) or a note.
//   delta: { text, tone: good|bad|flat, icon }   exact: full figure, shown on hover
export default function StatCard({ label, value, exact, unit, delta, period, note, icon, iconClass, href }) {
  const content = (
    <>
      <div className={styles.statHeader}>
        <div className={styles.statLabel}>{label}</div>
        <div className={`${styles.iconWrapper} ${styles[iconClass]}`}><Icon name={icon} /></div>
      </div>
      <div className={styles.statValue} title={exact}>
        {value}{unit && <span className={styles.statUnit}> {unit}</span>}
      </div>
      <div className={styles.deltaRow}>
        {delta ? (
          <>
            <span className={`${styles.delta} ${styles[`delta_${delta.tone}`]}`}><Icon name={delta.icon} /> {delta.text}</span>
            <span className={styles.deltaPeriod}>{period}</span>
          </>
        ) : (
          <span className={styles.deltaPeriod}>{note}</span>
        )}
      </div>
    </>
  );
  return href
    ? <Link href={href} className={styles.statCard} style={{ textDecoration: 'none' }}>{content}</Link>
    : <div className={styles.statCard}>{content}</div>;
}
