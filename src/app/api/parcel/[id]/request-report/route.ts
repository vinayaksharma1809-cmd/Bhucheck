import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';

const RequestReportSchema = z.object({
  requester_name: z.string().trim().min(2, 'Name is required').max(100),
  requester_phone: z
    .string()
    .trim()
    .min(7, 'Valid phone number is required')
    .max(20),
  note: z.string().trim().max(500).optional().default(''),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    seedDatabase();
    const { id } = await context.params;
    const parcelId = Number(id);
    if (!Number.isInteger(parcelId) || parcelId <= 0) {
      return NextResponse.json({ error: 'Invalid parcel id' }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = RequestReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const db = getDb();
    const parcel = db
      .prepare('SELECT id FROM parcels WHERE id = ?')
      .get(parcelId) as { id: number } | undefined;

    if (!parcel) {
      return NextResponse.json({ error: 'Parcel not found' }, { status: 404 });
    }

    const info = db
      .prepare(
        `INSERT INTO report_requests (parcel_id, requester_name, requester_phone, note)
         VALUES (?, ?, ?, ?)`
      )
      .run(
        parcelId,
        parsed.data.requester_name,
        parsed.data.requester_phone,
        parsed.data.note
      );

    return NextResponse.json(
      {
        id: Number(info.lastInsertRowid),
        parcel_id: parcelId,
        status: 'submitted',
        message: 'Deep verification report request recorded.',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/parcel/[id]/request-report error:', error);
    return NextResponse.json(
      { error: 'Failed to submit report request' },
      { status: 500 }
    );
  }
}
