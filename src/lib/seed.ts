import { getDb } from './db';
import { hashPassword } from './auth';

function makeRectPolygon(centerLat: number, centerLng: number, dLat = 0.0008, dLng = 0.001): string {
  const coords = [
    [
      [Number((centerLng - dLng).toFixed(6)), Number((centerLat - dLat).toFixed(6))],
      [Number((centerLng + dLng).toFixed(6)), Number((centerLat - dLat).toFixed(6))],
      [Number((centerLng + dLng).toFixed(6)), Number((centerLat + dLat).toFixed(6))],
      [Number((centerLng - dLng).toFixed(6)), Number((centerLat + dLat).toFixed(6))],
      [Number((centerLng - dLng).toFixed(6)), Number((centerLat - dLat).toFixed(6))],
    ],
  ];
  return JSON.stringify({ type: 'Polygon', coordinates: coords });
}

export function seedDatabase(force = false): { seeded: boolean; counts: Record<string, number> } {
  const db = getDb();

  // Always ensure default demo user exists
  const demoExists = db
    .prepare('SELECT id FROM users WHERE email_or_phone = ?')
    .get('demo@bhucheck.in');
  if (!demoExists) {
    db.prepare(
      'INSERT INTO users (full_name, email_or_phone, password_hash) VALUES (?, ?, ?)'
    ).run('Demo Buyer', 'demo@bhucheck.in', hashPassword('demo1234'));
  }

  const existingCount = (db.prepare('SELECT COUNT(*) as c FROM jurisdictions').get() as { c: number }).c;
  if (existingCount > 0 && !force) {
    seedShowcasePlot(db);
    seedIprShowcaseAndMarket(db);
    return {
      seeded: false,
      counts: {
        jurisdictions: existingCount,
        parcels: (db.prepare('SELECT COUNT(*) as c FROM parcels').get() as { c: number }).c,
      },
    };
  }

  const runSeed = db.transaction(() => {
    if (force) {
      db.exec(`
        DELETE FROM transfer_restrictions;
        DELETE FROM gpa_records;
        DELETE FROM official_update_reports;
        DELETE FROM report_requests;
        DELETE FROM facilities;
        DELETE FROM govt_plans;
        DELETE FROM local_officials;
        DELETE FROM legal_matters;
        DELETE FROM ownership_history;
        DELETE FROM parcels;
        DELETE FROM jurisdictions;
      `);
    }

    const insertJurisdiction = db.prepare(`
      INSERT INTO jurisdictions (state, district, tehsil, area_type, area_name, lgd_code, halka_or_zone_no)
      VALUES (@state, @district, @tehsil, @area_type, @area_name, @lgd_code, @halka_or_zone_no)
    `);

    const jurisdictionsData = [
      // ── MADHYA PRADESH (MP) ─────────────────────────────────────────────────
      { state: 'MP', district: 'Bhopal', tehsil: 'Huzur', area_type: 'RURAL_VILLAGE', area_name: 'Ratibad', lgd_code: '482104', halka_or_zone_no: 'Halka 14' },
      { state: 'MP', district: 'Bhopal', tehsil: 'Huzur', area_type: 'RURAL_VILLAGE', area_name: 'Neelbad', lgd_code: '482109', halka_or_zone_no: 'Halka 15' },
      { state: 'MP', district: 'Bhopal', tehsil: 'Huzur', area_type: 'RURAL_VILLAGE', area_name: 'Mendora', lgd_code: '482112', halka_or_zone_no: 'Halka 18' },
      { state: 'MP', district: 'Bhopal', tehsil: 'Berasia', area_type: 'RURAL_VILLAGE', area_name: 'Berasia Kasba', lgd_code: '481901', halka_or_zone_no: 'Halka 03' },
      { state: 'MP', district: 'Bhopal', tehsil: 'Kolar Zone 18', area_type: 'URBAN_WARD', area_name: 'Kolar Ward 81', lgd_code: '802318', halka_or_zone_no: 'Ward 81' },
      { state: 'MP', district: 'Bhopal', tehsil: 'Nazul Circle MP Nagar', area_type: 'NAZUL_SECTOR', area_name: 'Arera Colony Nazul Sector E-4', lgd_code: '802309', halka_or_zone_no: 'Sector E-4' },
      // Indore (MP)
      { state: 'MP', district: 'Indore', tehsil: 'Rau', area_type: 'RURAL_VILLAGE', area_name: 'Bijalpur', lgd_code: '475210', halka_or_zone_no: 'Halka 08' },
      { state: 'MP', district: 'Indore', tehsil: 'Indore Zone 07', area_type: 'URBAN_WARD', area_name: 'Vijay Nagar Ward 34', lgd_code: '802407', halka_or_zone_no: 'Ward 34' },
      // Gwalior (MP)
      { state: 'MP', district: 'Gwalior', tehsil: 'Gwalior', area_type: 'RURAL_VILLAGE', area_name: 'Sirol', lgd_code: '474011', halka_or_zone_no: 'Halka 11' },

      // ── UTTAR PRADESH (UP) ──────────────────────────────────────────────────
      // Lucknow (UP)
      { state: 'UP', district: 'Lucknow', tehsil: 'Mohanlalganj', area_type: 'RURAL_VILLAGE', area_name: 'Gosainganj', lgd_code: '144210', halka_or_zone_no: 'Lekhpal Kshetra 12' },
      { state: 'UP', district: 'Lucknow', tehsil: 'Lucknow Sadar', area_type: 'URBAN_WARD', area_name: 'Gomti Nagar Ward 42', lgd_code: '801142', halka_or_zone_no: 'Ward 42' },
      // Gautam Buddha Nagar (UP)
      { state: 'UP', district: 'Gautam Buddha Nagar', tehsil: 'Dadri', area_type: 'RURAL_VILLAGE', area_name: 'Bisrakh Jalalpur', lgd_code: '119804', halka_or_zone_no: 'Lekhpal Kshetra 05' },
      { state: 'UP', district: 'Gautam Buddha Nagar', tehsil: 'Noida Authority', area_type: 'NAZUL_SECTOR', area_name: 'Noida Sector 62', lgd_code: '801262', halka_or_zone_no: 'Sector 62' },
      // Prayagraj (UP)
      { state: 'UP', district: 'Prayagraj', tehsil: 'Phulpur', area_type: 'RURAL_VILLAGE', area_name: 'Jhunsi', lgd_code: '162308', halka_or_zone_no: 'Lekhpal Kshetra 09' },
    ];

    const jIds: Record<string, number> = {};
    for (const j of jurisdictionsData) {
      const info = insertJurisdiction.run(j);
      jIds[j.area_name] = Number(info.lastInsertRowid);
    }

    const insertParcel = db.prepare(`
      INSERT INTO parcels (
        jurisdiction_id, parcel_regime, khasra_or_plot_no, ulpin,
        area_sqm, land_use, center_lat, center_lng, geom_geojson, is_deep_indexed
      ) VALUES (
        @jurisdiction_id, @parcel_regime, @khasra_or_plot_no, @ulpin,
        @area_sqm, @land_use, @center_lat, @center_lng, @geom_geojson, @is_deep_indexed
      )
    `);

    const parcelsData = [
      // MP — Bhopal
      { key: 'ratibad_142_1', jurisdiction_id: jIds['Ratibad'], parcel_regime: 'RURAL_KHASRA', khasra_or_plot_no: '142/1', ulpin: '23440100142001', area_sqm: 4850, land_use: 'Agricultural (Irrigated)', center_lat: 23.198, center_lng: 77.332, geom_geojson: makeRectPolygon(23.198, 77.332, 0.0009, 0.0011), is_deep_indexed: 1 },
      { key: 'ratibad_143_2', jurisdiction_id: jIds['Ratibad'], parcel_regime: 'RURAL_KHASRA', khasra_or_plot_no: '143/2', ulpin: '23440100143002', area_sqm: 3200, land_use: 'Diverted Residential', center_lat: 23.1955, center_lng: 77.336, geom_geojson: makeRectPolygon(23.1955, 77.336, 0.0007, 0.0009), is_deep_indexed: 1 },
      { key: 'neelbad_88_2', jurisdiction_id: jIds['Neelbad'], parcel_regime: 'RURAL_KHASRA', khasra_or_plot_no: '88/2', ulpin: '23440200088002', area_sqm: 6100, land_use: 'Agricultural', center_lat: 23.204, center_lng: 77.345, geom_geojson: makeRectPolygon(23.204, 77.345, 0.0009, 0.0012), is_deep_indexed: 1 },
      { key: 'neelbad_91_1', jurisdiction_id: jIds['Neelbad'], parcel_regime: 'RURAL_KHASRA', khasra_or_plot_no: '91/1', ulpin: '23440200091001', area_sqm: 2750, land_use: 'Agricultural', center_lat: 23.2075, center_lng: 77.349, geom_geojson: makeRectPolygon(23.2075, 77.349, 0.0007, 0.0009), is_deep_indexed: 0 },
      { key: 'mendora_54_1', jurisdiction_id: jIds['Mendora'], parcel_regime: 'RURAL_KHASRA', khasra_or_plot_no: '54/1', ulpin: '23440300054001', area_sqm: 7400, land_use: 'Farmhouse / Eco-Zone', center_lat: 23.189, center_lng: 77.362, geom_geojson: makeRectPolygon(23.189, 77.362, 0.001, 0.0011), is_deep_indexed: 1 },
      { key: 'berasia_210_4', jurisdiction_id: jIds['Berasia Kasba'], parcel_regime: 'RURAL_KHASRA', khasra_or_plot_no: '210/4', ulpin: '23440400210004', area_sqm: 5200, land_use: 'Commercial / Mandi Road', center_lat: 23.274, center_lng: 77.392, geom_geojson: makeRectPolygon(23.274, 77.392, 0.0008, 0.001), is_deep_indexed: 1 },
      { key: 'kolar_142_1', jurisdiction_id: jIds['Kolar Ward 81'], parcel_regime: 'URBAN_KHASRA', khasra_or_plot_no: '142/1', ulpin: '23440500142001', area_sqm: 2150, land_use: 'Urban Residential (Diverted)', center_lat: 23.184, center_lng: 77.416, geom_geojson: makeRectPolygon(23.184, 77.416, 0.0007, 0.0008), is_deep_indexed: 1 },
      { key: 'kolar_148_2', jurisdiction_id: jIds['Kolar Ward 81'], parcel_regime: 'URBAN_KHASRA', khasra_or_plot_no: '148/2', ulpin: '23440500148002', area_sqm: 1800, land_use: 'Mixed Commercial-Residential', center_lat: 23.188, center_lng: 77.421, geom_geojson: makeRectPolygon(23.188, 77.421, 0.0006, 0.0008), is_deep_indexed: 1 },
      { key: 'arera_e4_42', jurisdiction_id: jIds['Arera Colony Nazul Sector E-4'], parcel_regime: 'NAZUL_PLOT', khasra_or_plot_no: 'E-4/42', ulpin: '23440600042001', area_sqm: 450, land_use: 'Nazul Leasehold Residential', center_lat: 23.216, center_lng: 77.432, geom_geojson: makeRectPolygon(23.216, 77.432, 0.0004, 0.0005), is_deep_indexed: 1 },
      // MP — Indore & Gwalior
      { key: 'bijalpur_76_1', jurisdiction_id: jIds['Bijalpur'], parcel_regime: 'RURAL_KHASRA', khasra_or_plot_no: '76/1', ulpin: '23450100076001', area_sqm: 5400, land_use: 'Agricultural / Semi-Urban', center_lat: 22.671, center_lng: 75.818, geom_geojson: makeRectPolygon(22.671, 75.818, 0.0008, 0.001), is_deep_indexed: 1 },
      { key: 'vijaynagar_12_a', jurisdiction_id: jIds['Vijay Nagar Ward 34'], parcel_regime: 'URBAN_KHASRA', khasra_or_plot_no: 'VN-12/A', ulpin: '23450200012001', area_sqm: 620, land_use: 'Urban Commercial', center_lat: 22.753, center_lng: 75.893, geom_geojson: makeRectPolygon(22.753, 75.893, 0.0005, 0.0006), is_deep_indexed: 1 },
      { key: 'sirol_104_2', jurisdiction_id: jIds['Sirol'], parcel_regime: 'RURAL_KHASRA', khasra_or_plot_no: '104/2', ulpin: '23470100104002', area_sqm: 4100, land_use: 'Diverted Residential', center_lat: 26.208, center_lng: 78.215, geom_geojson: makeRectPolygon(26.208, 78.215, 0.0008, 0.001), is_deep_indexed: 1 },

      // UP — Lucknow, Gautam Buddha Nagar, Prayagraj
      { key: 'gosainganj_214', jurisdiction_id: jIds['Gosainganj'], parcel_regime: 'RURAL_KHASRA', khasra_or_plot_no: '214', ulpin: '09157002140001', area_sqm: 6200, land_use: 'Agricultural (Abadi Adjacent)', center_lat: 26.768, center_lng: 81.072, geom_geojson: makeRectPolygon(26.768, 81.072, 0.0009, 0.0011), is_deep_indexed: 1 },
      { key: 'gomtinagar_3_45', jurisdiction_id: jIds['Gomti Nagar Ward 42'], parcel_regime: 'URBAN_KHASRA', khasra_or_plot_no: '3/45', ulpin: '09157003450002', area_sqm: 350, land_use: 'Urban Residential (LDA)', center_lat: 26.851, center_lng: 81.005, geom_geojson: makeRectPolygon(26.851, 81.005, 0.0004, 0.0005), is_deep_indexed: 1 },
      { key: 'bisrakh_118', jurisdiction_id: jIds['Bisrakh Jalalpur'], parcel_regime: 'RURAL_KHASRA', khasra_or_plot_no: '118', ulpin: '09141001180001', area_sqm: 4900, land_use: 'Agricultural / Greater Noida West', center_lat: 28.584, center_lng: 77.436, geom_geojson: makeRectPolygon(28.584, 77.436, 0.0008, 0.001), is_deep_indexed: 1 },
      { key: 'noida62_b24', jurisdiction_id: jIds['Noida Sector 62'], parcel_regime: 'NAZUL_PLOT', khasra_or_plot_no: 'B-24', ulpin: '09141006240001', area_sqm: 1200, land_use: 'Institutional / IT Plot', center_lat: 28.627, center_lng: 77.365, geom_geojson: makeRectPolygon(28.627, 77.365, 0.0005, 0.0006), is_deep_indexed: 1 },
      { key: 'jhunsi_89', jurisdiction_id: jIds['Jhunsi'], parcel_regime: 'RURAL_KHASRA', khasra_or_plot_no: '89', ulpin: '09175000890001', area_sqm: 3400, land_use: 'Agricultural (Ganga Basin)', center_lat: 25.432, center_lng: 81.908, geom_geojson: makeRectPolygon(25.432, 81.908, 0.0007, 0.0009), is_deep_indexed: 0 },
    ];

    const pIds: Record<string, number> = {};
    for (const p of parcelsData) {
      const { key: _key, ...row } = p;
      const info = insertParcel.run(row);
      pIds[p.key] = Number(info.lastInsertRowid);
    }

    const insertOwnership = db.prepare(`
      INSERT INTO ownership_history (
        parcel_id, owner_name, seller_name, event_type, event_date,
        source_doc_ref, remarks, is_current, last_verified_at
      ) VALUES (
        @parcel_id, @owner_name, @seller_name, @event_type, @event_date,
        @source_doc_ref, @remarks, @is_current, @last_verified_at
      )
    `);

    const ownershipRecords = [
      { parcel_id: pIds['ratibad_142_1'], owner_name: 'Ramcharan Patidar', seller_name: null, event_type: 'Inheritance', event_date: '2004-06-15', source_doc_ref: 'B-1/2004-05/Halka14', remarks: 'Ancestral agricultural holding recorded in Khatauni', is_current: 0, last_verified_at: '2026-11-18' },
      { parcel_id: pIds['ratibad_142_1'], owner_name: 'Mahesh Kumar Patidar', seller_name: 'Ramcharan Patidar', event_type: 'Partition', event_date: '2016-03-22', source_doc_ref: 'RCMS/2016/142-A', remarks: 'Family partition (Batwara) mutated by Tehsildar Huzur', is_current: 0, last_verified_at: '2026-11-18' },
      { parcel_id: pIds['ratibad_142_1'], owner_name: 'Smt. Kavita Deshmukh', seller_name: 'Mahesh Kumar Patidar', event_type: 'Sale', event_date: '2023-09-11', source_doc_ref: 'MP04-2023-091842', remarks: 'Registered sale deed; mutation completed in Bhulekh', is_current: 1, last_verified_at: '2026-12-01' },
      { parcel_id: pIds['neelbad_88_2'], owner_name: 'Babulal Meena', seller_name: null, event_type: 'Inheritance', event_date: '2011-08-05', source_doc_ref: 'B-1/2011-12/Halka15', remarks: 'Inherited agricultural land', is_current: 1, last_verified_at: '2026-10-29' },
      { parcel_id: pIds['neelbad_88_2'], owner_name: 'State Bank of India (KCC Charge)', seller_name: 'Babulal Meena', event_type: 'Bank Lien', event_date: '2024-02-14', source_doc_ref: 'CERSAI-2024-88120', remarks: 'Active Kisan Credit Card charge of INR 4.50 Lakhs', is_current: 1, last_verified_at: '2026-11-30' },
      { parcel_id: pIds['kolar_142_1'], owner_name: 'Anurag & Priya Saxena', seller_name: 'Gopal Prasad Sharma', event_type: 'Sale', event_date: '2022-07-28', source_doc_ref: 'MP04-2022-774910', remarks: 'Joint registered sale deed; BMC property tax assessed', is_current: 1, last_verified_at: '2026-12-03' },
      { parcel_id: pIds['arera_e4_42'], owner_name: 'Rohan Malhotra', seller_name: 'Dr. Arvind Malhotra', event_type: 'Inheritance', event_date: '2020-09-25', source_doc_ref: 'NAZUL-MUT-2020-814', remarks: 'Leasehold transfer by succession', is_current: 1, last_verified_at: '2026-11-28' },
      { parcel_id: pIds['bijalpur_76_1'], owner_name: 'Kamal Kishore Patidar', seller_name: 'Ramesh Patidar', event_type: 'Sale', event_date: '2021-05-19', source_doc_ref: 'MP09-2021-334120', remarks: 'Registered sale deed near Rau-Indore bypass', is_current: 1, last_verified_at: '2026-12-04' },
      { parcel_id: pIds['vijaynagar_12_a'], owner_name: 'Malwa Techpark LLP', seller_name: 'IDA Indore', event_type: 'Sale', event_date: '2018-08-12', source_doc_ref: 'IDA-2018-12A', remarks: 'Commercial plot allotment & registry', is_current: 1, last_verified_at: '2026-12-01' },
      { parcel_id: pIds['sirol_104_2'], owner_name: 'Smt. Meera Tomar', seller_name: 'Harisingh Tomar', event_type: 'Partition', event_date: '2020-02-10', source_doc_ref: 'RCMS-GWL-2020-104', remarks: 'Diverted residential plot in Sirol', is_current: 1, last_verified_at: '2026-11-25' },
      // UP Ownership
      { parcel_id: pIds['gosainganj_214'], owner_name: 'Ram Prasad Yadav', seller_name: null, event_type: 'Inheritance', event_date: '2009-07-14', source_doc_ref: 'KHATAUNI-1428F-214', remarks: 'Recorded Bhumidhar with transferable rights', is_current: 0, last_verified_at: '2026-11-22' },
      { parcel_id: pIds['gosainganj_214'], owner_name: 'Smt. Sunita Verma', seller_name: 'Ram Prasad Yadav', event_type: 'Sale', event_date: '2023-11-08', source_doc_ref: 'UP-LKO-2023-88412', remarks: 'Registered sale deed; Dakhil-Kharij completed via RCCMS', is_current: 1, last_verified_at: '2026-12-05' },
      { parcel_id: pIds['gomtinagar_3_45'], owner_name: 'Alok Kumar Srivastava', seller_name: 'Lucknow Development Authority', event_type: 'Sale', event_date: '2017-04-21', source_doc_ref: 'LDA-GN-2017-345', remarks: 'Freehold residential plot', is_current: 1, last_verified_at: '2026-12-02' },
      { parcel_id: pIds['bisrakh_118'], owner_name: 'Jitendra Bhati', seller_name: 'Mahavir Bhati', event_type: 'Inheritance', event_date: '2015-09-30', source_doc_ref: 'KHATAUNI-GBN-118', remarks: 'Gata 118 recorded in Bisrakh Jalalpur', is_current: 1, last_verified_at: '2026-12-01' },
      { parcel_id: pIds['noida62_b24'], owner_name: 'Noida Infotech Solutions Pvt Ltd', seller_name: 'NOIDA Authority', event_type: 'Sale', event_date: '2019-01-16', source_doc_ref: 'NOIDA-INST-2019-B24', remarks: 'Institutional / IT lease deed', is_current: 1, last_verified_at: '2026-12-04' },
    ];
    for (const o of ownershipRecords) insertOwnership.run(o);

    const insertLegal = db.prepare(`
      INSERT INTO legal_matters (
        parcel_id, forum, case_no, section_label, status, summary, source_ref, last_verified_at
      ) VALUES (
        @parcel_id, @forum, @case_no, @section_label, @status, @summary, @source_ref, @last_verified_at
      )
    `);

    const legalRecords = [
      { parcel_id: pIds['ratibad_142_1'], forum: 'RCMS Revenue Court', case_no: 'RCMS/HUZ/2023/0841', section_label: 'MPLRC Sec 109-110 (Mutation)', status: 'Disposed', summary: 'Mutation in favour of Smt. Kavita Deshmukh approved without objection.', source_ref: 'RCMS Portal Order #841', last_verified_at: '2026-12-01' },
      { parcel_id: pIds['neelbad_88_2'], forum: 'Bank Encumbrance', case_no: 'CERSAI-2024-88120', section_label: 'KCC Hypothecation Charge', status: 'Pending', summary: 'Active SBI Kisan Credit Card lien of INR 4.50 Lakhs; NOC required before sale.', source_ref: 'CERSAI / Bhulekh Remark', last_verified_at: '2026-11-30' },
      { parcel_id: pIds['kolar_148_2'], forum: 'Civil Court', case_no: 'RCS-A/412/2024', section_label: 'Specific Performance & Injunction', status: 'Stay Order', summary: 'Temporary injunction granted by 4th Civil Judge Class-I, Bhopal restraining third-party alienation.', source_ref: 'e-Courts Bhopal CNR MP0401-00412-2024', last_verified_at: '2026-12-02' },
      { parcel_id: pIds['gosainganj_214'], forum: 'RCCMS Revenue Court', case_no: 'RCCMS/LKO/2023/4419', section_label: 'UP Revenue Code Sec 34 (Dakhil-Kharij)', status: 'Disposed', summary: 'Mutation order passed by Tehsildar Mohanlalganj in favour of Smt. Sunita Verma.', source_ref: 'vaad.up.nic.in Order #4419', last_verified_at: '2026-12-05' },
      { parcel_id: pIds['bisrakh_118'], forum: 'RCCMS Revenue Court', case_no: 'RCCMS/GBN/2024/1102', section_label: 'UP Revenue Code Sec 24 (Demarcation)', status: 'Pending', summary: 'Boundary demarcation (Medbandi) application pending before SDM Dadri.', source_ref: 'vaad.up.nic.in Case #1102', last_verified_at: '2026-12-01' },
    ];
    for (const l of legalRecords) insertLegal.run(l);

    const insertOfficial = db.prepare(`
      INSERT INTO local_officials (
        jurisdiction_id, role, name, official_phone, office_address, last_verified_at
      ) VALUES (
        @jurisdiction_id, @role, @name, @official_phone, @office_address, @last_verified_at
      )
    `);

    const officialsData = [
      // MP Officials
      { jurisdiction_id: jIds['Ratibad'], role: 'Patwari', name: 'Rameshwar Prasad Verma', official_phone: '+91-94250-11204', office_address: 'Patwari Halka 14 Kendra, Ratibad, Bhopal', last_verified_at: '2026-11-25' },
      { jurisdiction_id: jIds['Ratibad'], role: 'Panchayat Sachiv', name: 'Sunita Raghuwanshi', official_phone: '+91-98262-44109', office_address: 'Gram Panchayat Bhawan, Ratibad', last_verified_at: '2026-11-18' },
      { jurisdiction_id: jIds['Ratibad'], role: 'Sarpanch', name: 'Devendra Singh Rajput', official_phone: '+91-94253-77810', office_address: 'Gram Panchayat Ratibad, Bhopal', last_verified_at: '2026-11-18' },
      { jurisdiction_id: jIds['Kolar Ward 81'], role: 'Patwari', name: 'Deepak Chaturvedi', official_phone: '+91-94250-99142', office_address: 'Kolar Tehsil Revenue Office, Bhopal', last_verified_at: '2026-12-01' },
      { jurisdiction_id: jIds['Kolar Ward 81'], role: 'Ward Officer', name: 'Sandeep Shrivastava', official_phone: '0755-2794081', office_address: 'BMC Zone 18 Ward 81 Office, Kolar Road', last_verified_at: '2026-11-29' },
      { jurisdiction_id: jIds['Bijalpur'], role: 'Patwari', name: 'Mahesh Patidar', official_phone: '+91-94250-55102', office_address: 'Patwari Halka 08, Bijalpur, Tehsil Rau, Indore', last_verified_at: '2026-12-02' },
      { jurisdiction_id: jIds['Vijay Nagar Ward 34'], role: 'Ward Officer', name: 'Anjali Tiwari', official_phone: '0731-2554410', office_address: 'IMC Zone 07 Office, Vijay Nagar, Indore', last_verified_at: '2026-12-02' },
      { jurisdiction_id: jIds['Sirol'], role: 'Patwari', name: 'Rajesh Kushwah', official_phone: '+91-94251-77201', office_address: 'Halka 11 Kendra, Sirol, Gwalior', last_verified_at: '2026-11-28' },
      // UP Officials
      { jurisdiction_id: jIds['Gosainganj'], role: 'Lekhpal', name: 'Harishankar Tiwari', official_phone: '+91-94150-22314', office_address: 'Lekhpal Kshetra 12, Tehsil Mohanlalganj, Lucknow', last_verified_at: '2026-12-05' },
      { jurisdiction_id: jIds['Gosainganj'], role: 'Gram Pradhan', name: 'Kamlesh Yadav', official_phone: '+91-98390-44120', office_address: 'Gram Sabha Gosainganj, Lucknow', last_verified_at: '2026-12-01' },
      { jurisdiction_id: jIds['Gosainganj'], role: 'Panchayat Sachiv', name: 'Pankaj Srivastava', official_phone: '+91-94152-88109', office_address: 'Block Office Gosainganj, Lucknow', last_verified_at: '2026-12-01' },
      { jurisdiction_id: jIds['Gomti Nagar Ward 42'], role: 'Ward Officer', name: 'Vivek Mishra', official_phone: '0522-2304412', office_address: 'LMC Zone 4 Office, Gomti Nagar, Lucknow', last_verified_at: '2026-12-02' },
      { jurisdiction_id: jIds['Bisrakh Jalalpur'], role: 'Lekhpal', name: 'Satish Kumar Sharma', official_phone: '+91-98110-44219', office_address: 'Tehsil Dadri Revenue Kendra, Gautam Buddha Nagar', last_verified_at: '2026-12-03' },
      { jurisdiction_id: jIds['Bisrakh Jalalpur'], role: 'Gram Pradhan', name: 'Rameshwar Bhati', official_phone: '+91-98102-77310', office_address: 'Gram Panchayat Bisrakh, GB Nagar', last_verified_at: '2026-12-03' },
      { jurisdiction_id: jIds['Noida Sector 62'], role: 'Ward Officer', name: 'Ritu Agarwal', official_phone: '0120-2425011', office_address: 'NOIDA Authority Sector 62 Administrative Block', last_verified_at: '2026-12-04' },
      { jurisdiction_id: jIds['Jhunsi'], role: 'Lekhpal', name: 'Dinesh Pratap Singh', official_phone: '+91-94153-66120', office_address: 'Tehsil Phulpur Kendra, Jhunsi, Prayagraj', last_verified_at: '2026-11-30' },
    ];
    for (const off of officialsData) insertOfficial.run(off);

    const insertPlan = db.prepare(`
      INSERT INTO govt_plans (
        state, district, project_name, category, authority, status, details, source_pdf_url, geom_geojson
      ) VALUES (
        @state, @district, @project_name, @category, @authority, @status, @details, @source_pdf_url, @geom_geojson
      )
    `);

    const govtPlansData = [
      // MP Plans
      { state: 'MP', district: 'Bhopal', project_name: 'Proposed 45m Western Bypass Link Road', category: 'Proposed Road', authority: 'MPRDC / Bhopal Development Authority', status: 'Alignment Approved', details: '45m arterial bypass connecting Ratibad–Neelbad–Kolar corridor.', source_pdf_url: 'https://mptownplan.gov.in/bhopal-western-bypass-45m.pdf', geom_geojson: JSON.stringify({ type: 'LineString', coordinates: [[77.328, 23.195], [77.332, 23.198], [77.345, 23.204], [77.358, 23.210]] }) },
      { state: 'MP', district: 'Bhopal', project_name: 'Draft BDP 2047 — Ratibad-Neelbad Growth Corridor', category: 'Draft Master Plan', authority: 'T&CP Bhopal', status: 'Draft Notified', details: 'Proposed Mixed-Use & Institutional Growth Corridor.', source_pdf_url: 'https://mptownplan.gov.in/bdp-2047-draft.pdf', geom_geojson: makeRectPolygon(23.201, 77.339, 0.008, 0.015) },
      { state: 'MP', district: 'Bhopal', project_name: 'Kaliasot–Kerwa Eco-Sensitive Buffer Zone (200m)', category: 'Eco Buffer', authority: 'MPPCB / Forest Dept', status: 'Restricted', details: 'No-construction buffer around Kaliasot–Mendora catchment.', source_pdf_url: 'https://mppcb.mp.gov.in/kaliasot-eco-buffer.pdf', geom_geojson: makeRectPolygon(23.189, 77.363, 0.005, 0.006) },
      // UP Plans
      { state: 'UP', district: 'Lucknow', project_name: 'Lucknow Master Plan 2031 — Sultanpur Road Growth Zone', category: 'Active Zoning', authority: 'Lucknow Development Authority (LDA)', status: 'Active / In Force', details: 'Designated Residential & Mixed-Use Corridor along Gosainganj.', source_pdf_url: 'https://ldaonline.co.in/master-plan-2031.pdf', geom_geojson: makeRectPolygon(26.768, 81.072, 0.008, 0.012) },
      { state: 'UP', district: 'Gautam Buddha Nagar', project_name: 'Proposed 60m Greater Noida West Expressway Link', category: 'Proposed Road', authority: 'GNIDA / UP Expressways Authority', status: 'Under Alignment Review', details: '60m wide arterial link road passing through Bisrakh Jalalpur.', source_pdf_url: 'https://greaternoidaauthority.in/gnw-link-60m.pdf', geom_geojson: JSON.stringify({ type: 'LineString', coordinates: [[77.430, 28.580], [77.436, 28.584], [77.442, 28.588]] }) },
      { state: 'UP', district: 'Prayagraj', project_name: 'Ganga Floodplain Eco-Sensitive Buffer (500m)', category: 'Eco Buffer', authority: 'UPPCB / PDA Prayagraj', status: 'Restricted', details: 'Riverfront eco-buffer around Jhunsi Ganga basin.', source_pdf_url: 'https://prayagraj.nic.in/ganga-buffer.pdf', geom_geojson: makeRectPolygon(25.432, 81.908, 0.006, 0.008) },
    ];
    for (const gp of govtPlansData) insertPlan.run(gp);

    const insertFacility = db.prepare(`
      INSERT INTO facilities (state, name, category, lat, lng)
      VALUES (@state, @name, @category, @lat, @lng)
    `);

    const facilitiesData = [
      // MP
      { state: 'MP', name: 'Ratibad–Neelbad State Highway 28 Junction', category: 'Highway', lat: 23.1995, lng: 77.3345 },
      { state: 'MP', name: 'Sanskar Valley School', category: 'School', lat: 23.2012, lng: 77.3408 },
      { state: 'MP', name: 'Ratibad Haat Bazaar', category: 'Market', lat: 23.1972, lng: 77.3298 },
      { state: 'MP', name: 'Kolar Road 6-Lane Corridor', category: 'Highway', lat: 23.1852, lng: 77.4178 },
      { state: 'MP', name: 'JK Hospital & LN Medical College', category: 'Hospital', lat: 23.1892, lng: 77.4198 },
      { state: 'MP', name: 'Rani Kamalapati Railway Station', category: 'Transit', lat: 23.2215, lng: 77.4388 },
      { state: 'MP', name: 'AB Road (NH-52) Rau Junction', category: 'Highway', lat: 22.668, lng: 75.815 },
      { state: 'MP', name: 'Bombay Hospital Indore', category: 'Hospital', lat: 22.755, lng: 75.898 },
      // UP
      { state: 'UP', name: 'Purvanchal Expressway Entry (Gosainganj)', category: 'Highway', lat: 26.765, lng: 81.078 },
      { state: 'UP', name: 'CHC Gosainganj Hospital', category: 'Hospital', lat: 26.771, lng: 81.069 },
      { state: 'UP', name: 'Gomti Nagar Railway Station', category: 'Transit', lat: 26.854, lng: 81.001 },
      { state: 'UP', name: 'Noida Electronic City Metro Station', category: 'Transit', lat: 28.628, lng: 77.372 },
      { state: 'UP', name: 'Fortis Hospital Noida Sec 62', category: 'Hospital', lat: 28.620, lng: 77.372 },
      { state: 'UP', name: 'Bisrakh Main Market', category: 'Market', lat: 28.582, lng: 77.439 },
      { state: 'UP', name: 'Jhunsi Railway Station', category: 'Transit', lat: 25.435, lng: 81.904 },
    ];
    for (const f of facilitiesData) insertFacility.run(f);

    // ── Enrich Parcels with 8-Check Due Diligence Data ───────────────────────
    const updateParcelMeta = db.prepare(`
      UPDATE parcels SET
        live_revenue_owner = @live_revenue_owner,
        mutation_status = @mutation_status,
        revenue_record_ref = @revenue_record_ref,
        revenue_last_checked = @revenue_last_checked,
        master_plan_zone = @master_plan_zone,
        permissible_far = @permissible_far,
        max_ground_coverage_pct = @max_ground_coverage_pct,
        diversion_status = @diversion_status,
        diversion_order_no = @diversion_order_no,
        diversion_date = @diversion_date,
        diversion_authority = @diversion_authority,
        circle_rate_per_sqm = @circle_rate_per_sqm,
        pending_tax_dues_inr = @pending_tax_dues_inr,
        sro_office_name = @sro_office_name
      WHERE id = @id
    `);

    const allParcels = db.prepare(`
      SELECT p.id, p.khasra_or_plot_no, p.is_deep_indexed, j.state, j.district, j.area_name
      FROM parcels p JOIN jurisdictions j ON j.id = p.jurisdiction_id
    `).all() as Array<{ id: number; khasra_or_plot_no: string; is_deep_indexed: number; state: 'MP' | 'UP'; district: string; area_name: string }>;

    const insertGpa = db.prepare(`
      INSERT INTO gpa_records (
        parcel_id, has_gpa, gpa_holder_name, principal_name, is_registered,
        registration_no, principal_alive_verified, risk_note, last_verified_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertRestriction = db.prepare(`
      INSERT INTO transfer_restrictions (
        parcel_id, restriction_type, statute_ref, permission_authority, severity, notes, last_verified_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const insertDeed = db.prepare(`
      INSERT INTO ownership_history (
        parcel_id, owner_name, seller_name, event_type, event_date,
        source_doc_ref, remarks, is_current, last_verified_at,
        deed_type, deed_registration_no, sro_name, consideration_amount_inr, is_gap_flagged
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of allParcels) {
      const isRisky = p.khasra_or_plot_no === '148/2' || p.khasra_or_plot_no === '118';
      const isRestricted = p.khasra_or_plot_no === '88/2' || p.khasra_or_plot_no === 'B-24';

      const sro =
        p.state === 'MP'
          ? `Sub-Registrar Office, ${p.district}`
          : `Sub-Registrar (${p.district} Sadar)`;

      updateParcelMeta.run({
        id: p.id,
        live_revenue_owner: isRisky
          ? 'Virendra Singh (Old Khatauni Entry)'
          : p.state === 'MP'
          ? 'Smt. Kavita Deshmukh'
          : 'Smt. Sunita Verma',
        mutation_status: isRisky ? 'Mismatch' : p.is_deep_indexed ? 'Matched' : 'Pending',
        revenue_record_ref: p.state === 'MP' ? `B-1 Khata #${100 + p.id}` : `Khatauni #${200 + p.id}`,
        revenue_last_checked: '2026-12-10',
        master_plan_zone: p.state === 'MP' ? 'Residential & Mixed Use (R-2)' : 'Master Plan 2031 Residential',
        permissible_far: p.state === 'MP' ? '1.25' : '1.50',
        max_ground_coverage_pct: p.state === 'MP' ? 40 : 45,
        diversion_status: isRestricted ? 'Agricultural' : 'Diverted',
        diversion_order_no: isRestricted ? null : `DIV/${p.state}/2022/${p.id}04`,
        diversion_date: isRestricted ? null : '2022-03-18',
        diversion_authority: isRestricted ? null : `SDM (${p.district})`,
        circle_rate_per_sqm: p.state === 'MP' ? 14500 : 22000,
        pending_tax_dues_inr: isRisky ? 42500 : 0,
        sro_office_name: sro,
      });

      if (isRisky) {
        insertGpa.run(
          p.id,
          1,
          'Rajeshwar Buildcon Pvt Ltd',
          'Virendra Singh',
          1,
          `${p.state}-GPA-2023-991`,
          0,
          'Registered GPA active; principal-alive verification pending before execution.',
          '2026-12-08'
        );
      } else {
        insertGpa.run(p.id, 0, null, null, 0, null, 1, 'No GPA involved in current title.', '2026-12-08');
      }

      if (isRestricted) {
        insertRestriction.run(
          p.id,
          p.state === 'MP' ? 'SC/ST Land Bar' : 'Leasehold Bar',
          p.state === 'MP' ? 'MPLRC Sec. 165(6)' : 'UP Revenue Code Sec. 98',
          `Collector / District Magistrate, ${p.district}`,
          'Blocked',
          'Prior statutory permission from Collector required before transfer.',
          '2026-12-08'
        );
      } else {
        insertRestriction.run(
          p.id,
          'None',
          'Clear',
          'N/A',
          'Clear',
          'No statutory transfer bar recorded.',
          '2026-12-08'
        );
      }

      if (p.is_deep_indexed) {
        // Ensure a 30-year Mother Deed + Sale Deeds chain
        db.prepare('DELETE FROM ownership_history WHERE parcel_id = ?').run(p.id);
        insertDeed.run(
          p.id,
          'Shri Harprasad (Original Khatedar)',
          null,
          'Inheritance',
          '1995-05-12',
          `${p.state}-MOTHER-1995-${p.id}`,
          '30-year root title Mother Deed recorded.',
          0,
          '2026-12-01',
          'Mother Deed',
          `REG-1995-${1100 + p.id}`,
          sro,
          185000,
          0
        );
        insertDeed.run(
          p.id,
          'Mahesh Kumar',
          'Shri Harprasad (Original Khatedar)',
          'Sale',
          '2011-08-19',
          `${p.state}-SALE-2011-${p.id}`,
          'Registered Sale Deed; mutation updated.',
          0,
          '2026-12-01',
          'Sale Deed',
          `REG-2011-${4400 + p.id}`,
          sro,
          1450000,
          0
        );
        insertDeed.run(
          p.id,
          p.state === 'MP' ? 'Smt. Kavita Deshmukh' : 'Smt. Sunita Verma',
          'Mahesh Kumar',
          'Sale',
          '2023-11-08',
          `${p.state}-SALE-2023-${p.id}`,
          'Latest registered Sale Deed.',
          1,
          '2026-12-05',
          'Sale Deed',
          `REG-2023-${8800 + p.id}`,
          sro,
          4850000,
          0
        );
      }
    }

    // Add setback_meters & gazette_ref to intersecting plans
    db.prepare(`
      UPDATE govt_plans SET setback_meters = 22.5, gazette_ref = 'MP-GAZ-2025-45M-BYPASS'
      WHERE project_name LIKE '%45m Western Bypass%'
    `).run();
    db.prepare(`
      UPDATE govt_plans SET setback_meters = 30.0, gazette_ref = 'UP-GAZ-2025-60M-LINK'
      WHERE project_name LIKE '%60m Greater Noida%'
    `).run();
  });

  runSeed();
  seedShowcasePlot(db);
  seedIprShowcaseAndMarket(db);

  return {
    seeded: true,
    counts: {
      jurisdictions: (db.prepare('SELECT COUNT(*) as c FROM jurisdictions').get() as { c: number }).c,
      parcels: (db.prepare('SELECT COUNT(*) as c FROM parcels').get() as { c: number }).c,
      ownership_history: (db.prepare('SELECT COUNT(*) as c FROM ownership_history').get() as { c: number }).c,
      legal_matters: (db.prepare('SELECT COUNT(*) as c FROM legal_matters').get() as { c: number }).c,
      local_officials: (db.prepare('SELECT COUNT(*) as c FROM local_officials').get() as { c: number }).c,
      govt_plans: (db.prepare('SELECT COUNT(*) as c FROM govt_plans').get() as { c: number }).c,
      facilities: (db.prepare('SELECT COUNT(*) as c FROM facilities').get() as { c: number }).c,
    },
  };
}

