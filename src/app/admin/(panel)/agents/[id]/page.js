'use client';
import { useParams } from 'next/navigation';
import PageHeader from '../../../components/PageHeader';
import AgentOverview from '../../../components/AgentViews';
import { useFetch } from '../../../components/useFetch';

export default function AgentDetailPage() {
  const { id } = useParams();
  const { data } = useFetch(`/api/admin/agents/${id}`);
  const title = data?.agent?.email || 'Agent';
  return (
    <>
      <PageHeader title={title} subtitle="Code, users, commission and payouts" icon="user-tag" crumbs={[{ label: 'Agents', href: '/admin/agents' }]} />
      <AgentOverview id={id} isAdmin />
    </>
  );
}
