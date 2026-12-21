import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import ParcelResultsClient from '@/components/ParcelResultsClient';
import { getServerSessionUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';
import type { ParcelHeaderData } from '@/components/ParcelHeader';

async function ParcelContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getServerSessionUser();
  if (!user) {
    redirect(`/login?next=/parcel/${id}`);
  }

  seedDatabase();
  const parcelId = Number(id);
  let parcelData: ParcelHeaderData | null = null;

  if (Number.isInteger(parcelId) && parcelId > 0) {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT
          p.id, p.jurisdiction_id, p.parcel_regime, p.khasra_or_plot_no, p.ulpin,
          p.area_sqm, p.land_use, p.center_lat, p.center_lng, p.geom_geojson, p.is_deep_indexed,
          p.pincode, p.register_id, p.land_use_code, p.land_type_code, p.plot_type,
          p.source_name, p.registered_since, p.last_read_at, p.neighbouring_plots_json,
          p.restricted_land_status,
          j.state, j.district, j.tehsil, j.area_type, j.area_name, j.lgd_code, j.halka_or_zone_no
        FROM parcels p
        JOIN jurisdictions j ON j.id = p.jurisdiction_id
        WHERE p.id = ?`
      )
      .get(parcelId) as
      | {
          id: number;
          jurisdiction_id: number;
          parcel_regime: 'RURAL_KHASRA' | 'URBAN_KHASRA' | 'NAZUL_PLOT';
          khasra_or_plot_no: string;
          ulpin: string;
          area_sqm: number;
          land_use: string;
          center_lat: number;
          center_lng: number;
          geom_geojson: string;
          is_deep_indexed: number;
          pincode: string | null;
          register_id: string | null;
          land_use_code: string | null;
          land_type_code: string | null;
          plot_type: string | null;
          source_name: string | null;
          registered_since: string | null;
          last_read_at: string | null;
          neighbouring_plots_json: string | null;
          restricted_land_status: string | null;
          state: 'MP' | 'UP';
          district: string;
          tehsil: string;
          area_type: 'RURAL_VILLAGE' | 'URBAN_WARD' | 'NAZUL_SECTOR';
          area_name: string;
          lgd_code: string;
          halka_or_zone_no: string;
        }
      | undefined;

    if (row) {
      parcelData = {
        parcel: {
          id: row.id,
          ulpin: row.ulpin,
          khasra_or_plot_no: row.khasra_or_plot_no,
          parcel_regime: row.parcel_regime,
          area_sqm: row.area_sqm,
          land_use: row.land_use,
          center_lat: row.center_lat,
          center_lng: row.center_lng,
          geom_geojson: JSON.parse(row.geom_geojson),
          is_deep_indexed: Boolean(row.is_deep_indexed),
          pincode: row.pincode,
          register_id: row.register_id,
          land_use_code: row.land_use_code,
          land_type_code: row.land_type_code,
          plot_type: row.plot_type,
          source_name: row.source_name,
          registered_since: row.registered_since,
          last_read_at: row.last_read_at,
          neighbouring_plots: row.neighbouring_plots_json
            ? (JSON.parse(row.neighbouring_plots_json) as string[])
            : [],
          restricted_land_status: row.restricted_land_status || 'No overlap found',
        },
        jurisdiction: {
          id: row.jurisdiction_id,
          state: row.state,
          district: row.district,
          tehsil: row.tehsil,
          area_type: row.area_type,
          area_name: row.area_name,
          lgd_code: row.lgd_code,
          halka_or_zone_no: row.halka_or_zone_no,
        },
      };
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar user={user} activeState={parcelData?.jurisdiction.state ?? null} />

      <main className="flex-1">
        {parcelData ? (
          <ParcelResultsClient data={parcelData} />
        ) : (
          <div className="mx-auto max-w-md px-4 py-16 text-center">
            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
              <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
              <h1 className="mt-4 text-lg font-bold text-slate-900">
                Parcel Not Found
              </h1>
              <p className="mt-2 text-xs text-slate-600">
                We could not find a land parcel matching ID &quot;{id}&quot;.
              </p>
              <Link
                href="/search"
                className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Search
              </Link>
            </div>
          </div>
        )}
      </main>

      <footer className="mt-10 border-t border-slate-200/80 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-5 text-xs leading-relaxed text-slate-500 sm:px-6">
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

export default function ParcelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <ParcelContent params={params} />
    </Suspense>
  );
}
