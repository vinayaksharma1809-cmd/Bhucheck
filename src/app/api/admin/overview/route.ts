import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { seedDatabase } from '@/lib/seed';
import { isAdminAuthenticated } from '@/lib/adminAuth';

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  seedDatabase();
  const db = getDb();

  const officials = db
    .prepare(
      `SELECT lo.id, lo.jurisdiction_id, lo.role, lo.name, lo.official_phone,
              lo.office_address, lo.last_verified_at, j.state, j.district, j.tehsil, j.area_name, j.area_type
       FROM local_officials lo
       JOIN jurisdictions j ON j.id = lo.jurisdiction_id
       ORDER BY j.state ASC, j.district ASC, j.tehsil ASC, j.area_name ASC, lo.id ASC`
    )
    .all();

  const transferTickets = db
    .prepare(
      `SELECT our.id, our.official_id, our.suggested_name, our.suggested_phone,
              our.note, our.created_at, lo.role, lo.name AS current_name, j.area_name
       FROM official_update_reports our
       JOIN local_officials lo ON lo.id = our.official_id
       JOIN jurisdictions j ON j.id = lo.jurisdiction_id
       ORDER BY our.id DESC`
    )
    .all();

  const reportRequests = db
    .prepare(
      `SELECT rr.id, rr.parcel_id, rr.requester_name, rr.requester_phone,
              rr.note, rr.created_at, p.khasra_or_plot_no, p.ulpin, j.area_name
       FROM report_requests rr
       JOIN parcels p ON p.id = rr.parcel_id
       JOIN jurisdictions j ON j.id = p.jurisdiction_id
       ORDER BY rr.id DESC`
    )
    .all();

  const parcels = db
    .prepare(
      `SELECT p.id, p.khasra_or_plot_no, p.ulpin, p.parcel_regime, p.is_deep_indexed,
              j.state, j.district, j.area_name, j.tehsil
       FROM parcels p
       JOIN jurisdictions j ON j.id = p.jurisdiction_id
       ORDER BY p.id ASC`
    )
    .all();

  return NextResponse.json({
    officials,
    transfer_tickets: transferTickets,
    report_requests: reportRequests,
    parcels,
  });
}
