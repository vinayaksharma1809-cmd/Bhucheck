import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';
import { fetchNearbyAuctions, fetchNearbyRera, isIprConfigured } from '@/lib/iprClient';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  seedDatabase();
  const { id } = await context.params;
  const parcelId = Number(id);
  if (!Number.isInteger(parcelId) || parcelId <= 0) {
    return NextResponse.json({ error: 'Invalid parcel id' }, { status: 400 });
  }

  const db = getDb();
  const parcel = db
    .prepare(
      `SELECT j.state, j.district
       FROM parcels p
       JOIN jurisdictions j ON j.id = p.jurisdiction_id
       WHERE p.id = ?`
    )
    .get(parcelId) as { state: 'MP' | 'UP'; district: string } | undefined;

  if (!parcel) {
    return NextResponse.json({ error: 'Parcel not found' }, { status: 404 });
  }

  const auctions = db
    .prepare(
      `SELECT * FROM nearby_auctions WHERE state = ? AND district = ? ORDER BY id ASC`
    )
    .all(parcel.state, parcel.district);

  const reraProjects = db
    .prepare(
      `SELECT * FROM nearby_rera_projects WHERE state = ? AND district = ? ORDER BY id ASC`
    )
    .all(parcel.state, parcel.district);

  const iprAuctions = isIprConfigured() ? await fetchNearbyAuctions(parcel.district) : null;
  const iprRera = isIprConfigured() ? await fetchNearbyRera(parcel.district) : null;

  return NextResponse.json({
    parcel_id: parcelId,
    state: parcel.state,
    district: parcel.district,
    auctions,
    rera_projects: reraProjects,
    ipr: { auctions: iprAuctions, rera: iprRera },
  });
}
