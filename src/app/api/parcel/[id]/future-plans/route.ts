import { NextRequest, NextResponse } from 'next/server';
import * as turf from '@turf/turf';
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
        `SELECT p.id, p.center_lat, p.center_lng, p.geom_geojson,
                p.master_plan_zone, p.permissible_far, p.max_ground_coverage_pct,
                p.diversion_status, p.diversion_order_no, p.diversion_date, p.diversion_authority,
                j.state
         FROM parcels p
         JOIN jurisdictions j ON j.id = p.jurisdiction_id
         WHERE p.id = ?`
      )
      .get(parcelId) as
      | {
          id: number;
          center_lat: number;
          center_lng: number;
          geom_geojson: string;
          master_plan_zone: string | null;
          permissible_far: string | null;
          max_ground_coverage_pct: number | null;
          diversion_status: string | null;
          diversion_order_no: string | null;
          diversion_date: string | null;
          diversion_authority: string | null;
          state: string;
        }
      | undefined;

    if (!parcel) {
      return NextResponse.json({ error: 'Parcel not found' }, { status: 404 });
    }

    const plans = db
      .prepare(
        `SELECT id, state, district, project_name, category, authority, status, details,
                source_pdf_url, geom_geojson, setback_meters, gazette_ref
         FROM govt_plans
         WHERE state = ?`
      )
      .all(parcel.state) as Array<Record<string, unknown>>;

    const parcelGeom = JSON.parse(parcel.geom_geojson) as GeoJSON.Polygon;
    const parcelFeature = turf.feature(parcelGeom);
    const parcelCentroid = turf.point([parcel.center_lng, parcel.center_lat]);

    const matched = plans
      .map((plan) => {
        const planGeom = JSON.parse(plan.geom_geojson as string) as
          | GeoJSON.Polygon
          | GeoJSON.LineString;
        const planFeature = turf.feature(planGeom);
        const intersects = turf.booleanIntersects(parcelFeature, planFeature);

        let distanceKm = 0;
        if (!intersects) {
          if (planGeom.type === 'LineString') {
            distanceKm = turf.pointToLineDistance(
              parcelCentroid,
              planFeature as GeoJSON.Feature<GeoJSON.LineString>,
              { units: 'kilometers' }
            );
          } else {
            const planCenter = turf.centroid(planFeature);
            distanceKm = turf.distance(parcelCentroid, planCenter, { units: 'kilometers' });
          }
        }

        return {
          id: plan.id as number,
          district: plan.district as string,
          project_name: plan.project_name as string,
          category: plan.category as string,
          authority: plan.authority as string,
          status: plan.status as string,
          details: plan.details as string,
          source_pdf_url: plan.source_pdf_url as string,
          setback_meters: (plan.setback_meters as number | null) ?? null,
          gazette_ref: (plan.gazette_ref as string | null) ?? null,
          geom_geojson: planGeom,
          intersects,
          distance_km: Number(distanceKm.toFixed(2)),
        };
      })
      .filter((p) => p.intersects || p.distance_km <= 2.0)
      .sort((a, b) => {
        if (a.intersects !== b.intersects) return a.intersects ? -1 : 1;
        return a.distance_km - b.distance_km;
      });

    return NextResponse.json({
      parcel_id: parcelId,
      master_plan_zoning: {
        master_plan_zone: parcel.master_plan_zone,
        permissible_far: parcel.permissible_far,
        max_ground_coverage_pct: parcel.max_ground_coverage_pct,
      },
      diversion_clu: {
        diversion_status: parcel.diversion_status || 'Agricultural',
        diversion_order_no: parcel.diversion_order_no,
        diversion_date: parcel.diversion_date,
        diversion_authority: parcel.diversion_authority,
      },
      intersecting_plans: matched.filter((p) => p.intersects),
      nearby_plans: matched.filter((p) => !p.intersects),
      plans: matched,
    });
  } catch (error) {
    console.error('GET /api/parcel/[id]/future-plans error:', error);
    return NextResponse.json(
      { error: 'Failed to compute future plans' },
      { status: 500 }
    );
  }
}
