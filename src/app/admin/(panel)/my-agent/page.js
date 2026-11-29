'use client';
import PageHeader from '../../components/PageHeader';
import AgentOverview from '../../components/AgentViews';

// A moderator's own agent page
export default function MyAgentPage() {
  return (
    <>
      <PageHeader title="My agent page" subtitle="Share your code, and follow your users and earnings" icon="user-tag" />
      <AgentOverview id="me" isAdmin={false} />
    </>
  );
}
