'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Landmark, LogOut, Search, Wallet } from 'lucide-react';
import type { SessionUser } from '@/lib/auth';
import { useLanguage } from '@/context/LanguageContext';

export default function Navbar({
  user,
  activeState = null,
}: {
  user: SessionUser | null;
  activeState?: 'MP' | 'UP' | null;
}) {
  const router = useRouter();
  const { lang, setLang, t } = useLanguage();
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    fetch('/api/wallet')
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.balance_inr === 'number') setBalance(d.balance_inr);
      })
      .catch(() => {});
  }, [user]);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  }

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
            <Landmark className="h-4 w-4 text-emerald-400" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              BhuCheck
            </span>
            <span className="hidden text-xs text-slate-500 sm:block">
              {t('brandSubtitle')}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* EN | हिंदी Toggle */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`rounded-md px-2 py-1 transition ${
                lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`rounded-md px-2 py-1 transition ${
                lang === 'hi' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              हिंदी
            </button>
          </div>
          {activeState ? (
            <div className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/80 md:inline-flex">
              <span>{activeState === 'MP' ? 'Madhya Pradesh' : 'Uttar Pradesh'}</span>
              <span className="text-emerald-400">•</span>
              <Link href="/search" className="underline hover:text-emerald-900">
                Switch State
              </Link>
            </div>
          ) : (
            <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200/80 md:inline-flex">
              MP &amp; UP
            </span>
          )}

          {user ? (
            <>
              <Link
                href="/search"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <Search className="h-3.5 w-3.5" />
                New Search
              </Link>
              <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 sm:inline-flex">
                {user.full_name}
              </span>
              {balance !== null && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                  <Wallet className="h-3 w-3" /> ₹{balance}
                </span>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Sign In
            </Link>
          )}

          <Link
            href="/admin"
            className="text-xs font-medium text-slate-500 transition hover:text-slate-900"
          >
            Admin
          </Link>
        </div>
      </div>
    </header>
  );
}
