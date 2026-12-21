import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { isAdminAuthenticated } from '@/lib/adminAuth';

const UpdateOfficialSchema = z.object({
  name: z.string().trim().min(2).max(120),
  official_phone: z.string().trim().min(7).max(25),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const officialId = Number(id);
  if (!Number.isInteger(officialId) || officialId <= 0) {
    return NextResponse.json({ error: 'Invalid official id' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = UpdateOfficialSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const db = getDb();
  const info = db
    .prepare(
      `UPDATE local_officials
       SET name = ?, official_phone = ?, last_verified_at = ?
       WHERE id = ?`
    )
    .run(parsed.data.name, parsed.data.official_phone, today, officialId);

  if (info.changes === 0) {
    return NextResponse.json({ error: 'Official not found' }, { status: 404 });
  }

  return NextResponse.json({
    id: officialId,
    name: parsed.data.name,
    official_phone: parsed.data.official_phone,
    last_verified_at: today,
  });
}
