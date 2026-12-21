# District Land Intelligence & Verification Portal (Bhopal)

A production-ready Next.js (App Router, TypeScript, Tailwind CSS) civic-tech portal for ULPIN / Khasra / Nazul lookup, lazy-loaded ownership & legal risk verification, T&CP Master Plan spatial intersection, and local official directories.

## Local Setup

```bash
npm install
npx tsx src/lib/seed.ts   # Optional: auto-seeds on first API call
npm run dev
```

Open `http://localhost:3000`.

## Admin Dashboard (`/admin`)

- **URL:** `http://localhost:3000/admin`
- **Password:** `ADMIN_PASSWORD` env var (defaults to `admin123` for local dev).

### CSV & GeoJSON Import Templates

**1. CSV: Jurisdictions**
```csv
district,tehsil,area_type,area_name,lgd_code,halka_or_zone_no
Bhopal,Huzur,RURAL_VILLAGE,Kajlikheda,482120,Halka 19
```

**2. CSV: Parcels**
```csv
jurisdiction_id,parcel_regime,khasra_or_plot_no,ulpin,area_sqm,land_use,center_lat,center_lng,is_deep_indexed
1,RURAL_KHASRA,150/1,23440100150001,3100,Agricultural,23.199,77.335,0
```

**3. CSV: Officials**
```csv
jurisdiction_id,role,name,official_phone,office_address
1,Patwari,Suresh Verma,+91-94250-00001,Halka 14 Kendra Ratibad
```

**4. GeoJSON: T&CP Master Plan / Proposed Road**
Paste any GeoJSON `Feature` or `FeatureCollection` with `properties`: `district`, `project_name`, `category`, `authority`, `status`, `details`, `source_pdf_url`.

## Migrating SQLite + Turf.js to PostgreSQL + PostGIS

| SQLite (`./data/land_intel.db`) | PostgreSQL + PostGIS |
|---|---|
| `parcels.geom_geojson TEXT` | `parcels.geom geometry(Polygon, 4326)` with GIST index |
| `govt_plans.geom_geojson TEXT` | `govt_plans.geom geometry(Geometry, 4326)` with GIST index |
| `turf.booleanIntersects(...)` | `ST_Intersects(p.geom, gp.geom)` |
| `turf.distance(...)` / `pointToLineDistance` | `ST_Distance(p.geom::geography, gp.geom::geography) / 1000.0` |
| `facilities` lat/lng | `facilities.geog geography(Point, 4326)` with `ST_DWithin` |
