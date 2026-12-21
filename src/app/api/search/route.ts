import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';
import { isIprConfigured, searchByLocationOrPincode, searchByOwnerName } from '@/lib/iprClient';

export async function GET(request: NextRequest) {
  try {
    seedDatabase();
    const db = getDb();
    const sp = request.nextUrl.searchParams;
    const mode = sp.get('mode') || 'owner';
    const q = (sp.get('q') ?? '').trim();
    const stateParam = sp.get('state')?.toUpperCase();
    const stateFilter = stateParam === 'MP' || stateParam === 'UP' ? stateParam : null;

    if (!q) {
      return NextResponse.json({ mode, matches: [] });
    }

    if (mode === 'pincode') {
      const rows = (
        stateFilter
          ? db
              .prepare(
                `SELECT p.id, p.ulpin, p.khasra_or_plot_no, p.pincode, p.area_sqm,
                        j.state, j.district, j.tehsil, j.area_name, j.area_type
                 FROM parcels p
                 JOIN jurisdictions j ON j.id = p.jurisdiction_id
                 WHERE j.state = ? AND p.pincode LIKE ?
                 LIMIT 15`
              )
              .all(stateFilter, `%${q}%`)
          : db
              .prepare(
                `SELECT p.id, p.ulpin, p.khasra_or_plot_no, p.pincode, p.area_sqm,
                        j.state, j.district, j.tehsil, j.area_name, j.area_type
                 FROM parcels p
                 JOIN jurisdictions j ON j.id = p.jurisdiction_id
                 WHERE p.pincode LIKE ?
                 LIMIT 15`
              )
              .all(`%${q}%`)
      ) as Array<Record<string, unknown>>;

      const iprMatches = isIprConfigured() ? await searchByLocationOrPincode(q) : null;
      return NextResponse.json({ mode, matches: rows, ipr: iprMatches });
    }

    // Owner Name search
    const rows = (
      stateFilter
        ? db
            .prepare(
              `SELECT DISTINCT p.id, p.ulpin, p.khasra_or_plot_no, p.live_revenue_owner,
                      j.state, j.district, j.tehsil, j.area_name, j.area_type
               FROM parcels p
               JOIN jurisdictions j ON j.id = p.jurisdiction_id
               LEFT JOIN ownership_history oh ON oh.parcel_id = p.id
               WHERE j.state = ?
                 AND (LOWER(COALESCE(p.live_revenue_owner, '')) LIKE LOWER(?)
                      OR LOWER(COALESCE(oh.owner_name, '')) LIKE LOWER(?))
               LIMIT 15`
            )
            .all(stateFilter, `%${q}%`, `%${q}%`)
        : db
            .prepare(
              `SELECT DISTINCT p.id, p.ulpin, p.khasra_or_plot_no, p.live_revenue_owner,
                      j.state, j.district, j.tehsil, j.area_name, j.area_type
               FROM parcels p
               JOIN jurisdictions j ON j.id = p.jurisdiction_id
               LEFT JOIN ownership_history oh ON oh.parcel_id = p.id
               WHERE LOWER(COALESCE(p.live_revenue_owner, '')) LIKE LOWER(?)
                  OR LOWER(COALESCE(oh.owner_name, '')) LIKE LOWER(?)
               LIMIT 15`
            )
            .all(`%${q}%`, `%${q}%`)
    ) as Array<Record<string, unknown>>;

    const iprMatches = isIprConfigured()
      ? await searchByOwnerName(q, stateFilter ?? undefined)
      : null;

    return NextResponse.json({ mode: 'owner', matches: rows, ipr: iprMatches });
  } catch (error) {
    console.error('GET /api/search error:', error);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}
