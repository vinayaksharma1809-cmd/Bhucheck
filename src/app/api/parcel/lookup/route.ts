import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';

interface LookupRow {
  id: number;
  jurisdiction_id: number;
  parcel_regime: string;
  khasra_or_plot_no: string;
  ulpin: string;
  area_sqm: number;
  land_use: string;
  center_lat: number;
  center_lng: number;
  geom_geojson: string;
  is_deep_indexed: number;
  state: 'MP' | 'UP';
  district: string;
  tehsil: string;
  area_type: string;
  area_name: string;
  lgd_code: string;
  halka_or_zone_no: string;
  ownership_count: number;
  legal_count: number;
  officials_count: number;
}

export async function GET(request: NextRequest) {
  try {
    seedDatabase();
    const db = getDb();
    const sp = request.nextUrl.searchParams;
    const idParam = sp.get('id');
    const ulpinParam = sp.get('ulpin');
    const jurisdictionIdParam = sp.get('jurisdictionId');
    const khasraParam = sp.get('khasra');

    const baseSelect = `
      SELECT
        p.id, p.jurisdiction_id, p.parcel_regime, p.khasra_or_plot_no, p.ulpin,
        p.area_sqm, p.land_use, p.center_lat, p.center_lng, p.geom_geojson, p.is_deep_indexed,
        j.state, j.district, j.tehsil, j.area_type, j.area_name, j.lgd_code, j.halka_or_zone_no,
        (SELECT COUNT(*) FROM ownership_history oh WHERE oh.parcel_id = p.id) AS ownership_count,
        (SELECT COUNT(*) FROM legal_matters lm WHERE lm.parcel_id = p.id) AS legal_count,
        (SELECT COUNT(*) FROM local_officials lo WHERE lo.jurisdiction_id = p.jurisdiction_id) AS officials_count
      FROM parcels p
      JOIN jurisdictions j ON j.id = p.jurisdiction_id
    `;

    let row: LookupRow | undefined;

    if (idParam) {
      const idNum = Number(idParam);
      if (!Number.isInteger(idNum) || idNum <= 0) {
        return NextResponse.json({ error: 'Invalid parcel id' }, { status: 400 });
      }
      row = db.prepare(`${baseSelect} WHERE p.id = ?`).get(idNum) as LookupRow | undefined;
    } else if (ulpinParam) {
      row = db
        .prepare(`${baseSelect} WHERE LOWER(p.ulpin) = LOWER(?)`)
        .get(ulpinParam.trim()) as LookupRow | undefined;
    } else if (jurisdictionIdParam && khasraParam) {
      const jId = Number(jurisdictionIdParam);
      if (!Number.isInteger(jId) || jId <= 0) {
        return NextResponse.json({ error: 'Invalid jurisdictionId' }, { status: 400 });
      }
      row = db
        .prepare(
          `${baseSelect} WHERE p.jurisdiction_id = ? AND LOWER(p.khasra_or_plot_no) = LOWER(?)`
        )
        .get(jId, khasraParam.trim()) as LookupRow | undefined;
    } else {
      return NextResponse.json(
        { error: 'Provide id, ulpin, or jurisdictionId + khasra' },
        { status: 400 }
      );
    }

    if (!row) {
      return NextResponse.json({ error: 'Parcel not found' }, { status: 404 });
    }

    return NextResponse.json({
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
      availability: {
        has_ownership: row.ownership_count > 0,
        has_legal: row.legal_count > 0,
        has_officials: row.officials_count > 0,
        has_future_plans: true,
        has_facilities: true,
      },
    });
  } catch (error) {
    console.error('GET /api/parcel/lookup error:', error);
    return NextResponse.json(
      { error: 'Failed to lookup parcel' },
      { status: 500 }
    );
  }
}
