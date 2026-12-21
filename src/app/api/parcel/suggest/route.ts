import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';

interface SuggestRow {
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

export async function GET(request: NextRequest) {
  try {
    seedDatabase();
    const db = getDb();
    const q = (request.nextUrl.searchParams.get('q') ?? '').trim();
    const stateParam = request.nextUrl.searchParams.get('state')?.toUpperCase();
    const stateFilter = stateParam === 'MP' || stateParam === 'UP' ? stateParam : null;

    if (!q) {
      const defaults = (
        stateFilter
          ? db
              .prepare(
                `SELECT p.id, p.ulpin, p.khasra_or_plot_no, p.parcel_regime, p.area_sqm,
                        p.land_use, p.is_deep_indexed, p.jurisdiction_id,
                        j.state, j.district, j.area_name, j.area_type, j.tehsil
                 FROM parcels p
                 JOIN jurisdictions j ON j.id = p.jurisdiction_id
                 WHERE j.state = ?
                 ORDER BY p.id ASC
                 LIMIT 10`
              )
              .all(stateFilter)
          : db
              .prepare(
                `SELECT p.id, p.ulpin, p.khasra_or_plot_no, p.parcel_regime, p.area_sqm,
                        p.land_use, p.is_deep_indexed, p.jurisdiction_id,
                        j.state, j.district, j.area_name, j.area_type, j.tehsil
                 FROM parcels p
                 JOIN jurisdictions j ON j.id = p.jurisdiction_id
                 ORDER BY p.id ASC
                 LIMIT 10`
              )
              .all()
      ) as SuggestRow[];
      return NextResponse.json({ query: q, matches: defaults });
    }

    const tokens = q
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const allRows = (
      stateFilter
        ? db
            .prepare(
              `SELECT p.id, p.ulpin, p.khasra_or_plot_no, p.parcel_regime, p.area_sqm,
                      p.land_use, p.is_deep_indexed, p.jurisdiction_id,
                      j.state, j.district, j.area_name, j.area_type, j.tehsil
               FROM parcels p
               JOIN jurisdictions j ON j.id = p.jurisdiction_id
               WHERE j.state = ?`
            )
            .all(stateFilter)
        : db
            .prepare(
              `SELECT p.id, p.ulpin, p.khasra_or_plot_no, p.parcel_regime, p.area_sqm,
                      p.land_use, p.is_deep_indexed, p.jurisdiction_id,
                      j.state, j.district, j.area_name, j.area_type, j.tehsil
               FROM parcels p
               JOIN jurisdictions j ON j.id = p.jurisdiction_id`
            )
            .all()
    ) as SuggestRow[];

    const scored = allRows
      .map((row) => {
        const haystack = [
          row.ulpin,
          row.khasra_or_plot_no,
          row.area_name,
          row.tehsil,
          row.parcel_regime,
        ]
          .join(' ')
          .toLowerCase();

        const matchesAll = tokens.every((t) => haystack.includes(t));
        if (!matchesAll) return null;

        let score = 0;
        const qLower = q.toLowerCase();
        if (row.ulpin.toLowerCase() === qLower) score += 100;
        if (row.khasra_or_plot_no.toLowerCase() === qLower) score += 80;
        if (row.khasra_or_plot_no.toLowerCase().startsWith(tokens[0])) score += 40;
        if (row.area_name.toLowerCase().includes(qLower)) score += 20;
        return { row, score };
      })
      .filter((item): item is { row: SuggestRow; score: number } => item !== null)
      .sort((a, b) => b.score - a.score || a.row.id - b.row.id)
      .slice(0, 10)
      .map((item) => item.row);

    return NextResponse.json({ query: q, matches: scored });
  } catch (error) {
    console.error('GET /api/parcel/suggest error:', error);
    return NextResponse.json(
      { error: 'Failed to search parcels' },
      { status: 500 }
    );
  }
}
