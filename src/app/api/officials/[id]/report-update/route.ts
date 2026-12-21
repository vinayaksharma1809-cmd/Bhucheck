import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';

const ReportUpdateSchema = z.object({
  suggested_name: z.string().trim().min(2, 'Suggested name is required').max(100),
  suggested_phone: z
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
    const officialId = Number(id);
    if (!Number.isInteger(officialId) || officialId <= 0) {
      return NextResponse.json({ error: 'Invalid official id' }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = ReportUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const db = getDb();
    const official = db
      .prepare('SELECT id FROM local_officials WHERE id = ?')
      .get(officialId) as { id: number } | undefined;

    if (!official) {
      return NextResponse.json({ error: 'Official not found' }, { status: 404 });
    }

    const info = db
      .prepare(
        `INSERT INTO official_update_reports (official_id, suggested_name, suggested_phone, note)
         VALUES (?, ?, ?, ?)`
      )
      .run(
        officialId,
        parsed.data.suggested_name,
        parsed.data.suggested_phone,
        parsed.data.note
      );

    return NextResponse.json(
      {
        id: Number(info.lastInsertRowid),
        official_id: officialId,
        status: 'submitted',
        message: 'Official contact update suggestion recorded for review.',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/officials/[id]/report-update error:', error);
    return NextResponse.json(
      { error: 'Failed to submit official update' },
      { status: 500 }
    );
  }
}
