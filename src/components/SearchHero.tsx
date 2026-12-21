'use client';

import { useEffect, useState } from 'react';
import { Search, Sparkles, ChevronDown } from 'lucide-react';

export interface JurisdictionItem {
  id: number;
  state: 'MP' | 'UP';
  district: string;
  tehsil: string;
  area_type: 'RURAL_VILLAGE' | 'URBAN_WARD' | 'NAZUL_SECTOR';
  area_name: string;
  lgd_code: string;
  halka_or_zone_no: string;
}

export interface TehsilGroup {
  tehsil: string;
  areas: JurisdictionItem[];
}

export interface DistrictGroup {
  district: string;
  tehsils: TehsilGroup[];
}

interface SuggestMatch {
  id: number;
  ulpin: string;
  khasra_or_plot_no: string;
  parcel_regime: string;
  area_sqm: number;
  land_use: string;
  is_deep_indexed: number;
  jurisdiction_id: number;
  state: 'MP' | 'UP';
  district: string;
  area_name: string;
  area_type: string;
  tehsil: string;
}

interface SearchHeroProps {
  activeState: 'MP' | 'UP';
  districts: DistrictGroup[];
  onSelectParcel: (queryString: string) => void;
}

export default function SearchHero({
  activeState,
  districts,
  onSelectParcel,
}: SearchHeroProps) {
  const [searchMode, setSearchMode] = useState<'village' | 'owner' | 'pincode'>('village');
  const [ownerOrPinQuery, setOwnerOrPinQuery] = useState('');
  const [modeResults, setModeResults] = useState<
    Array<{
      id: number;
      khasra_or_plot_no: string;
      ulpin: string;
      area_name: string;
      district: string;
      live_revenue_owner?: string;
      pincode?: string;
    }>
  >([]);
  const [modeLoading, setModeLoading] = useState(false);

  // Option 1: Cascading Bar
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedTehsil, setSelectedTehsil] = useState('');
  const [selectedJurisdictionId, setSelectedJurisdictionId] = useState('');
  const [khasraInput, setKhasraInput] = useState('');

  // Option 2: Smart Single Search Bar
  const [smartQuery, setSmartQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestMatch[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);

  // Reset cascading selections when state changes
  useEffect(() => {
    setSelectedDistrict('');
    setSelectedTehsil('');
    setSelectedJurisdictionId('');
    setKhasraInput('');
    setSmartQuery('');
    setSuggestions([]);
  }, [activeState]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = smartQuery.trim();
      if (q.length >= 1) {
        fetch(
          `/api/parcel/suggest?q=${encodeURIComponent(q)}&state=${activeState}`
        )
          .then((r) => r.json())
          .then((d) => setSuggestions(d.matches ?? []))
          .catch(() => setSuggestions([]));
      } else {
        setSuggestions([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [smartQuery, activeState]);

  const currentTehsils =
    districts.find((d) => d.district === selectedDistrict)?.tehsils ?? [];
  const currentAreas =
    currentTehsils.find((t) => t.tehsil === selectedTehsil)?.areas ?? [];

  function handleCascadingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selectedJurisdictionId && khasraInput.trim()) {
      onSelectParcel(
        `jurisdictionId=${selectedJurisdictionId}&khasra=${encodeURIComponent(
          khasraInput.trim()
        )}`
      );
    }
  }

  const sampleChips =
    activeState === 'MP'
      ? [
          {
            label: 'Bhopal: 159/2/2 Ratibad',
            query: 'ulpin=815A5HDAA1S2H0',
            amber: false,
          },
          {
            label: 'Bhopal: 142/1 Ratibad',
            query: 'ulpin=23440100142001',
            amber: false,
          },
          {
            label: 'Bhopal: E-3/48 Arera Colony',
            query: 'ulpin=23440100304812',
            amber: false,
          },
          {
            label: 'Indore: 76/1 Bijalpur',
            query: 'ulpin=23450100076001',
            amber: false,
          },
          {
            label: 'Unindexed: Neelbad 91/1',
            query: 'ulpin=23440200091001',
            amber: true,
          },
        ]
      : [
          {
            label: 'Lucknow: Gata 214 Gosainganj',
            query: 'ulpin=09157002140001',
            amber: false,
          },
          {
            label: 'GB Nagar: Gata 118 Bisrakh',
            query: 'ulpin=09141001180001',
            amber: false,
          },
          {
            label: 'Unindexed: Jhunsi Gata 89',
            query: 'ulpin=09175000890001',
            amber: true,
          },
        ];

  async function handleModeSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!ownerOrPinQuery.trim()) return;
    setModeLoading(true);
    try {
      const res = await fetch(
        `/api/search?mode=${searchMode}&q=${encodeURIComponent(
          ownerOrPinQuery.trim()
        )}&state=${activeState}`
      );
      const data = await res.json();
      setModeResults(data.matches ?? []);
    } finally {
      setModeLoading(false);
    }
  }

  return (
    <section className="space-y-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        {/* 3-Mode Search Tabs */}
        <div className="mb-5 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          {(
            [
              ['village', 'Village / Area & Khasra'],
              ['owner', 'Owner Name'],
              ['pincode', 'Pincode'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSearchMode(key);
                setModeResults([]);
              }}
              className={`rounded-lg py-2 transition ${
                searchMode === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {searchMode !== 'village' ? (
          <div className="space-y-3">
            <form onSubmit={handleModeSearch} className="flex gap-2">
              <input
                type="text"
                value={ownerOrPinQuery}
                onChange={(e) => setOwnerOrPinQuery(e.target.value)}
                placeholder={
                  searchMode === 'owner'
                    ? 'Enter owner name (e.g. Kavita Deshmukh or Sunita Verma)...'
                    : 'Enter 6-digit pincode (e.g. 462044)...'
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={modeLoading}
                className="shrink-0 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                {modeLoading ? 'Searching...' : 'Search'}
              </button>
            </form>

            {modeResults.length > 0 && (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {modeResults.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onSelectParcel(`id=${r.id}`)}
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-slate-50"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        Survey/Plot {r.khasra_or_plot_no} • {r.area_name} ({r.district})
                      </div>
                      <div className="text-xs text-slate-500">
                        ULPIN: {r.ulpin}
                        {r.live_revenue_owner ? ` • Owner: ${r.live_revenue_owner}` : ''}
                        {r.pincode ? ` • Pincode: ${r.pincode}` : ''}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-blue-700">Open →</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
        {/* Option 1: Inline Cascading Bar */}
        <form onSubmit={handleCascadingSubmit} className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            OPTION 1: SEARCH BY DISTRICT, TEHSIL &amp;{' '}
            {activeState === 'UP' ? 'KHASRA / GATA' : 'KHASRA'}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="relative">
              <select
                value={selectedDistrict}
                onChange={(e) => {
                  setSelectedDistrict(e.target.value);
                  setSelectedTehsil('');
                  setSelectedJurisdictionId('');
                }}
                className="w-full appearance-none rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 pr-8 text-sm font-medium text-slate-800 focus:border-slate-900 focus:bg-white focus:outline-none"
              >
                <option value="">Select District</option>
                {districts.map((d) => (
                  <option key={d.district} value={d.district}>
                    {d.district}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
            </div>

            <div className="relative">
              <select
                value={selectedTehsil}
                onChange={(e) => {
                  setSelectedTehsil(e.target.value);
                  setSelectedJurisdictionId('');
                }}
                disabled={!selectedDistrict}
                className="w-full appearance-none rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 pr-8 text-sm font-medium text-slate-800 focus:border-slate-900 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="">Select Tehsil / Zone</option>
                {currentTehsils.map((t) => (
                  <option key={t.tehsil} value={t.tehsil}>
                    {t.tehsil}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
            </div>

            <div className="relative">
              <select
                value={selectedJurisdictionId}
                onChange={(e) => setSelectedJurisdictionId(e.target.value)}
                disabled={!selectedTehsil}
                className="w-full appearance-none rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 pr-8 text-sm font-medium text-slate-800 focus:border-slate-900 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="">Select Village / Ward / Nazul</option>
                {currentAreas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.area_name} ({a.halka_or_zone_no})
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <input
                type="text"
                value={khasraInput}
                onChange={(e) => setKhasraInput(e.target.value)}
                placeholder={
                  activeState === 'UP'
                    ? 'Khasra / Gata No. (e.g. 214 or B-24)'
                    : 'Khasra / Plot No. (e.g. 142/1)'
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-4">
              <button
                type="submit"
                disabled={!selectedJurisdictionId || !khasraInput.trim()}
                className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                View Land Report
              </button>
            </div>
          </div>
        </form>

        {/* Horizontal OR Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold tracking-widest text-slate-500">
            OR
          </span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {/* Option 2: Smart Single Search Bar */}
        <div className="relative space-y-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
            OPTION 2: SMART ULPIN OR QUICK TEXT SEARCH
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={smartQuery}
              onFocus={() => setShowDropdown(true)}
              onChange={(e) => {
                setSmartQuery(e.target.value);
                setShowDropdown(true);
              }}
              placeholder={
                activeState === 'UP'
                  ? 'Enter ULPIN / 16-digit Gata code or type "214 Gosainganj"...'
                  : 'Enter 14-digit ULPIN or type "142/1 Ratibad"...'
              }
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>

          {showDropdown && suggestions.length > 0 && (
            <div className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-slate-200 bg-white shadow-xl">
              {suggestions.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setShowDropdown(false);
                    setSmartQuery(`${m.khasra_or_plot_no} ${m.area_name}`);
                    onSelectParcel(`id=${m.id}`);
                  }}
                  className="flex w-full items-center justify-between border-b border-slate-100 px-4 py-2.5 text-left text-sm transition hover:bg-slate-50 last:border-b-0"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {activeState === 'UP' ? 'Gata / Plot' : 'Khasra / Plot'}{' '}
                      {m.khasra_or_plot_no}{' '}
                      <span className="font-normal text-slate-600">
                        • {m.area_name} ({m.district})
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      ULPIN: {m.ulpin} • {m.tehsil}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      m.area_type === 'RURAL_VILLAGE'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-indigo-50 text-indigo-700'
                    }`}
                  >
                    {m.area_type === 'RURAL_VILLAGE' ? 'Rural' : 'Urban'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
          </>
        )}
      </div>

      {/* 3 Quick Clickable Demo Chips */}
      <div className="flex flex-wrap items-center gap-2 px-1 text-xs">
        <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Try a Sample Plot:
        </span>
        {sampleChips.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => onSelectParcel(chip.query)}
            className={`rounded-full border px-3 py-1 font-medium shadow-xs transition ${
              chip.amber
                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>
    </section>
  );
}
