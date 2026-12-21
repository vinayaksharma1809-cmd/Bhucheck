import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { isAdminAuthenticated } from '@/lib/adminAuth';

function parseCsvLines(text: string): Record<string, string>[] {
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = line.split(',').map((c) => c.trim());
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? '';
    });
    return row;
  });
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { type, content } = body as { type?: string; content?: string };
    if (!type || !content) {
      return NextResponse.json({ error: 'type and content are required' }, { status: 400 });
    }

    const db = getDb();

    if (type === 'geojson_plan') {
      const parsed = JSON.parse(content);
      const features =
        parsed.type === 'FeatureCollection'
          ? parsed.features
          : parsed.type === 'Feature'
          ? [parsed]
          : [{ type: 'Feature', properties: {}, geometry: parsed }];

      const insertPlan = db.prepare(`
        INSERT OR REPLACE INTO govt_plans (
          district, project_name, category, authority, status, details, source_pdf_url, geom_geojson
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      let inserted = 0;
      for (const f of features) {
        const props = f.properties || {};
        insertPlan.run(
          props.district || 'Bhopal',
          props.project_name || `Uploaded Plan ${Date.now()}-${inserted}`,
          props.category || 'Draft Master Plan',
          props.authority || 'T&CP Bhopal',
          props.status || 'Uploaded via Admin',
          props.details || 'Imported GeoJSON overlay',
          props.source_pdf_url || 'https://mptownplan.gov.in/',
          JSON.stringify(f.geometry)
        );
        inserted++;
      }

      return NextResponse.json({ imported: inserted, target: 'govt_plans' });
    }

    const rows = parseCsvLines(content);
    if (rows.length === 0) {
      return NextResponse.json({ error: 'No valid CSV rows found' }, { status: 400 });
    }

    if (type === 'csv_jurisdictions') {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO jurisdictions (district, tehsil, area_type, area_name, lgd_code, halka_or_zone_no)
        VALUES (@district, @tehsil, @area_type, @area_name, @lgd_code, @halka_or_zone_no)
      `);
      let count = 0;
      for (const r of rows) {
        stmt.run({
          district: r.district || 'Bhopal',
          tehsil: r.tehsil,
          area_type: r.area_type || 'RURAL_VILLAGE',
          area_name: r.area_name,
          lgd_code: r.lgd_code || '000000',
          halka_or_zone_no: r.halka_or_zone_no || 'Halka 01',
        });
        count++;
      }
      return NextResponse.json({ imported: count, target: 'jurisdictions' });
    }

    if (type === 'csv_officials') {
      const stmt = db.prepare(`
        INSERT INTO local_officials (jurisdiction_id, role, name, official_phone, office_address, last_verified_at)
        VALUES (@jurisdiction_id, @role, @name, @official_phone, @office_address, @last_verified_at)
      `);
      const today = new Date().toISOString().slice(0, 10);
      let count = 0;
      for (const r of rows) {
        stmt.run({
          jurisdiction_id: Number(r.jurisdiction_id),
          role: r.role || 'Patwari',
          name: r.name,
          official_phone: r.official_phone,
          office_address: r.office_address || 'Tehsil Office, Bhopal',
          last_verified_at: r.last_verified_at || today,
        });
        count++;
      }
      return NextResponse.json({ imported: count, target: 'local_officials' });
    }

    if (type === 'csv_parcels') {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO parcels (
          jurisdiction_id, parcel_regime, khasra_or_plot_no, ulpin, area_sqm,
          land_use, center_lat, center_lng, geom_geojson, is_deep_indexed
        ) VALUES (
          @jurisdiction_id, @parcel_regime, @khasra_or_plot_no, @ulpin, @area_sqm,
          @land_use, @center_lat, @center_lng, @geom_geojson, @is_deep_indexed
        )
      `);
      let count = 0;
      for (const r of rows) {
        const lat = Number(r.center_lat || 23.21);
        const lng = Number(r.center_lng || 77.38);
        const d = 0.0007;
        const poly = JSON.stringify({
          type: 'Polygon',
          coordinates: [
            [
              [lng - d, lat - d],
              [lng + d, lat - d],
              [lng + d, lat + d],
              [lng - d, lat + d],
              [lng - d, lat - d],
            ],
          ],
        });
        stmt.run({
          jurisdiction_id: Number(r.jurisdiction_id),
          parcel_regime: r.parcel_regime || 'RURAL_KHASRA',
          khasra_or_plot_no: r.khasra_or_plot_no,
          ulpin: r.ulpin,
          area_sqm: Number(r.area_sqm || 2000),
          land_use: r.land_use || 'Agricultural',
          center_lat: lat,
          center_lng: lng,
          geom_geojson: poly,
          is_deep_indexed: Number(r.is_deep_indexed || 0),
        });
        count++;
      }
      return NextResponse.json({ imported: count, target: 'parcels' });
    }

    return NextResponse.json({ error: 'Unsupported import type' }, { status: 400 });
  } catch (error) {
    console.error('POST /api/admin/import error:', error);
    return NextResponse.json({ error: 'Import failed' }, { status: 500 });
  }
}
