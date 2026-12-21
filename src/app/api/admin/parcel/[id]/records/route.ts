import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { isAdminAuthenticated } from '@/lib/adminAuth';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const parcelId = Number(id);
  if (!Number.isInteger(parcelId) || parcelId <= 0) {
    return NextResponse.json({ error: 'Invalid parcel id' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const kind = body?.kind;
  const today = new Date().toISOString().slice(0, 10);
  const db = getDb();

  if (kind === 'ownership') {
    db.prepare(
      `INSERT INTO ownership_history (
        parcel_id, owner_name, seller_name, event_type, event_date,
        source_doc_ref, remarks, is_current, last_verified_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      parcelId,
      body.owner_name,
      body.seller_name || null,
      body.event_type || 'Sale',
      body.event_date || today,
      body.source_doc_ref || 'ADMIN-ENTRY',
      body.remarks || 'Added via District Admin',
      1,
      today
    );
    db.prepare('UPDATE parcels SET is_deep_indexed = 1 WHERE id = ?').run(parcelId);
    return NextResponse.json({ status: 'ok', kind: 'ownership', is_deep_indexed: true });
  }

  if (kind === 'legal') {
    db.prepare(
      `INSERT INTO legal_matters (
        parcel_id, forum, case_no, section_label, status, summary, source_ref, last_verified_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      parcelId,
      body.forum || 'RCMS Revenue Court',
      body.case_no,
      body.section_label || 'MPLRC',
      body.status || 'Pending',
      body.summary || 'Added via District Admin',
      body.source_ref || 'RCMS Bhopal',
      today
    );
    db.prepare('UPDATE parcels SET is_deep_indexed = 1 WHERE id = ?').run(parcelId);
    return NextResponse.json({ status: 'ok', kind: 'legal', is_deep_indexed: true });
  }

  return NextResponse.json({ error: 'Invalid record kind' }, { status: 400 });
}
