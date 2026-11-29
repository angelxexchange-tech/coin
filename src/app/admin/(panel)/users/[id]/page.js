'use client';
import { useParams, useRouter } from 'next/navigation';
import Icon from '../../../components/Icon';
import styles from '../../../admin.module.css';
import UserDetail from '../../../components/UserDetail';
import { useFetch } from '../../../components/useFetch';
import { EmptyState, SkeletonLines } from '../../../components/States';

export default function UserDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  // Keeps showing the current data while reloading after a change
  const { data, error, reload } = useFetch(`/api/admin/users/${id}`);

  if (error && !data) {
    return (
      <EmptyState icon="user-slash" title={error}>
        <button className={`${styles.btn} ${styles.btnSecondary}`} style={{ marginTop: 16 }} onClick={() => router.push('/admin/users')}>
          <Icon name="arrow-left" /> Back to users
        </button>
      </EmptyState>
    );
  }
  if (!data || String(data.user._id) !== String(id)) {
    return <div className={styles.sectionCard}><SkeletonLines lines={6} /></div>;
  }

  return <UserDetail key={data.user._id} user={data.user} reload={reload} />;
}
