import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export interface JurisdictionRow {
  id: number;
  state: 'MP' | 'UP';
  district: string;
  tehsil: string;
  area_type: 'RURAL_VILLAGE' | 'URBAN_WARD' | 'NAZUL_SECTOR';
  area_name: string;
  lgd_code: string;
  halka_or_zone_no: string;
}

export interface ParcelRow {
  id: number;
  jurisdiction_id: number;
  parcel_regime: 'RURAL_KHASRA' | 'URBAN_KHASRA' | 'NAZUL_PLOT';
  khasra_or_plot_no: string;
  ulpin: string;
  area_sqm: number;
  land_use: string;
  center_lat: number;
  center_lng: number;
  geom_geojson: string;
  is_deep_indexed: number;
}

export interface OwnershipHistoryRow {
  id: number;
  parcel_id: number;
  owner_name: string;
  seller_name: string | null;
  event_type: 'Sale' | 'Inheritance' | 'Partition' | 'Diversion' | 'Bank Lien';
  event_date: string;
  source_doc_ref: string;
  remarks: string;
  is_current: number;
  last_verified_at: string;
}

export interface LegalMatterRow {
  id: number;
  parcel_id: number;
  forum:
    | 'RCMS Revenue Court'
    | 'RCCMS Revenue Court'
    | 'Civil Court'
    | 'RERA'
    | 'Bank Encumbrance';
  case_no: string;
  section_label: string;
  status: 'Pending' | 'Disposed' | 'Stay Order' | 'Clear';
  summary: string;
  source_ref: string;
  last_verified_at: string;
}

export interface LocalOfficialRow {
  id: number;
  jurisdiction_id: number;
  role:
    | 'Patwari'
    | 'Lekhpal'
    | 'Panchayat Sachiv'
    | 'Sarpanch'
    | 'Gram Pradhan'
    | 'Tehsildar Office'
    | 'Nazul Officer'
    | 'Ward Officer'
    | 'Ward Corporator';
  name: string;
  official_phone: string;
  office_address: string;
  last_verified_at: string;
}

export interface GovtPlanRow {
  id: number;
  state: 'MP' | 'UP';
  district: string;
  project_name: string;
  category:
    | 'Active Zoning'
    | 'Draft Master Plan'
    | 'Proposed Road'
    | 'Land Acquisition'
    | 'Eco Buffer';
  authority: string;
  status: string;
  details: string;
  source_pdf_url: string;
  geom_geojson: string;
}

export interface FacilityRow {
  id: number;
  state: 'MP' | 'UP';
  name: string;
  category: 'Highway' | 'School' | 'Hospital' | 'Market' | 'Utility' | 'Transit';
  lat: number;
  lng: number;
}

const isVercel = process.env.VERCEL === '1';
const DB_PATH = isVercel
  ? '/tmp/land_intel.db'
  : path.join(process.cwd(), 'data', 'land_intel.db');

let dbInstance: Database.Database | null = null;

