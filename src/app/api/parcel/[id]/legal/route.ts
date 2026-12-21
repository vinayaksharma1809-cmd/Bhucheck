import { NextRequest, NextResponse } from 'next/server';
import { getDb, LegalMatterRow } from '@/lib/db';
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
      .prepare('SELECT id FROM parcels WHERE id = ?')
      .get(parcelId) as { id: number } | undefined;

    if (!parcel) {
      return NextResponse.json({ error: 'Parcel not found' }, { status: 404 });
    }

    const litigationCases = db
      .prepare(
        `SELECT id, parcel_id, forum, case_no, section_label, status,
                summary, source_ref, last_verified_at
         FROM legal_matters
         WHERE parcel_id = ?
         ORDER BY id ASC`
      )
      .all(parcelId) as LegalMatterRow[];

    const gpaCheck = db
      .prepare('SELECT * FROM gpa_records WHERE parcel_id = ? LIMIT 1')
      .get(parcelId) as Record<string, unknown> | undefined;

    const transferRestrictions = db
      .prepare('SELECT * FROM transfer_restrictions WHERE parcel_id = ?')
      .all(parcelId) as Array<Record<string, unknown>>;

    let overallRisk: 'Clear' | 'Attention' | 'High Risk' = 'Clear';
    const hasStay = litigationCases.some((r) => r.status === 'Stay Order');
    const hasBlocked = transferRestrictions.some((r) => r.severity === 'Blocked');
    const hasUnverifiedGpa =
      gpaCheck &&
      gpaCheck.has_gpa === 1 &&
      (gpaCheck.is_registered === 0 || gpaCheck.principal_alive_verified === 0);

    if (hasStay || hasBlocked || hasUnverifiedGpa) {
      overallRisk = 'High Risk';
    } else if (
      litigationCases.some((r) => r.status === 'Pending') ||
      transferRestrictions.some((r) => r.severity === 'Attention')
    ) {
      overallRisk = 'Attention';
    }

    return NextResponse.json({
      parcel_id: parcelId,
      overall_risk: overallRisk,
      gpa_check: gpaCheck
        ? {
            ...gpaCheck,
            has_gpa: Boolean(gpaCheck.has_gpa),
            is_registered: Boolean(gpaCheck.is_registered),
            principal_alive_verified: Boolean(gpaCheck.principal_alive_verified),
          }
        : null,
      litigation_cases: litigationCases,
      transfer_restrictions: transferRestrictions,
      disclaimer:
        'Mandatory Verification Notice: Revenue (RCMS/RCCMS), Civil Court (e-Courts), RERA, and CERSAI records shown here are indicative snapshots. Always verify live case status on services.ecourts.gov.in before executing any conveyance.',
    });
  } catch (error) {
    console.error('GET /api/parcel/[id]/legal error:', error);
    return NextResponse.json(
      { error: 'Failed to load legal matters' },
      { status: 500 }
    );
  }
}
