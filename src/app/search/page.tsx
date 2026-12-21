import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import Navbar from '@/components/Navbar';
import SearchPageClient from '@/components/SearchPageClient';
import { getServerSessionUser } from '@/lib/auth';

async function SearchContent({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>;
}) {
  const user = await getServerSessionUser();
  if (!user) {
    redirect('/login?next=/search');
  }

  const sp = await searchParams;
  const rawState = sp.state?.toUpperCase();
  const activeState: 'MP' | 'UP' | null =
    rawState === 'MP' || rawState === 'UP' ? rawState : null;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar user={user} activeState={activeState} />
      <main className="flex-1">
        <SearchPageClient activeState={activeState} />
      </main>
    </div>
  );
}

export default function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <SearchContent searchParams={searchParams} />
    </Suspense>
  );
}
