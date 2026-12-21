'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Lock,
  LogOut,
  Users,
  Upload,
  FilePlus2,
  ClipboardList,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';

interface AdminOfficial {
  id: number;
  role: string;
  name: string;
  official_phone: string;
  last_verified_at: string;
  state: 'MP' | 'UP';
  district: string;
  tehsil: string;
  area_name: string;
}

interface TransferTicket {
  id: number;
  official_id: number;
  suggested_name: string;
  suggested_phone: string;
  note: string;
  created_at: string;
  role: string;
  current_name: string;
  area_name: string;
}

interface ReportRequest {
  id: number;
  parcel_id: number;
  requester_name: string;
  requester_phone: string;
  note: string;
  created_at: string;
  khasra_or_plot_no: string;
  ulpin: string;
  area_name: string;
}

interface AdminParcel {
  id: number;
  khasra_or_plot_no: string;
  ulpin: string;
  state: 'MP' | 'UP';
  district: string;
  area_name: string;
  tehsil: string;
  is_deep_indexed: number;
}

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<'officials' | 'import' | 'records' | 'requests'>('officials');
  const [officials, setOfficials] = useState<AdminOfficial[]>([]);
  const [tickets, setTickets] = useState<TransferTicket[]>([]);
  const [requests, setRequests] = useState<ReportRequest[]>([]);
  const [parcels, setParcels] = useState<AdminParcel[]>([]);

  const [stateFilter, setStateFilter] = useState<'ALL' | 'MP' | 'UP'>('ALL');
  const [districtFilter, setDistrictFilter] = useState('');
  const [tehsilFilter, setTehsilFilter] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [statusBanner, setStatusBanner] = useState('');

  // Bulk import
  const [importType, setImportType] = useState('csv_parcels');
  const [importContent, setImportContent] = useState('');

  // Ownership / Legal editor
  const [selectedParcelId, setSelectedParcelId] = useState('');
  const [recordKind, setRecordKind] = useState<'ownership' | 'legal'>('ownership');
  const [ownerName, setOwnerName] = useState('');
  const [eventType, setEventType] = useState('Sale');
  const [caseNo, setCaseNo] = useState('');
  const [legalForum, setLegalForum] = useState('RCMS Revenue Court');
  const [legalStatus, setLegalStatus] = useState('Pending');
  const [recordSummary, setRecordSummary] = useState('');

  useEffect(() => {
    fetch('/api/admin/auth')
      .then((r) => r.json())
      .then((d) => {
        setAuthenticated(Boolean(d.authenticated));
        if (d.authenticated) loadOverview();
      })
      .catch(() => setAuthenticated(false));
  }, []);

  async function loadOverview() {
    const res = await fetch('/api/admin/overview');
    if (res.ok) {
      const d = await res.json();
      setOfficials(d.officials ?? []);
      setTickets(d.transfer_tickets ?? []);
      setRequests(d.report_requests ?? []);
      setParcels(d.parcels ?? []);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    const res = await fetch('/api/admin/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      setAuthenticated(true);
      setPassword('');
      loadOverview();
    } else {
      setAuthError('Invalid password (default local dev: admin123)');
    }
  }

  async function handleLogout() {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    setAuthenticated(false);
  }

  async function saveOfficial(id: number) {
    const res = await fetch(`/api/admin/officials/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editName, official_phone: editPhone }),
    });
    if (res.ok) {
      setEditingId(null);
      setStatusBanner('Official updated and last_verified_at refreshed.');
      loadOverview();
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: importType, content: importContent }),
    });
    const d = await res.json();
    if (res.ok) {
      setStatusBanner(`Imported ${d.imported} record(s) into ${d.target}.`);
      setImportContent('');
      loadOverview();
    } else {
      setStatusBanner(d.error || 'Import failed');
    }
  }

  async function handleAddRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedParcelId) return;
    const payload =
      recordKind === 'ownership'
        ? {
            kind: 'ownership',
            owner_name: ownerName,
            event_type: eventType,
            remarks: recordSummary,
          }
        : {
            kind: 'legal',
            forum: legalForum,
            case_no: caseNo,
            status: legalStatus,
            summary: recordSummary,
          };

    const res = await fetch(`/api/admin/parcel/${selectedParcelId}/records`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setStatusBanner('Record added and parcel marked is_deep_indexed = 1.');
      setOwnerName('');
      setCaseNo('');
      setRecordSummary('');
      loadOverview();
    }
  }

  if (authenticated === null) {
    return <div className="p-8 text-center text-sm text-slate-500">Checking session...</div>;
  }

  if (!authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">District Admin Login</h1>
              <p className="text-xs text-slate-500">Bhopal Land Intelligence Portal</p>
            </div>
          </div>

          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Admin Password"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
          />

          {authError && <div className="text-xs font-medium text-rose-600">{authError}</div>}

          <button
            type="submit"
            className="w-full rounded-xl bg-blue-700 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Sign In
          </button>

          <Link
            href="/"
            className="block text-center text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            ← Back to Public Portal
          </Link>
        </form>
      </div>
    );
  }

  const uniqueDistricts = Array.from(
    new Set(
      officials
        .filter((o) => stateFilter === 'ALL' || o.state === stateFilter)
        .map((o) => o.district)
    )
  );
  const uniqueTehsils = Array.from(
    new Set(
      officials
        .filter(
          (o) =>
            (stateFilter === 'ALL' || o.state === stateFilter) &&
            (!districtFilter || o.district === districtFilter)
        )
        .map((o) => o.tehsil)
    )
  );
  const filteredOfficials = officials.filter(
    (o) =>
      (stateFilter === 'ALL' || o.state === stateFilter) &&
      (!districtFilter || o.district === districtFilter) &&
      (!tehsilFilter || o.tehsil === tehsilFilter)
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Portal
            </Link>
            <h1 className="text-lg font-bold text-slate-900">
              District Data-Management Admin
            </h1>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
        {statusBanner && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" /> {statusBanner}
          </div>
        )}

        {/* 4 Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['officials', 'Officials Directory', Users],
              ['import', 'Bulk Import (CSV / GeoJSON)', Upload],
              ['records', 'Ownership & Legal Editor', FilePlus2],
              ['requests', `Report Requests (${requests.length})`, ClipboardList],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                tab === key
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>

        {/* Tab 1: Officials Directory */}
        {tab === 'officials' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Local Officials ({filteredOfficials.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={stateFilter}
                    onChange={(e) => {
                      setStateFilter(e.target.value as 'ALL' | 'MP' | 'UP');
                      setDistrictFilter('');
                      setTehsilFilter('');
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  >
                    <option value="ALL">All States (MP &amp; UP)</option>
                    <option value="MP">Madhya Pradesh (MP)</option>
                    <option value="UP">Uttar Pradesh (UP)</option>
                  </select>
                  <select
                    value={districtFilter}
                    onChange={(e) => {
                      setDistrictFilter(e.target.value);
                      setTehsilFilter('');
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  >
                    <option value="">All Districts</option>
                    {uniqueDistricts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <select
                    value={tehsilFilter}
                    onChange={(e) => setTehsilFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  >
                    <option value="">All Tehsils / Zones</option>
                    {uniqueTehsils.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2">State</th>
                      <th className="py-2">District</th>
                      <th className="py-2">Area</th>
                      <th className="py-2">Role</th>
                      <th className="py-2">Name</th>
                      <th className="py-2">Phone</th>
                      <th className="py-2">Verified</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOfficials.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5 font-semibold text-slate-700">{o.state}</td>
                        <td className="py-2.5 text-slate-600">{o.district}</td>
                        <td className="py-2.5 font-medium text-slate-800">{o.area_name}</td>
                        <td className="py-2.5 text-slate-600">{o.role}</td>
                        <td className="py-2.5">
                          {editingId === o.id ? (
                            <input
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                          ) : (
                            o.name
                          )}
                        </td>
                        <td className="py-2.5">
                          {editingId === o.id ? (
                            <input
                              value={editPhone}
                              onChange={(e) => setEditPhone(e.target.value)}
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                          ) : (
                            o.official_phone
                          )}
                        </td>
                        <td className="py-2.5 text-slate-500">{o.last_verified_at}</td>
                        <td className="py-2.5">
                          {editingId === o.id ? (
                            <button
                              type="button"
                              onClick={() => saveOfficial(o.id)}
                              className="rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white"
                            >
                              Save
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(o.id);
                                setEditName(o.name);
                                setEditPhone(o.official_phone);
                              }}
                              className="font-semibold text-blue-700 hover:underline"
                            >
                              Edit
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                User-Submitted &quot;Report Transfer&quot; Tickets ({tickets.length})
              </h3>
              {tickets.length === 0 ? (
                <div className="text-xs text-slate-500">No transfer tickets yet.</div>
              ) : (
                <div className="space-y-2">
                  {tickets.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                    >
                      <span className="font-semibold">{t.area_name}</span> ({t.role}) • Current:{' '}
                      {t.current_name} → Suggested: <strong>{t.suggested_name}</strong> (
                      {t.suggested_phone}) — {t.note}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Bulk Import */}
        {tab === 'import' && (
          <form
            onSubmit={handleImport}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-sm font-bold text-slate-900">
              Bulk Import (CSV / GeoJSON)
            </h2>
            <select
              value={importType}
              onChange={(e) => setImportType(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium"
            >
              <option value="csv_parcels">CSV: Parcels</option>
              <option value="csv_jurisdictions">CSV: Villages / Wards (Jurisdictions)</option>
              <option value="csv_officials">CSV: Local Officials</option>
              <option value="geojson_plan">GeoJSON: T&amp;CP Master Plan / Proposed Road</option>
            </select>

            <textarea
              required
              rows={8}
              value={importContent}
              onChange={(e) => setImportContent(e.target.value)}
              placeholder="Paste CSV (with header row) or GeoJSON Feature/FeatureCollection here..."
              className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
            />

            <button
              type="submit"
              className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Run Import
            </button>
          </form>
        )}

        {/* Tab 3: Ownership & Legal Editor */}
        {tab === 'records' && (
          <form
            onSubmit={handleAddRecord}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-sm font-bold text-slate-900">
              Add Ownership / Legal Record (Auto-enables Deep Index)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                required
                value={selectedParcelId}
                onChange={(e) => setSelectedParcelId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="">Select Parcel</option>
                {parcels.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.state}] {p.district} • {p.area_name} • {p.khasra_or_plot_no} ({p.ulpin})
                  </option>
                ))}
              </select>

              <select
                value={recordKind}
                onChange={(e) => setRecordKind(e.target.value as 'ownership' | 'legal')}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="ownership">Ownership Timeline Entry</option>
                <option value="legal">Legal / RCMS Dispute Record</option>
              </select>
            </div>

            {recordKind === 'ownership' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  placeholder="Owner Name"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="Sale">Sale</option>
                  <option value="Inheritance">Inheritance</option>
                  <option value="Partition">Partition</option>
                  <option value="Diversion">Diversion</option>
                  <option value="Bank Lien">Bank Lien</option>
                </select>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  required
                  placeholder="Case No."
                  value={caseNo}
                  onChange={(e) => setCaseNo(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <select
                  value={legalForum}
                  onChange={(e) => setLegalForum(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="RCMS Revenue Court">RCMS Revenue Court</option>
                  <option value="Civil Court">Civil Court</option>
                  <option value="RERA">RERA</option>
                  <option value="Bank Encumbrance">Bank Encumbrance</option>
                </select>
                <select
                  value={legalStatus}
                  onChange={(e) => setLegalStatus(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="Pending">Pending</option>
                  <option value="Stay Order">Stay Order</option>
                  <option value="Disposed">Disposed</option>
                  <option value="Clear">Clear</option>
                </select>
              </div>
            )}

            <input
              required
              placeholder="Summary / Remarks"
              value={recordSummary}
              onChange={(e) => setRecordSummary(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />

            <button
              type="submit"
              className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Save Record
            </button>
          </form>
        )}

        {/* Tab 4: Report Requests */}
        {tab === 'requests' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Incoming Verified Title Report Requests ({requests.length})
            </h2>
            {requests.length === 0 ? (
              <div className="text-xs text-slate-500">No requests submitted yet.</div>
            ) : (
              <div className="space-y-2">
                {requests.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <div className="font-semibold text-slate-900">
                      {r.area_name} • Khasra {r.khasra_or_plot_no} ({r.ulpin})
                    </div>
                    <div className="text-slate-600">
                      Requester: {r.requester_name} ({r.requester_phone}) — {r.note || 'No note'}
                    </div>
                    <div className="text-[11px] text-slate-400">{r.created_at}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