function seedShowcasePlot(db: ReturnType<typeof getDb>) {
  const existing = db
    .prepare('SELECT id FROM parcels WHERE ulpin = ?')
    .get('23440100304812') as { id: number } | undefined;
  if (existing) return;

  const insertJur = db.prepare(`
    INSERT OR IGNORE INTO jurisdictions (state, district, tehsil, area_type, area_name, lgd_code, halka_or_zone_no)
    VALUES ('MP', 'Bhopal', 'Bhopal Urban (Nazul / Zone 11)', 'URBAN_WARD', 'Arera Colony (Sector E-3, Ward 46)', '482016', 'Ward 46')
  `);
  insertJur.run();
  const jur = db
    .prepare(`SELECT id FROM jurisdictions WHERE state = 'MP' AND district = 'Bhopal' AND area_name = 'Arera Colony (Sector E-3, Ward 46)'`)
    .get() as { id: number };

  const parcelInfo = db
    .prepare(
      `INSERT INTO parcels (
        jurisdiction_id, parcel_regime, khasra_or_plot_no, ulpin, area_sqm, land_use,
        center_lat, center_lng, geom_geojson, is_deep_indexed,
        live_revenue_owner, mutation_status, revenue_record_ref, revenue_last_checked,
        master_plan_zone, permissible_far, max_ground_coverage_pct,
        diversion_status, diversion_order_no, diversion_date, diversion_authority,
        circle_rate_per_sqm, pending_tax_dues_inr, sro_office_name
      ) VALUES (
        ?, 'NAZUL_PLOT', 'E-3/48', '23440100304812', 300, 'Urban Residential (Nazul Plot)',
        23.2146, 77.4342, ?, 1,
        'Rajeshwar Prasad Tiwari', 'Matched', 'Nazul Sheet 14 / Plot 48 (Khata 118)', '2026-12-15',
        'Residential (High Density, Active BDP)', '1.50', 50,
        'Diverted', 'MP/BPL/NAZUL/DIV/1994/418', '1994-08-19', 'SDO Nazul & T&CP Bhopal',
        65000, 18500, 'Sub-Registrar Office, Pari Bazar / ISBT Bhopal'
      )`
    )
    .run(jur.id, makeRectPolygon(23.2146, 77.4342, 0.00025, 0.0003));
  const pid = Number(parcelInfo.lastInsertRowid);

  const insertDeed = db.prepare(`
    INSERT INTO ownership_history (
      parcel_id, owner_name, seller_name, event_type, event_date,
      source_doc_ref, remarks, is_current, last_verified_at,
      deed_type, deed_registration_no, sro_name, consideration_amount_inr, is_gap_flagged
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `);
  insertDeed.run(pid, 'Harishankar Verma', 'Bhopal Development Authority (BDA)', 'Sale', '1995-04-12', 'MP/BPL/1995/1042', 'Original BDA Nazul allotment & Mother Deed.', 0, '2026-12-15', 'Mother Deed', 'MP/BPL/1995/1042', 'SRO Bhopal Pari Bazar', 450000);
  insertDeed.run(pid, 'Smt. Meenakshi Deshmukh', 'Harishankar Verma', 'Sale', '2004-09-21', 'MP/BPL/2004/8831', 'Registered Sale Deed.', 0, '2026-12-15', 'Sale Deed', 'MP/BPL/2004/8831', 'SRO Bhopal Pari Bazar', 2200000);
  insertDeed.run(pid, 'Vikramaditya & Anjali Joshi', 'Smt. Meenakshi Deshmukh', 'Sale', '2014-06-18', 'MP/BPL/2014/19405', 'Registered Sale Deed.', 0, '2026-12-15', 'Sale Deed', 'MP/BPL/2014/19405', 'SRO Bhopal Arera Hills', 11500000);
  insertDeed.run(pid, 'Rajeshwar Prasad Tiwari', 'Vikramaditya & Anjali Joshi', 'Sale', '2022-11-10', 'MP/BPL/2022/41209', 'Latest registered Sale Deed; mutation matched.', 1, '2026-12-15', 'Sale Deed', 'MP/BPL/2022/41209', 'SRO Bhopal ISBT', 18800000);

  db.prepare(`
    INSERT INTO gpa_records (
      parcel_id, has_gpa, gpa_holder_name, principal_name, is_registered,
      registration_no, principal_alive_verified, risk_note, last_verified_at
    ) VALUES (?, 1, 'Siddharth Tiwari', 'Rajeshwar Prasad Tiwari', 1, 'MP/BPL/GPA/2024/3091', 1,
      'Registered family GPA verified. Confirm principal life certificate at the Sub-Registrar Office before signing.', '2026-12-15')
  `).run(pid);

  db.prepare(`
    INSERT INTO transfer_restrictions (
      parcel_id, restriction_type, statute_ref, permission_authority, severity, notes, last_verified_at
    ) VALUES (?, 'Leasehold Bar', 'MP Nazul Nirvartan Nirdesh 2020', 'Collector / Nazul Officer, Bhopal', 'Attention',
      'Verify freehold conversion certificate or valid lease renewal NOC before executing sale deed.', '2026-12-15')
  `).run(pid);

  const insertLegal = db.prepare(`
    INSERT INTO legal_matters (parcel_id, forum, case_no, section_label, status, summary, source_ref, last_verified_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, '2026-12-15')
  `);
  insertLegal.run(pid, 'Bank Encumbrance', 'CERSAI-2022-884120', 'Housing Loan Mortgage', 'Pending', 'Housing loan mortgage noted with State Bank of India, Arera Colony Branch (NOC required before registry).', 'CERSAI Portal');
  insertLegal.run(pid, 'RCMS Revenue Court', 'RCMS/BPL/2019/04412', 'MPLRC Sec 129 (Demarcation)', 'Disposed', '2019 boundary demarcation objection resolved in favour of recorded plot holder.', 'RCMS Bhopal');

  const insertPlan = db.prepare(`
    INSERT OR IGNORE INTO govt_plans (state, district, project_name, category, authority, status, details, source_pdf_url, geom_geojson, setback_meters, gazette_ref)
    VALUES ('MP', 'Bhopal', ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertPlan.run(
    'Sector E-3 Link Road Widening (18m)',
    'Proposed Road',
    'BMC / T&CP Bhopal',
    'Notified Setback',
    'Proposed 18m sector road widening along E-3 Link Road frontage.',
    'https://mptownplan.gov.in/bhopal-e3-widening.pdf',
    JSON.stringify({ type: 'LineString', coordinates: [[77.4335, 23.2143], [77.4342, 23.2146], [77.4350, 23.2149]] }),
    4.5,
    'MP Gazette BDP-RD-2025/114'
  );
  insertPlan.run(
    'Bhopal Metro Phase 2 Feeder Alignment (Bittan Market)',
    'Proposed Road',
    'MPMRCL Bhopal',
    'DPR Approved',
    'Metro feeder corridor within 1.5 km of Sector E-3.',
    'https://mpmetrorail.com/phase2-feeder.pdf',
    JSON.stringify({ type: 'LineString', coordinates: [[77.429, 23.210], [77.435, 23.212]] }),
    null,
    null
  );
  insertPlan.run(
    'Shahpura Lake Catchment & Green Belt Buffer',
    'Eco Buffer',
    'MPPCB / BMC Bhopal',
    'Active Buffer',
    'Green belt conservation zone within 2 km of Arera Colony E-3.',
    'https://mppcb.mp.gov.in/shahpura-buffer.pdf',
    makeRectPolygon(23.206, 77.428, 0.003, 0.004),
    null,
    null
  );

  const insertOff = db.prepare(`
    INSERT INTO local_officials (jurisdiction_id, role, name, official_phone, office_address, last_verified_at)
    VALUES (?, ?, ?, ?, ?, '2026-12-15')
  `);
  insertOff.run(jur.id, 'Nazul Officer', 'Vivek Kumar Dubey', '0755-2553410', 'Nazul Circle Office, MP Nagar Zone-II, Bhopal');
  insertOff.run(jur.id, 'Ward Officer', 'Neha Saxena', '0755-2461009', 'BMC Zone 11 Ward 46 Office, Arera Colony');
  insertOff.run(jur.id, 'Ward Corporator', 'Rajeev Sharma', '+91-98260-45454', 'Ward 46 Jan Sampark Karyalaya, Arera Colony');
  insertOff.run(jur.id, 'Tehsildar Office', 'Tehsildar MP Nagar Circle', '0755-2551120', 'Tehsil Office, MP Nagar Zone-I, Bhopal');

  const insertFac = db.prepare(`
    INSERT OR IGNORE INTO facilities (state, name, category, lat, lng)
    VALUES ('MP', ?, ?, ?, ?)
  `);
  insertFac.run('10 No. Market', 'Market', 23.2165, 77.4355);
  insertFac.run('Bittan Market Sabzi Mandi', 'Market', 23.2118, 77.4302);
  insertFac.run('Arera Club', 'Utility', 23.2180, 77.4310);
  insertFac.run('Bansal Hospital Shahpura', 'Hospital', 23.2015, 77.4265);
  insertFac.run('Rani Kamalapati Railway Station', 'Transit', 23.2215, 77.4388);
  insertFac.run('Campion School Arera Colony', 'School', 23.2145, 77.4302);
  insertFac.run('AIIMS Bhopal', 'Hospital', 23.2068, 77.4592);
  insertFac.run('DB City Mall / MP Nagar Zone 1', 'Market', 23.2332, 77.4343);
}

function seedIprShowcaseAndMarket(db: ReturnType<typeof getDb>) {
  // Backfill default pincode/restricted_land_status on existing parcels where null
  db.prepare(`UPDATE parcels SET pincode = '462044' WHERE pincode IS NULL`).run();
  db.prepare(
    `UPDATE parcels SET restricted_land_status = 'No overlap found' WHERE restricted_land_status IS NULL`
  ).run();

  // Seed Survey No. 159/2/2 in Ratibad (LGD 482350, Pincode 462044)
  const existing159 = db
    .prepare('SELECT id FROM parcels WHERE ulpin = ?')
    .get('815A5HDAA1S2H0') as { id: number } | undefined;

  if (!existing159) {
    const ratibadJur = db
      .prepare(`SELECT id FROM jurisdictions WHERE state = 'MP' AND district = 'Bhopal' AND area_name = 'Ratibad'`)
      .get() as { id: number } | undefined;

    if (ratibadJur) {
      db.prepare(`UPDATE jurisdictions SET lgd_code = '482350' WHERE id = ?`).run(ratibadJur.id);

      // ~42m x 26m polygon centered at 23.170187, 77.321877
      const poly159 = JSON.stringify({
        type: 'Polygon',
        coordinates: [
          [
            [77.321672, 23.17007],
            [77.322082, 23.17007],
            [77.322082, 23.170304],
            [77.321672, 23.170304],
            [77.321672, 23.17007],
          ],
        ],
      });

      const info = db
        .prepare(
          `INSERT INTO parcels (
            jurisdiction_id, parcel_regime, khasra_or_plot_no, ulpin, area_sqm, land_use,
            center_lat, center_lng, geom_geojson, is_deep_indexed,
            live_revenue_owner, mutation_status, revenue_record_ref, revenue_last_checked,
            master_plan_zone, permissible_far, max_ground_coverage_pct,
            diversion_status, circle_rate_per_sqm, pending_tax_dues_inr, sro_office_name,
            pincode, register_id, land_use_code, land_type_code, plot_type,
            source_name, registered_since, last_read_at, neighbouring_plots_json, restricted_land_status
          ) VALUES (
            ?, 'RURAL_KHASRA', '159/2/2', '815A5HDAA1S2H0', 956, 'Agricultural / Rural Cadastral',
            23.170187, 77.321877, ?, 0,
            NULL, 'Pending', 'cad_mp_bhulekh / Halka 14', '2026-10-12',
            'Rural Agricultural / Peri-Urban Zone', '0.50', 30,
            'Agricultural', 12000, 0, 'Sub-Registrar Office, Bhopal Huzur',
            '462044', 'PF97CF0197EF7468C', '6', '10', 'S',
            'Cadastral plot map (cad_mp_bhulekh)', '2024-01-15', '12 Oct 2026',
            '["82", "153", "156", "159/2/1"]', 'No overlap found'
          )`
        )
        .run(ratibadJur.id, poly159);

      const pid = Number(info.lastInsertRowid);
      db.prepare(
        `INSERT INTO transfer_restrictions (parcel_id, restriction_type, statute_ref, permission_authority, severity, notes, last_verified_at)
         VALUES (?, 'None', 'Clear', 'N/A', 'Clear', 'No statutory transfer bar recorded.', '2026-10-12')`
      ).run(pid);
      db.prepare(
        `INSERT INTO gpa_records (parcel_id, has_gpa, is_registered, principal_alive_verified, risk_note, last_verified_at)
         VALUES (?, 0, 0, 1, 'No GPA involved.', '2026-10-12')`
      ).run(pid);
    }
  }

  // Seed nearby_auctions if empty
  const auctionCount = (db.prepare('SELECT COUNT(*) as c FROM nearby_auctions').get() as { c: number }).c;
  if (auctionCount === 0) {
    const insAuc = db.prepare(`
      INSERT INTO nearby_auctions (state, district, locality, lender_name, property_type, reserve_price_inr, auction_date, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insAuc.run('MP', 'Bhopal', 'Ratibad Main Road', 'State Bank of India', 'Residential Plot (1,200 sq ft)', 2850000, '2027-01-18', 'Upcoming e-Auction');
    insAuc.run('MP', 'Bhopal', 'Kolar Road, Ward 81', 'Bank of Baroda', 'Diverted Plot (1,800 sq ft)', 5400000, '2027-01-25', 'Notice Published');
    insAuc.run('MP', 'Indore', 'Rau - Bijalpur Corridor', 'Punjab National Bank', 'Commercial Plot (2,400 sq ft)', 8200000, '2027-01-22', 'Upcoming e-Auction');
    insAuc.run('UP', 'Lucknow', 'Gosainganj, Sultanpur Rd', 'HDFC Bank', 'Residential Plot (1,500 sq ft)', 4100000, '2027-01-20', 'Upcoming e-Auction');
    insAuc.run('UP', 'Gautam Buddha Nagar', 'Bisrakh / Greater Noida West', 'ICICI Bank', 'Residential Flat / Plot', 6900000, '2027-01-28', 'Notice Published');
  }

  // Seed nearby_rera_projects if empty
  const reraCount = (db.prepare('SELECT COUNT(*) as c FROM nearby_rera_projects').get() as { c: number }).c;
  if (reraCount === 0) {
    const insRera = db.prepare(`
      INSERT INTO nearby_rera_projects (state, district, project_name, rera_reg_no, promoter_name, completion_date, project_type)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insRera.run('MP', 'Bhopal', 'Ratibad Green Enclave Phase-II', 'P-BPL-24-4812', 'Narmada Infra Developers', '2027-12-31', 'Plotted Development');
    insRera.run('MP', 'Bhopal', 'Arera Greens Residency', 'P-BPL-23-3910', 'Bhopal Urban Homes LLP', '2027-06-30', 'Residential Group Housing');
    insRera.run('MP', 'Indore', 'Malwa Emerald Park', 'P-IND-24-5102', 'Malwa Techpark LLP', '2028-03-31', 'Plotted & Commercial');
    insRera.run('UP', 'Lucknow', 'Sultanpur Road Golf Enclave', 'UPRERAPRJ441920', 'Awadh Infra Pvt Ltd', '2027-11-30', 'Residential Township');
    insRera.run('UP', 'Gautam Buddha Nagar', 'Noida West Tech Greens', 'UPRERAPRJ882104', 'NCR Urban Buildcon', '2028-05-31', 'Mixed Use');
  }
}

const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].replace(/\\/g, '/').endsWith('/seed.ts');

if (isDirectRun) {
  const result = seedDatabase(process.argv.includes('--force'));
  console.log('Seed result:', JSON.stringify(result, null, 2));
}
