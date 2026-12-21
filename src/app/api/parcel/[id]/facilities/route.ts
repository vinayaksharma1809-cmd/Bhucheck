import { NextRequest, NextResponse } from 'next/server';
import * as turf from '@turf/turf';
import { getDb, FacilityRow } from '@/lib/db';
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
        `SELECT p.id, p.center_lat, p.center_lng, j.state
         FROM parcels p
         JOIN jurisdictions j ON j.id = p.jurisdiction_id
         WHERE p.id = ?`
      )
      .get(parcelId) as { id: number; center_lat: number; center_lng: number; state: string } | undefined;

    if (!parcel) {
      return NextResponse.json({ error: 'Parcel not found' }, { status: 404 });
    }

    const facilities = db
      .prepare('SELECT id, state, name, category, lat, lng FROM facilities WHERE state = ?')
      .all(parcel.state) as FacilityRow[];

    const origin = turf.point([parcel.center_lng, parcel.center_lat]);

    const withDistances = facilities
      .map((f) => {
        const dist = turf.distance(origin, turf.point([f.lng, f.lat]), {
          units: 'kilometers',
        });
        return {
          ...f,
          distance_km: Number(dist.toFixed(2)),
        };
      })
      .filter((f) => f.distance_km <= 5.0)
      .sort((a, b) => a.distance_km - b.distance_km);

    return NextResponse.json({
      parcel_id: parcelId,
      within_1km: withDistances.filter((f) => f.distance_km <= 1.0),
      within_3km: withDistances.filter((f) => f.distance_km > 1.0 && f.distance_km <= 3.0),
      within_5km: withDistances.filter((f) => f.distance_km > 3.0 && f.distance_km <= 5.0),
    });
  } catch (error) {
    console.error('GET /api/parcel/[id]/facilities error:', error);
    return NextResponse.json(
      { error: 'Failed to load nearby facilities' },
      { status: 500 }
    );
  }
}
