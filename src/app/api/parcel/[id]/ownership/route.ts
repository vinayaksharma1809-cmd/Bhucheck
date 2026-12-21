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
        `SELECT id, is_deep_indexed, live_revenue_owner, mutation_status,
                revenue_record_ref, revenue_last_checked
         FROM parcels WHERE id = ?`
      )
      .get(parcelId) as
      | {
          id: number;
          is_deep_indexed: number;
          live_revenue_owner: string | null;
          mutation_status: string | null;
          revenue_record_ref: string | null;
          revenue_last_checked: string | null;
        }
      | undefined;

    if (!parcel) {
      return NextResponse.json({ error: 'Parcel not found' }, { status: 404 });
    }

    const history = db
      .prepare(
        `SELECT id, parcel_id, owner_name, seller_name, event_type, event_date,
                source_doc_ref, remarks, is_current, last_verified_at,
                deed_type, deed_registration_no, sro_name, consideration_amount_inr, is_gap_flagged
         FROM ownership_history
         WHERE parcel_id = ? AND deed_type IN ('Mother Deed', 'Sale Deed')
         ORDER BY event_date ASC, id ASC`
      )
      .all(parcelId) as Array<Record<string, unknown>>;

    const firstDate = history[0]?.event_date as string | undefined;
    const lastDate = history[history.length - 1]?.event_date as string | undefined;
    const spanYears =
      firstDate && lastDate
        ? Math.max(0, new Date(lastDate).getFullYear() - new Date(firstDate).getFullYear())
        : 0;

    const latestDeed = history[history.length - 1];
    const latestBuyer = (latestDeed?.owner_name as string) ?? null;

    return NextResponse.json({
      parcel_id: parcelId,
      is_deep_indexed: Boolean(parcel.is_deep_indexed),
      chain_summary: {
        span_years: spanYears,
        has_mother_deed: history.some((h) => h.deed_type === 'Mother Deed'),
        deed_count: history.length,
        has_continuity_gap: history.some((h) => h.is_gap_flagged === 1),
      },
      live_revenue_match: {
        live_revenue_owner: parcel.live_revenue_owner,
        latest_sale_deed_buyer: latestBuyer,
        mutation_status: parcel.mutation_status || 'Pending',
        revenue_record_ref: parcel.revenue_record_ref,
        revenue_last_checked: parcel.revenue_last_checked,
      },
      timeline: history.map((h) => ({
        ...h,
        is_current: Boolean(h.is_current),
        is_gap_flagged: Boolean(h.is_gap_flagged),
      })),
    });
  } catch (error) {
    console.error('GET /api/parcel/[id]/ownership error:', error);
    return NextResponse.json(
      { error: 'Failed to load ownership history' },
      { status: 500 }
    );
  }
}
