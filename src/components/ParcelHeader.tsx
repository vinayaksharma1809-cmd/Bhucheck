'use client';

import { useState } from 'react';
import { Copy, Check, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { JurisdictionItem } from './SearchHero';

export interface ParcelHeaderData {
  parcel: {
    id: number;
    ulpin: string;
    khasra_or_plot_no: string;
    parcel_regime: 'RURAL_KHASRA' | 'URBAN_KHASRA' | 'NAZUL_PLOT';
    area_sqm: number;
    land_use: string;
    center_lat: number;
    center_lng: number;
    geom_geojson: GeoJSON.Polygon;
    is_deep_indexed: boolean;
    pincode?: string | null;
    register_id?: string | null;
    land_use_code?: string | null;
    land_type_code?: string | null;
    plot_type?: string | null;
    source_name?: string | null;
    registered_since?: string | null;
    last_read_at?: string | null;
    neighbouring_plots?: string[];
    restricted_land_status?: string;
    live_revenue_owner?: string | null;
    mutation_status?: string | null;
  };
  jurisdiction: JurisdictionItem;
}

export default function ParcelHeader({ data }: { data: ParcelHeaderData }) {
  const [copied, setCopied] = useState(false);

  const areaHectares = (data.parcel.area_sqm / 10000).toFixed(4);
  const areaSqFt = Math.round(data.parcel.area_sqm * 10.7639).toLocaleString();

  function copyUlpin() {
    navigator.clipboard.writeText(data.parcel.ulpin);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800 ring-1 ring-blue-200">
              {data.parcel.parcel_regime.replace('_', ' ')}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {data.jurisdiction.area_type.replace('_', ' ')}
            </span>
          </div>

          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Khasra / Plot {data.parcel.khasra_or_plot_no}
          </h2>
          <p className="text-sm text-slate-600">
            {data.jurisdiction.area_name} • Tehsil {data.jurisdiction.tehsil} •{' '}
            {data.jurisdiction.district}, {data.jurisdiction.state} (
            {data.jurisdiction.halka_or_zone_no})
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              data.parcel.is_deep_indexed
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
            }`}
          >
            {data.parcel.is_deep_indexed ? (
              <>
                <ShieldCheck className="h-3.5 w-3.5" /> Deep-Indexed
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5" /> Basic Index Only
              </>
            )}
          </span>

          <button
            type="button"
            onClick={copyUlpin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 transition hover:bg-slate-100"
            title="Copy 14-character ULPIN"
          >
            <span>ULPIN: {data.parcel.ulpin}</span>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-4">
        <div>
          <div className="text-xs text-slate-500">Area (Hectares)</div>
          <div className="font-semibold text-slate-900">{areaHectares} Ha</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Area (Sq. Ft.)</div>
          <div className="font-semibold text-slate-900">{areaSqFt} sq.ft</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Recorded Land Use</div>
          <div className="font-semibold text-slate-900">{data.parcel.land_use}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">LGD Code</div>
          <div className="font-semibold text-slate-900">{data.jurisdiction.lgd_code}</div>
        </div>
      </div>
    </div>
  );
}
