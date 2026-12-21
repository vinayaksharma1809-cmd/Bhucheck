import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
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
        `SELECT p.id, p.area_sqm, p.circle_rate_per_sqm, p.pending_tax_dues_inr,
                p.diversion_status, j.state
         FROM parcels p
         JOIN jurisdictions j ON j.id = p.jurisdiction_id
         WHERE p.id = ?`
      )
      .get(parcelId) as
      | {
          id: number;
          area_sqm: number;
          circle_rate_per_sqm: number | null;
          pending_tax_dues_inr: number | null;
          diversion_status: string | null;
          state: 'MP' | 'UP';
        }
      | undefined;

    if (!parcel) {
      return NextResponse.json({ error: 'Parcel not found' }, { status: 404 });
    }

    const rateSqm = parcel.circle_rate_per_sqm ?? 0;
    const rateSqft = Number((rateSqm / 10.7639).toFixed(2));
    const circleValue = Math.round(parcel.area_sqm * rateSqm);

    const rules =
      parcel.state === 'MP'
        ? {
            stamp_duty_pct: 7.5,
            registration_fee_pct: 3.0,
            diversion_fee_pct: 1.5,
            demarcation_estimate_inr: 5000,
          }
        : {
            stamp_duty_pct_male: 7.0,
            stamp_duty_pct_female_upto_1cr: 6.0,
            stamp_duty_pct_joint: 6.5,
            registration_fee_pct: 1.0,
            diversion_fee_pct: 2.0,
            demarcation_estimate_inr: 5000,
          };

    return NextResponse.json({
      parcel_id: parcelId,
      state: parcel.state,
      area_sqm: parcel.area_sqm,
      circle_rate_per_sqm: rateSqm,
      circle_rate_per_sqft: rateSqft,
      estimated_circle_value_inr: circleValue,
      pending_tax_dues_inr: parcel.pending_tax_dues_inr ?? 0,
      diversion_status: parcel.diversion_status || 'Agricultural',
      rules,
      tds_threshold_inr: 5000000,
      tds_rate_pct: 1,
    });
  } catch (error) {
    console.error('GET /api/parcel/[id]/costs error:', error);
    return NextResponse.json(
      { error: 'Failed to load parcel costs' },
      { status: 500 }
    );
  }
}