function initSchema(db: Database.Database) {
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS jurisdictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      state TEXT NOT NULL DEFAULT 'MP' CHECK(state IN ('MP', 'UP')),
      district TEXT NOT NULL,
      tehsil TEXT NOT NULL,
      area_type TEXT NOT NULL CHECK(area_type IN ('RURAL_VILLAGE', 'URBAN_WARD', 'NAZUL_SECTOR')),
      area_name TEXT NOT NULL,
      lgd_code TEXT NOT NULL,
      halka_or_zone_no TEXT NOT NULL,
      UNIQUE(state, district, tehsil, area_name)
    );

    CREATE TABLE IF NOT EXISTS parcels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jurisdiction_id INTEGER NOT NULL,
      parcel_regime TEXT NOT NULL CHECK(parcel_regime IN ('RURAL_KHASRA', 'URBAN_KHASRA', 'NAZUL_PLOT')),
      khasra_or_plot_no TEXT NOT NULL,
      ulpin TEXT NOT NULL UNIQUE,
      area_sqm REAL NOT NULL,
      land_use TEXT NOT NULL,
      center_lat REAL NOT NULL,
      center_lng REAL NOT NULL,
      geom_geojson TEXT NOT NULL,
      is_deep_indexed INTEGER NOT NULL DEFAULT 0 CHECK(is_deep_indexed IN (0, 1)),
      FOREIGN KEY (jurisdiction_id) REFERENCES jurisdictions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_parcels_jurisdiction_khasra
      ON parcels(jurisdiction_id, khasra_or_plot_no);
    CREATE INDEX IF NOT EXISTS idx_parcels_ulpin
      ON parcels(ulpin);

    CREATE TABLE IF NOT EXISTS ownership_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parcel_id INTEGER NOT NULL,
      owner_name TEXT NOT NULL,
      seller_name TEXT,
      event_type TEXT NOT NULL CHECK(event_type IN ('Sale', 'Inheritance', 'Partition', 'Diversion', 'Bank Lien')),
      event_date TEXT NOT NULL,
      source_doc_ref TEXT NOT NULL,
      remarks TEXT NOT NULL,
      is_current INTEGER NOT NULL DEFAULT 0 CHECK(is_current IN (0, 1)),
      last_verified_at TEXT NOT NULL,
      FOREIGN KEY (parcel_id) REFERENCES parcels(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS legal_matters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parcel_id INTEGER NOT NULL,
      forum TEXT NOT NULL CHECK(forum IN ('RCMS Revenue Court', 'RCCMS Revenue Court', 'Civil Court', 'RERA', 'Bank Encumbrance')),
      case_no TEXT NOT NULL,
      section_label TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Pending', 'Disposed', 'Stay Order', 'Clear')),
      summary TEXT NOT NULL,
      source_ref TEXT NOT NULL,
      last_verified_at TEXT NOT NULL,
      FOREIGN KEY (parcel_id) REFERENCES parcels(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS local_officials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jurisdiction_id INTEGER NOT NULL,
      role TEXT NOT NULL CHECK(role IN (
        'Patwari',
        'Lekhpal',
        'Panchayat Sachiv',
        'Sarpanch',
        'Gram Pradhan',
        'Tehsildar Office',
        'Nazul Officer',
        'Ward Officer',
        'Ward Corporator'
      )),
      name TEXT NOT NULL,
      official_phone TEXT NOT NULL,
      office_address TEXT NOT NULL,
      last_verified_at TEXT NOT NULL,
      FOREIGN KEY (jurisdiction_id) REFERENCES jurisdictions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS govt_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      state TEXT NOT NULL DEFAULT 'MP' CHECK(state IN ('MP', 'UP')),
      district TEXT NOT NULL,
      project_name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL CHECK(category IN (
        'Active Zoning',
        'Draft Master Plan',
        'Proposed Road',
        'Land Acquisition',
        'Eco Buffer'
      )),
      authority TEXT NOT NULL,
      status TEXT NOT NULL,
      details TEXT NOT NULL,
      source_pdf_url TEXT NOT NULL,
      geom_geojson TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS facilities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      state TEXT NOT NULL DEFAULT 'MP' CHECK(state IN ('MP', 'UP')),
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL CHECK(category IN ('Highway', 'School', 'Hospital', 'Market', 'Utility', 'Transit')),
      lat REAL NOT NULL,
      lng REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS report_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parcel_id INTEGER NOT NULL,
      requester_name TEXT NOT NULL,
      requester_phone TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (parcel_id) REFERENCES parcels(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS official_update_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      official_id INTEGER NOT NULL,
      suggested_name TEXT NOT NULL,
      suggested_phone TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (official_id) REFERENCES local_officials(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email_or_phone TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe auto-migration helper
  const ensureColumn = (table: string, colName: string, colDef: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === colName)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${colName} ${colDef}`);
    }
  };

  for (const table of ['jurisdictions', 'govt_plans', 'facilities']) {
    ensureColumn(table, 'state', "TEXT NOT NULL DEFAULT 'MP'");
  }

  ensureColumn('parcels', 'live_revenue_owner', 'TEXT');
  ensureColumn('parcels', 'mutation_status', "TEXT DEFAULT 'Matched'");
  ensureColumn('parcels', 'revenue_record_ref', 'TEXT');
  ensureColumn('parcels', 'revenue_last_checked', 'TEXT');
  ensureColumn('parcels', 'master_plan_zone', 'TEXT');
  ensureColumn('parcels', 'permissible_far', 'TEXT');
  ensureColumn('parcels', 'max_ground_coverage_pct', 'INTEGER');
  ensureColumn('parcels', 'diversion_status', "TEXT DEFAULT 'Agricultural'");
  ensureColumn('parcels', 'diversion_order_no', 'TEXT');
  ensureColumn('parcels', 'diversion_date', 'TEXT');
  ensureColumn('parcels', 'diversion_authority', 'TEXT');
  ensureColumn('parcels', 'circle_rate_per_sqm', 'REAL DEFAULT 0');
  ensureColumn('parcels', 'pending_tax_dues_inr', 'REAL DEFAULT 0');
  ensureColumn('parcels', 'sro_office_name', 'TEXT');

  ensureColumn('ownership_history', 'deed_type', "TEXT DEFAULT 'Sale Deed'");
  ensureColumn('ownership_history', 'deed_registration_no', 'TEXT');
  ensureColumn('ownership_history', 'sro_name', 'TEXT');
  ensureColumn('ownership_history', 'consideration_amount_inr', 'REAL DEFAULT 0');
  ensureColumn('ownership_history', 'is_gap_flagged', 'INTEGER DEFAULT 0');

  ensureColumn('govt_plans', 'setback_meters', 'REAL');
  ensureColumn('govt_plans', 'gazette_ref', 'TEXT');

  // IPR & cadastral metadata columns on parcels
  ensureColumn('parcels', 'pincode', 'TEXT');
  ensureColumn('parcels', 'register_id', 'TEXT');
  ensureColumn('parcels', 'land_use_code', 'TEXT');
  ensureColumn('parcels', 'land_type_code', 'TEXT');
  ensureColumn('parcels', 'plot_type', 'TEXT');
  ensureColumn('parcels', 'source_name', 'TEXT');
  ensureColumn('parcels', 'registered_since', 'TEXT');
  ensureColumn('parcels', 'last_read_at', 'TEXT');
  ensureColumn('parcels', 'neighbouring_plots_json', 'TEXT');
  ensureColumn('parcels', 'restricted_land_status', "TEXT DEFAULT 'No overlap found'");

  db.exec(`
    CREATE TABLE IF NOT EXISTS user_wallets (
      user_id TEXT PRIMARY KEY,
      balance_inr REAL NOT NULL DEFAULT 60,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS parcel_unlocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      parcel_key TEXT NOT NULL,
      amount_paid_inr REAL NOT NULL DEFAULT 15,
      unlocked_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, parcel_key)
    );

    CREATE TABLE IF NOT EXISTS nearby_auctions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      state TEXT NOT NULL DEFAULT 'MP',
      district TEXT NOT NULL,
      locality TEXT NOT NULL,
      lender_name TEXT NOT NULL,
      property_type TEXT NOT NULL,
      reserve_price_inr REAL NOT NULL,
      auction_date TEXT NOT NULL,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS nearby_rera_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      state TEXT NOT NULL DEFAULT 'MP',
      district TEXT NOT NULL,
      project_name TEXT NOT NULL,
      rera_reg_no TEXT NOT NULL,
      promoter_name TEXT NOT NULL,
      completion_date TEXT NOT NULL,
      project_type TEXT NOT NULL
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS gpa_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parcel_id INTEGER NOT NULL,
      has_gpa INTEGER NOT NULL DEFAULT 0 CHECK(has_gpa IN (0, 1)),
      gpa_holder_name TEXT,
      principal_name TEXT,
      is_registered INTEGER NOT NULL DEFAULT 0 CHECK(is_registered IN (0, 1)),
      registration_no TEXT,
      principal_alive_verified INTEGER NOT NULL DEFAULT 0 CHECK(principal_alive_verified IN (0, 1)),
      risk_note TEXT,
      last_verified_at TEXT NOT NULL,
      FOREIGN KEY (parcel_id) REFERENCES parcels(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transfer_restrictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parcel_id INTEGER NOT NULL,
      restriction_type TEXT NOT NULL DEFAULT 'None' CHECK(restriction_type IN (
        'None',
        'SC/ST Land Bar',
        'Govt Patta',
        'Ceiling Surplus',
        'Wakf/Trust',
        'Leasehold Bar'
      )),
      statute_ref TEXT,
      permission_authority TEXT,
      severity TEXT NOT NULL DEFAULT 'Clear' CHECK(severity IN ('Clear', 'Attention', 'Blocked')),
      notes TEXT,
      last_verified_at TEXT NOT NULL,
      FOREIGN KEY (parcel_id) REFERENCES parcels(id) ON DELETE CASCADE
    );
  `);
}

export function getDb(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  dbInstance = new Database(DB_PATH);
  initSchema(dbInstance);

  if (isVercel) {
    const count = (dbInstance.prepare('SELECT COUNT(*) as c FROM parcels').get() as { c: number }).c;
    if (count === 0) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { seedDatabase } = require('./seed') as { seedDatabase: (force?: boolean) => unknown };
      seedDatabase();
    }
  }

  return dbInstance;
}
