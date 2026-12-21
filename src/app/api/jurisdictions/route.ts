import { NextRequest, NextResponse } from 'next/server';
import { getDb, JurisdictionRow } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';

export async function GET(request: NextRequest) {
  try {
    seedDatabase();
    const db = getDb();
    const stateParam = request.nextUrl.searchParams.get('state')?.toUpperCase();

    const rows = (
      stateParam === 'MP' || stateParam === 'UP'
        ? db
            .prepare(
              `SELECT id, state, district, tehsil, area_type, area_name, lgd_code, halka_or_zone_no
               FROM jurisdictions
               WHERE state = ?
               ORDER BY district ASC, tehsil ASC, area_name ASC`
            )
            .all(stateParam)
        : db
            .prepare(
              `SELECT id, state, district, tehsil, area_type, area_name, lgd_code, halka_or_zone_no
               FROM jurisdictions
               ORDER BY state ASC, district ASC, tehsil ASC, area_name ASC`
            )
            .all()
    ) as JurisdictionRow[];

    const districtMap: Record<string, Record<string, JurisdictionRow[]>> = {};
    for (const row of rows) {
      if (!districtMap[row.district]) districtMap[row.district] = {};
      if (!districtMap[row.district][row.tehsil]) districtMap[row.district][row.tehsil] = [];
      districtMap[row.district][row.tehsil].push(row);
    }

    const districts = Object.entries(districtMap).map(([district, tehsilObj]) => ({
      district,
      tehsils: Object.entries(tehsilObj).map(([tehsil, areas]) => ({
        tehsil,
        areas,
      })),
    }));

    return NextResponse.json({
      state: stateParam || 'ALL',
      districts,
      jurisdictions: rows,
    });
  } catch (error) {
    console.error('GET /api/jurisdictions error:', error);
    return NextResponse.json(
      { error: 'Failed to load jurisdictions' },
      { status: 500 }
    );
  }
}
