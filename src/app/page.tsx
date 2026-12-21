import { Suspense } from 'react';
import Link from 'next/link';
import {
  FileText,
  Scale,
  Users,
  Compass,
  Building2,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import { getServerSessionUser } from '@/lib/auth';

const FEATURES = [
  {
    title: 'Previous Land Ownership',
    desc: 'Mutation history, past transfers & bank liens',
    icon: FileText,
  },
  {
    title: 'Legal & Court Disputes',
    desc: 'RCMS revenue cases, stays & RERA flags',
    icon: Scale,
  },
  {
    title: 'Local Officials Directory',
    desc: 'Patwari Halka, Lekhpal, Gram Pradhan or Ward Officer',
    icon: Users,
  },
  {
    title: 'Future Government Plans',
    desc: 'Master Plan zoning, proposed roads & eco-buffers',
    icon: Compass,
  },
  {
    title: 'Nearby Facilities',
    desc: 'Highways, schools, hospitals & utilities within 1–5 km',
    icon: Building2,
  },
];

async function HomeContent() {
  const user = await getServerSessionUser();
  const ctaHref = user ? '/search' : '/login?next=/search';

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar user={user} />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="mx-auto max-w-5xl px-4 pb-14 pt-14 text-center sm:px-6 sm:pt-20">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/80 px-3.5 py-1 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Madhya Pradesh &amp; Uttar Pradesh • Rural Khasra/Gata &amp; Urban Nazul Verification
          </div>

          <h1 className="mx-auto mt-6 max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
            Know Everything About Any Land Parcel Before You Decide.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Enter a Khasra/Gata number or 14-digit ULPIN to check past ownership history, legal
            disputes, assigned Patwari, Lekhpal, or Ward officials, upcoming government master plans,
            and nearby facilities across MP &amp; UP—all in one place.
          </p>

          <div className="mt-8 flex justify-center">
            <Link
              href={ctaHref}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
            >
              Verify Any Plot
              <ArrowRight className="h-4 w-4 text-emerald-400" />
            </Link>
          </div>
        </section>

        {/* What You Can Check */}
        <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
          <div className="mb-6 text-center">
            <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              What You Can Check
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
                    <Icon className="h-5 w-5 text-emerald-700" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-slate-900">{f.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8">
            <div className="grid gap-6 sm:grid-cols-3">
              {[
                ['1', 'Sign In Quickly', 'Use your account or 1-click Demo Buyer access.'],
                ['2', 'Enter Khasra No. or ULPIN', 'Search by Tehsil & Village or 14-digit ULPIN.'],
                ['3', 'Tap + to Expand Any Report', 'Load ownership, legal, officials & zoning on demand.'],
              ].map(([num, title, sub]) => (
                <div key={num} className="flex items-start gap-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                    {num}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-slate-900">{title}</div>
                    <div className="mt-0.5 text-xs text-slate-600">{sub}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-5 text-xs leading-relaxed text-slate-500 sm:px-6">
          <strong className="text-slate-700">Public-Records Compliance Disclaimer:</strong>{' '}
          Land records, ownership timelines, legal statuses, and master-plan overlays displayed on
          this portal are compiled from public revenue (Bhulekh / RCMS) and T&amp;CP sources for
          preliminary verification only. Certified copies must be verified at the concerned
          Tehsil, Nazul, or Sub-Registrar office before executing any financial transaction.
        </div>
      </footer>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <HomeContent />
    </Suspense>
  );
}
