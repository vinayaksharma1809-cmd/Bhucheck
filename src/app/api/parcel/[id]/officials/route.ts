import { NextRequest, NextResponse } from 'next/server';
import { getDb, LocalOfficialRow } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    seedDatabase();
    const { id } = await context.params;
    const parcelId = Number(id);
    if (!Number.isInteger(parcelId) || parcelId <= 0) {
      return NextResponse.json({ error: 'Invalid parcel id' }, { status: 400 });
    }

    const db = getDb();
    const parcel = db
      .prepare(
        `SELECT p.id, p.jurisdiction_id, p.sro_office_name, j.area_type, j.area_name, j.tehsil, j.halka_or_zone_no
         FROM parcels p
         JOIN jurisdictions j ON j.id = p.jurisdiction_id
         WHERE p.id = ?`
      )
      .get(parcelId) as
      | {
          id: number;
          jurisdiction_id: number;
          sro_office_name: string | null;
          area_type: string;
          area_name: string;
          tehsil: string;
          halka_or_zone_no: string;
        }
      | undefined;

    if (!parcel) {
      return NextResponse.json({ error: 'Parcel not found' }, { status: 404 });
    }

    const officials = db
      .prepare(
        `SELECT id, jurisdiction_id, role, name, official_phone, office_address, last_verified_at
         FROM local_officials
         WHERE jurisdiction_id = ?
         ORDER BY id ASC`
      )
      .all(parcel.jurisdiction_id) as LocalOfficialRow[];

    return NextResponse.json({
      parcel_id: parcelId,
      jurisdiction_type: parcel.area_type === 'RURAL_VILLAGE' ? 'Rural' : 'Urban',
      area_name: parcel.area_name,
      sro_office_name: parcel.sro_office_name,
      officials,
    });
  } catch (error) {
    console.error('GET /api/parcel/[id]/officials error:', error);
    return NextResponse.json(
      { error: 'Failed to load local officials' },
      { status: 500 }
    );
  }
}
