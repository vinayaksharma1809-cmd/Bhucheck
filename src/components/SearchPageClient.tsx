'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import SearchHero, { type DistrictGroup } from '@/components/SearchHero';

export default function SearchPageClient({
  activeState,
}: {
  activeState: 'MP' | 'UP' | null;
}) {
  const router = useRouter();
  const [selectedState, setSelectedState] = useState<'MP' | 'UP'>(activeState || 'MP');
  const [districts, setDistricts] = useState<DistrictGroup[]>([]);
  const [error, setError] = useState('');
  const [navigating, setNavigating] = useState(false);

  useEffect(() => {
    fetch(`/api/jurisdictions?state=${selectedState}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.districts) setDistricts(d.districts);
      })
      .catch(() => {});
  }, [selectedState]);

  async function handleSelectParcel(queryString: string) {
    setError('');
    setNavigating(true);

    const idMatch = queryString.match(/^id=(\d+)$/);
    if (idMatch) {
      router.push(`/parcel/${idMatch[1]}`);
      return;
    }

    try {
      const res = await fetch(`/api/parcel/lookup?${queryString}`);
      const data = await res.json();
      if (!res.ok || !data?.parcel?.id) {
        setError(
          data.error ||
            'No matching parcel found. Please check the Khasra/Gata number or ULPIN.'
        );
        setNavigating(false);
        return;
      }
      router.push(`/parcel/${data.parcel.id}`);
    } catch {
      setError('Network error while looking up parcel.');
      setNavigating(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Search Land Records
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search by Village &amp; Khasra, Owner Name, Pincode, or 14-digit ULPIN
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold shadow-xs">
          <button
            type="button"
            onClick={() => setSelectedState('MP')}
            className={`rounded-lg px-3 py-1.5 transition ${
              selectedState === 'MP'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Madhya Pradesh (MP)
          </button>
          <button
            type="button"
            onClick={() => setSelectedState('UP')}
            className={`rounded-lg px-3 py-1.5 transition ${
              selectedState === 'UP'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Uttar Pradesh (UP)
          </button>
        </div>
      </div>

      <SearchHero
        activeState={selectedState}
        districts={districts}
        onSelectParcel={handleSelectParcel}
      />

      {navigating && (
        <div className="mt-4 text-center text-xs font-medium text-slate-500">
          Opening parcel report...
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center text-sm text-rose-700">
          {error}
        </div>
      )}
    </div>
  );
}
