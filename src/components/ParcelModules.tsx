'use client';

import { useEffect, useState } from 'react';
import {
  Plus,
  Minus,
  FileText,
  Scale,
  Users,
  Compass,
  Building2,
  IndianRupee,
  AlertTriangle,
  ShieldCheck,
  Phone,
  Upload,
  ExternalLink,
  Car,
  GraduationCap,
  HeartPulse,
  ShoppingBag,
  Zap,
  TrainFront,
  CheckCircle2,
  Landmark,
} from 'lucide-react';
import type { MapFacilityPin, MapPlanOverlay } from './ParcelMap';
import { useLanguage } from '@/context/LanguageContext';

interface OwnershipData {
  parcel_id: number;
  is_deep_indexed: boolean;
  chain_summary: {
    span_years: number;
    has_mother_deed: boolean;
    deed_count: number;
    has_continuity_gap: boolean;
  };
  live_revenue_match: {
    live_revenue_owner: string | null;
    latest_sale_deed_buyer: string | null;
    mutation_status: 'Matched' | 'Pending' | 'Mismatch';
    revenue_record_ref: string | null;
    revenue_last_checked: string | null;
  };
  timeline: Array<{
    id: number;
    owner_name: string;
    seller_name: string | null;
    deed_type: string;
    deed_registration_no: string | null;
    sro_name: string | null;
    consideration_amount_inr: number | null;
    event_date: string;
    remarks: string;
    is_gap_flagged: boolean;
  }>;
}

interface LegalData {
  parcel_id: number;
  overall_risk: 'Clear' | 'Attention' | 'High Risk';
  gpa_check: {
    has_gpa: boolean;
    gpa_holder_name: string | null;
    principal_name: string | null;
    is_registered: boolean;
    registration_no: string | null;
    principal_alive_verified: boolean;
    risk_note: string | null;
  } | null;
  litigation_cases: Array<{
    id: number;
    forum: string;
    case_no: string;
    section_label: string;
    status: string;
    summary: string;
  }>;
  transfer_restrictions: Array<{
    id: number;
    restriction_type: string;
    statute_ref: string;
    permission_authority: string;
    severity: string;
    notes: string;
  }>;
  disclaimer: string;
}

interface FuturePlansData {
  parcel_id: number;
  master_plan_zoning: {
    master_plan_zone: string | null;
    permissible_far: string | null;
    max_ground_coverage_pct: number | null;
  };
  diversion_clu: {
    diversion_status: string;
    diversion_order_no: string | null;
    diversion_date: string | null;
    diversion_authority: string | null;
  };
  intersecting_plans: Array<
    MapPlanOverlay & {
      authority: string;
      status: string;
      details: string;
      source_pdf_url: string;
      setback_meters: number | null;
      gazette_ref: string | null;
      distance_km: number;
    }
  >;
  nearby_plans: Array<
    MapPlanOverlay & {
      authority: string;
      status: string;
      details: string;
      source_pdf_url: string;
      distance_km: number;
    }
  >;
  plans: MapPlanOverlay[];
}

interface CostsData {
  parcel_id: number;
  state: 'MP' | 'UP';
  area_sqm: number;
  circle_rate_per_sqm: number;
  circle_rate_per_sqft: number;
  estimated_circle_value_inr: number;
  pending_tax_dues_inr: number;
  diversion_status: string;
  rules: {
    stamp_duty_pct?: number;
    stamp_duty_pct_male?: number;
    stamp_duty_pct_female_upto_1cr?: number;
    stamp_duty_pct_joint?: number;
    registration_fee_pct: number;
    diversion_fee_pct: number;
    demarcation_estimate_inr: number;
  };
  tds_threshold_inr: number;
  tds_rate_pct: number;
}

interface OfficialsData {
  parcel_id: number;
  sro_office_name: string | null;
  officials: Array<{
    id: number;
    role: string;
    name: string;
    official_phone: string;
    office_address: string;
    last_verified_at: string;
  }>;
}

interface FacilitiesData {
  parcel_id: number;
  within_1km: MapFacilityPin[];
  within_3km: MapFacilityPin[];
  within_5km: MapFacilityPin[];
}

interface ParcelModulesProps {
  parcelId: number;
  state?: 'MP' | 'UP';
  onPlansLoaded: (plans: MapPlanOverlay[]) => void;
  onFacilitiesLoaded: (facilities: MapFacilityPin[]) => void;
}

type ModuleKey =
  | 'ownership'
  | 'legal'
  | 'future-plans'
  | 'costs'
  | 'officials'
  | 'facilities';

function SkeletonLoader() {
  return (
    <div className="animate-pulse space-y-3 py-2">
      <div className="h-4 w-2/3 rounded bg-slate-200" />
      <div className="h-16 w-full rounded-lg bg-slate-100" />
      <div className="h-16 w-full rounded-lg bg-slate-100" />
    </div>
  );
}

function FacilityIcon({ category }: { category: string }) {
  switch (category) {
    case 'Highway':
      return <Car className="h-4 w-4 text-slate-600" />;
    case 'School':
      return <GraduationCap className="h-4 w-4 text-blue-600" />;
    case 'Hospital':
      return <HeartPulse className="h-4 w-4 text-rose-600" />;
    case 'Market':
      return <ShoppingBag className="h-4 w-4 text-amber-600" />;
    case 'Utility':
      return <Zap className="h-4 w-4 text-yellow-600" />;
    default:
      return <TrainFront className="h-4 w-4 text-emerald-600" />;
  }
}

export default function ParcelModules({
  parcelId,
  onPlansLoaded,
  onFacilitiesLoaded,
}: ParcelModulesProps) {
  const { t } = useLanguage();

  const [open, setOpen] = useState<Record<ModuleKey, boolean>>({
    ownership: false,
    legal: false,
    'future-plans': false,
    costs: false,
    officials: false,
    facilities: false,
  });

  const [loading, setLoading] = useState<Record<ModuleKey, boolean>>({
    ownership: false,
    legal: false,
    'future-plans': false,
    costs: false,
    officials: false,
    facilities: false,
  });

  const [ownershipCache, setOwnershipCache] = useState<Record<number, OwnershipData>>({});
  const [legalCache, setLegalCache] = useState<Record<number, LegalData>>({});
  const [plansCache, setPlansCache] = useState<Record<number, FuturePlansData>>({});
  const [costsCache, setCostsCache] = useState<Record<number, CostsData>>({});
  const [officialsCache, setOfficialsCache] = useState<Record<number, OfficialsData>>({});
  const [facilitiesCache, setFacilitiesCache] = useState<Record<number, FacilitiesData>>({});

  // Interactive cost calculator state
  const [dealPrice, setDealPrice] = useState<string>('');
  const [upBuyerType, setUpBuyerType] = useState<'Male' | 'Female' | 'Joint'>('Male');

  // Fallback modal & PDF state
  const [showReportModal, setShowReportModal] = useState(false);
  const [reqName, setReqName] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqNote, setReqNote] = useState('');
  const [reqStatus, setReqStatus] = useState('');
  const [pdfParsing, setPdfParsing] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [pdfResult, setPdfResult] = useState<{
    filename: string;
    pages: number;
    detected_khasra_numbers: string[];
    detected_owner_lines: string[];
    area_mentions: string[];
    mortgage_or_lien_flags: string[];
    mutation_mentions: string[];
    preview_excerpt: string;
    disclaimer: string;
  } | null>(null);

  // Official update modal state
  const [editingOfficialId, setEditingOfficialId] = useState<number | null>(null);
  const [sugName, setSugName] = useState('');
  const [sugPhone, setSugPhone] = useState('');
  const [sugNote, setSugNote] = useState('');
  const [officialMsg, setOfficialMsg] = useState('');

  // Facilities radius tab
  const [radiusTab, setRadiusTab] = useState<'all' | '1km' | '3km' | '5km'>('all');

  useEffect(() => {
    setOpen({
      ownership: false,
      legal: false,
      'future-plans': false,
      costs: false,
      officials: false,
      facilities: false,
    });
    setShowReportModal(false);
    setEditingOfficialId(null);
    setReqStatus('');
    setOfficialMsg('');
    setPdfResult(null);
    setPdfError('');
    setDealPrice('');
  }, [parcelId]);

  async function toggleCard(key: ModuleKey) {
    const nextOpen = !open[key];
    setOpen((prev) => ({ ...prev, [key]: nextOpen }));
    if (!nextOpen) return;

    if (key === 'ownership' && !ownershipCache[parcelId]) {
      setLoading((p) => ({ ...p, ownership: true }));
      const data = (await fetch(`/api/parcel/${parcelId}/ownership`).then((r) =>
        r.json()
      )) as OwnershipData;
      setOwnershipCache((c) => ({ ...c, [parcelId]: data }));
      setLoading((p) => ({ ...p, ownership: false }));
    } else if (key === 'legal' && !legalCache[parcelId]) {
      setLoading((p) => ({ ...p, legal: true }));
      const data = (await fetch(`/api/parcel/${parcelId}/legal`).then((r) =>
        r.json()
      )) as LegalData;
      setLegalCache((c) => ({ ...c, [parcelId]: data }));
      setLoading((p) => ({ ...p, legal: false }));
    } else if (key === 'future-plans') {
      if (!plansCache[parcelId]) {
        setLoading((p) => ({ ...p, 'future-plans': true }));
        const data = (await fetch(`/api/parcel/${parcelId}/future-plans`).then((r) =>
          r.json()
        )) as FuturePlansData;
        setPlansCache((c) => ({ ...c, [parcelId]: data }));
        onPlansLoaded(data.plans ?? []);
        setLoading((p) => ({ ...p, 'future-plans': false }));
      } else {
        onPlansLoaded(plansCache[parcelId].plans ?? []);
      }
    } else if (key === 'costs' && !costsCache[parcelId]) {
      setLoading((p) => ({ ...p, costs: true }));
      const data = (await fetch(`/api/parcel/${parcelId}/costs`).then((r) =>
        r.json()
      )) as CostsData;
      setCostsCache((c) => ({ ...c, [parcelId]: data }));
      setDealPrice(String(data.estimated_circle_value_inr || 0));
      setLoading((p) => ({ ...p, costs: false }));
    } else if (key === 'officials' && !officialsCache[parcelId]) {
      setLoading((p) => ({ ...p, officials: true }));
      const data = (await fetch(`/api/parcel/${parcelId}/officials`).then((r) =>
        r.json()
      )) as OfficialsData;
      setOfficialsCache((c) => ({ ...c, [parcelId]: data }));
      setLoading((p) => ({ ...p, officials: false }));
    } else if (key === 'facilities') {
      if (!facilitiesCache[parcelId]) {
        setLoading((p) => ({ ...p, facilities: true }));
        const data = (await fetch(`/api/parcel/${parcelId}/facilities`).then((r) =>
          r.json()
        )) as FacilitiesData;
        setFacilitiesCache((c) => ({ ...c, [parcelId]: data }));
        onFacilitiesLoaded([
          ...(data.within_1km ?? []),
          ...(data.within_3km ?? []),
          ...(data.within_5km ?? []),
        ]);
        setLoading((p) => ({ ...p, facilities: false }));
      } else {
        const cached = facilitiesCache[parcelId];
        onFacilitiesLoaded([
          ...(cached.within_1km ?? []),
          ...(cached.within_3km ?? []),
          ...(cached.within_5km ?? []),
        ]);
      }
    }
  }

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfParsing(true);
    setPdfError('');
    setPdfResult(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(`/api/parcel/${parcelId}/parse-pdf`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) setPdfError(data.error || 'Failed to parse PDF');
      else setPdfResult(data);
    } catch {
      setPdfError('Network error while scanning PDF');
    } finally {
      setPdfParsing(false);
    }
  }

  async function submitReportRequest(e: React.FormEvent) {
    e.preventDefault();
    setReqStatus('Submitting...');
    const res = await fetch(`/api/parcel/${parcelId}/request-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requester_name: reqName,
        requester_phone: reqPhone,
        note: reqNote,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setReqStatus(`Request #${d.id} submitted.`);
      setReqName('');
      setReqPhone('');
      setReqNote('');
    } else {
      setReqStatus(d.error || 'Failed to submit');
    }
  }

  async function submitOfficialUpdate(e: React.FormEvent, officialId: number) {
    e.preventDefault();
    setOfficialMsg('Saving...');
    const res = await fetch(`/api/officials/${officialId}/report-update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        suggested_name: sugName,
        suggested_phone: sugPhone,
        note: sugNote,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setOfficialMsg(`Update #${d.id} recorded.`);
      setEditingOfficialId(null);
      setSugName('');
      setSugPhone('');
      setSugNote('');
    } else {
      setOfficialMsg(d.error || 'Failed to submit update');
    }
  }

  const ownership = ownershipCache[parcelId];
  const legal = legalCache[parcelId];
  const plans = plansCache[parcelId];
  const costs = costsCache[parcelId];
  const officials = officialsCache[parcelId];
  const facilities = facilitiesCache[parcelId];

  const filteredFacilities = facilities
    ? radiusTab === '1km'
      ? facilities.within_1km
      : radiusTab === '3km'
      ? facilities.within_3km
      : radiusTab === '5km'
      ? facilities.within_5km
      : [
          ...facilities.within_1km,
          ...facilities.within_3km,
          ...facilities.within_5km,
        ]
    : [];

  // Cost calculator math
  const numericDeal = Number(dealPrice) || 0;
  const taxableValue = costs ? Math.max(numericDeal, costs.estimated_circle_value_inr) : 0;
  const stampPct = costs
    ? costs.state === 'MP'
      ? costs.rules.stamp_duty_pct ?? 7.5
      : upBuyerType === 'Female'
      ? taxableValue <= 10000000
        ? costs.rules.stamp_duty_pct_female_upto_1cr ?? 6.0
        : 7.0
      : upBuyerType === 'Joint'
      ? costs.rules.stamp_duty_pct_joint ?? 6.5
      : costs.rules.stamp_duty_pct_male ?? 7.0
    : 0;
  const regPct = costs?.rules.registration_fee_pct ?? 1.0;
  const stampAmount = Math.round((taxableValue * stampPct) / 100);
  const regAmount = Math.round((taxableValue * regPct) / 100);
  const showTdsAlert = costs ? taxableValue >= costs.tds_threshold_inr : false;

  return (
    <div className="space-y-3">
      {/* 1. Ownership & Mutation */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => toggleCard('ownership')}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <span className="flex items-center gap-3 font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <FileText className="h-4 w-4" />
            </span>
            {t('cardOwnership')}
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-700">
            {open.ownership ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </span>
        </button>

        {open.ownership && (
          <div className="border-t border-slate-100 px-5 py-4 text-sm">
            {loading.ownership || !ownership ? (
              <SkeletonLoader />
            ) : (
              <div className="space-y-4">
                {/* Live Revenue & Mutation Match */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      {t('liveRevenueMatch')}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        ownership.live_revenue_match.mutation_status === 'Matched'
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                          : ownership.live_revenue_match.mutation_status === 'Pending'
                          ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                          : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                      }`}
                    >
                      {ownership.live_revenue_match.mutation_status === 'Matched'
                        ? t('matched')
                        : ownership.live_revenue_match.mutation_status === 'Pending'
                        ? t('pending')
                        : t('mismatch')}
                    </span>
                  </div>
                  <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                    <div>
                      <span className="text-slate-500">{t('liveOwner')}: </span>
                      <span className="font-semibold text-slate-900">
                        {ownership.live_revenue_match.live_revenue_owner || 'N/A'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">{t('latestDeedBuyer')}: </span>
                      <span className="font-semibold text-slate-900">
                        {ownership.live_revenue_match.latest_sale_deed_buyer || 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 30-Year Title Chain */}
                {ownership.timeline.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      {t('titleChainTitle')} ({ownership.chain_summary.span_years} yrs)
                    </div>
                    <div className="relative space-y-3 border-l-2 border-slate-200 pl-4">
                      {ownership.timeline.map((item) => (
                        <div key={item.id} className="relative">
                          <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-blue-600 ring-4 ring-white" />
                          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900">
                                {item.seller_name
                                  ? `${item.seller_name} -> ${item.owner_name}`
                                  : item.owner_name}
                              </span>
                              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                                {item.deed_type} • {item.event_date}
                              </span>
                            </div>
                            <div className="mt-1 text-xs text-slate-500">
                              Reg: {item.deed_registration_no || 'N/A'} • {item.sro_name || 'SRO'}
                            </div>
                            <p className="mt-1 text-xs text-slate-600">{item.remarks}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Fallback PDF Scan & Report Request */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-blue-400">
                      <Upload className="h-4 w-4 text-blue-700" />
                      <span>
                        {pdfParsing
                          ? 'Scanning PDF...'
                          : 'Upload B-1 / Registry PDF for Instant Scan'}
                      </span>
                      <input
                        type="file"
                        accept="application/pdf"
                        onChange={handlePdfUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowReportModal((v) => !v)}
                      className="rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Request Verified Title Report
                    </button>
                  </div>
                  {pdfError && (
                    <div className="mt-2 text-xs text-rose-700">{pdfError}</div>
                  )}
                  {pdfResult && (
                    <div className="mt-3 rounded-xl border border-blue-200 bg-white p-3 text-xs">
                      <div className="font-semibold text-slate-900">
                        {pdfResult.filename} ({pdfResult.pages} pages)
                      </div>
                      <div className="mt-1 text-slate-600">
                        Khasra: {pdfResult.detected_khasra_numbers.join(', ') || 'None'}
                      </div>
                      <div className="mt-1 text-[11px] text-amber-800">
                        {pdfResult.disclaimer}
                      </div>
                    </div>
                  )}
                  {showReportModal && (
                    <form onSubmit={submitReportRequest} className="mt-3 space-y-2 border-t pt-3">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          required
                          placeholder="Full Name"
                          value={reqName}
                          onChange={(e) => setReqName(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        />
                        <input
                          required
                          placeholder="Mobile Number"
                          value={reqPhone}
                          onChange={(e) => setReqPhone(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        />
                      </div>
                      <input
                        placeholder="Note"
                        value={reqNote}
                        onChange={(e) => setReqNote(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Submit
                      </button>
                      {reqStatus && (
                        <div className="text-xs text-emerald-700">{reqStatus}</div>
                      )}
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Legal & Restrictions */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => toggleCard('legal')}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <span className="flex items-center gap-3 font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Scale className="h-4 w-4" />
            </span>
            {t('cardLegal')}
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-700">
            {open.legal ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </span>
        </button>

        {open.legal && (
          <div className="border-t border-slate-100 px-5 py-4 text-sm">
            {loading.legal || !legal ? (
              <SkeletonLoader />
            ) : (
              <div className="space-y-3">
                <div
                  className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-xs font-semibold ${
                    legal.overall_risk === 'Clear'
                      ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                      : legal.overall_risk === 'Attention'
                      ? 'bg-amber-50 text-amber-900 ring-1 ring-amber-200'
                      : 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" />
                    {legal.overall_risk === 'Clear'
                      ? t('clear')
                      : legal.overall_risk === 'Attention'
                      ? t('attention')
                      : t('highRisk')}
                  </span>
                </div>

                {/* Transfer Restrictions */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <div className="font-bold uppercase tracking-wider text-slate-700">
                    {t('transferRestrictions')}
                  </div>
                  {legal.transfer_restrictions.every((r) => r.restriction_type === 'None') ? (
                    <div className="mt-1 font-medium text-emerald-700">{t('noTransferBar')}</div>
                  ) : (
                    legal.transfer_restrictions.map((r) => (
                      <div key={r.id} className="mt-1.5 text-rose-800">
                        <span className="font-semibold">{r.statute_ref}</span> ({r.restriction_type})
                        : {r.notes}
                      </div>
                    ))
                  )}
                </div>

                {/* GPA Check */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <div className="font-bold uppercase tracking-wider text-slate-700">
                    {t('gpaCheck')}
                  </div>
                  {!legal.gpa_check || !legal.gpa_check.has_gpa ? (
                    <div className="mt-1 font-medium text-emerald-700">{t('noGpa')}</div>
                  ) : (
                    <div className="mt-1.5 text-amber-900">
                      <div>
                        Holder: <strong>{legal.gpa_check.gpa_holder_name}</strong> (Reg:{' '}
                        {legal.gpa_check.registration_no || 'Unregistered'})
                      </div>
                      <div>
                        Principal Alive Verified:{' '}
                        <strong>{legal.gpa_check.principal_alive_verified ? 'Yes' : 'Pending'}</strong>
                      </div>
                      <div className="mt-0.5 text-rose-700">{legal.gpa_check.risk_note}</div>
                    </div>
                  )}
                </div>

                {/* Litigation */}
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    {t('litigationTitle')} ({legal.litigation_cases.length})
                  </div>
                  {legal.litigation_cases.map((r) => (
                    <div key={r.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">
                          {r.forum} • {r.case_no}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 font-semibold ring-1 ring-slate-200">
                          {r.status}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700">{r.summary}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl bg-slate-100 p-3 text-[11px] text-slate-600">
                  {legal.disclaimer}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Zoning & Plans */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => toggleCard('future-plans')}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <span className="flex items-center gap-3 font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Compass className="h-4 w-4" />
            </span>
            {t('cardZoning')}
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-700">
            {open['future-plans'] ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </span>
        </button>

        {open['future-plans'] && (
          <div className="border-t border-slate-100 px-5 py-4 text-sm">
            {loading['future-plans'] || !plans ? (
              <SkeletonLoader />
            ) : (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <div className="font-bold uppercase tracking-wider text-slate-700">
                      {t('masterPlanFar')}
                    </div>
                    <div className="mt-1 font-semibold text-slate-900">
                      {plans.master_plan_zoning.master_plan_zone || 'N/A'}
                    </div>
                    <div className="mt-1 text-slate-600">
                      FAR: {plans.master_plan_zoning.permissible_far || 'N/A'} • Ground Coverage:{' '}
                      {plans.master_plan_zoning.max_ground_coverage_pct ?? 'N/A'}%
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <div className="font-bold uppercase tracking-wider text-slate-700">
                      {t('diversionClu')}
                    </div>
                    <div className="mt-1 font-semibold text-slate-900">
                      {plans.diversion_clu.diversion_status === 'Diverted'
                        ? t('diverted')
                        : plans.diversion_clu.diversion_status === 'Agricultural'
                        ? t('agricultural')
                        : plans.diversion_clu.diversion_status}
                    </div>
                    {plans.diversion_clu.diversion_order_no && (
                      <div className="mt-1 text-slate-600">
                        Order: {plans.diversion_clu.diversion_order_no} (
                        {plans.diversion_clu.diversion_authority})
                      </div>
                    )}
                  </div>
                </div>

                {plans.intersecting_plans.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-rose-700">
                      {t('acquisitionSetbacks')} ({plans.intersecting_plans.length})
                    </div>
                    {plans.intersecting_plans.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{p.project_name}</span>
                          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-bold text-rose-800">
                            {p.category}
                            {p.setback_meters ? ` • Setback ${p.setback_meters}m` : ''}
                          </span>
                        </div>
                        {p.gazette_ref && (
                          <div className="mt-1 font-mono text-[11px] text-rose-800">
                            Gazette: {p.gazette_ref}
                          </div>
                        )}
                        <p className="mt-1 text-slate-700">{p.details}</p>
                        <a
                          href={p.source_pdf_url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1.5 inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                        >
                          Source PDF <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {t('nearbyProjects')} ({plans.nearby_plans.length})
                  </div>
                  {plans.nearby_plans.map((p) => (
                    <div key={p.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                      <div className="flex justify-between font-semibold text-slate-900">
                        <span>{p.project_name}</span>
                        <span>{p.distance_km} km</span>
                      </div>
                      <p className="mt-1 text-slate-600">{p.details}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Costs & Taxes */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => toggleCard('costs')}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <span className="flex items-center gap-3 font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <IndianRupee className="h-4 w-4" />
            </span>
            {t('cardCosts')}
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-700">
            {open.costs ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </span>
        </button>

        {open.costs && (
          <div className="border-t border-slate-100 px-5 py-4 text-sm">
            {loading.costs || !costs ? (
              <SkeletonLoader />
            ) : (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <div className="text-slate-500">{t('circleRate')}</div>
                    <div className="mt-1 text-base font-bold text-slate-900">
                      ₹{costs.circle_rate_per_sqm.toLocaleString('en-IN')} / sq.m
                    </div>
                    <div className="text-slate-500">
                      (₹{costs.circle_rate_per_sqft.toLocaleString('en-IN')} / sq.ft)
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <div className="text-slate-500">{t('circleValue')}</div>
                    <div className="mt-1 text-base font-bold text-slate-900">
                      ₹{costs.estimated_circle_value_inr.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div className="mb-3 font-bold uppercase tracking-wider text-slate-700">
                    {t('dealCalculator')}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-medium text-slate-600">
                        {t('askingPrice')}
                      </label>
                      <input
                        type="number"
                        value={dealPrice}
                        onChange={(e) => setDealPrice(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                      />
                    </div>
                    {costs.state === 'UP' && (
                      <div>
                        <label className="mb-1 block font-medium text-slate-600">
                          {t('buyerType')}
                        </label>
                        <select
                          value={upBuyerType}
                          onChange={(e) =>
                            setUpBuyerType(e.target.value as 'Male' | 'Female' | 'Joint')
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                        >
                          <option value="Male">Male (7.0%)</option>
                          <option value="Female">Female (6.0% up to ₹1 Cr)</option>
                          <option value="Joint">Joint (6.5%)</option>
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 grid gap-2 border-t border-slate-200 pt-3 sm:grid-cols-2">
                    <div>
                      {t('stampDuty')} ({stampPct}%):{' '}
                      <strong>₹{stampAmount.toLocaleString('en-IN')}</strong>
                    </div>
                    <div>
                      {t('registrationFee')} ({regPct}%):{' '}
                      <strong>₹{regAmount.toLocaleString('en-IN')}</strong>
                    </div>
                    <div>
                      {t('pendingTaxDues')}:{' '}
                      <strong>₹{costs.pending_tax_dues_inr.toLocaleString('en-IN')}</strong>
                    </div>
                    <div>
                      {t('demarcationEst')}:{' '}
                      <strong>
                        ₹{costs.rules.demarcation_estimate_inr.toLocaleString('en-IN')}
                      </strong>
                    </div>
                    {costs.diversion_status === 'Agricultural' && (
                      <div>
                        {t('estDiversionFee')} ({costs.rules.diversion_fee_pct}%):{' '}
                        <strong>
                          ₹
                          {Math.round(
                            (costs.estimated_circle_value_inr * costs.rules.diversion_fee_pct) /
                              100
                          ).toLocaleString('en-IN')}
                        </strong>
                      </div>
                    )}
                  </div>

                  {showTdsAlert && (
                    <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 font-semibold text-amber-900">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>{t('tdsAlert')}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. Local Officials */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => toggleCard('officials')}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <span className="flex items-center gap-3 font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Users className="h-4 w-4" />
            </span>
            {t('cardOfficials')}
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-700">
            {open.officials ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </span>
        </button>

        {open.officials && (
          <div className="border-t border-slate-100 px-5 py-4 text-sm">
            {loading.officials || !officials ? (
              <SkeletonLoader />
            ) : (
              <div className="space-y-3">
                {officials.sro_office_name && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs">
                    <Landmark className="h-4 w-4 text-blue-700" />
                    <div>
                      <div className="font-bold text-blue-900">{t('sroTitle')}</div>
                      <div className="text-blue-800">{officials.sro_office_name}</div>
                    </div>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  {officials.officials.map((off) => (
                    <div key={off.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                        {off.role}
                      </div>
                      <div className="mt-0.5 font-semibold text-slate-900">{off.name}</div>
                      <a
                        href={`tel:${off.official_phone}`}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                      >
                        <Phone className="h-3 w-3" /> {off.official_phone}
                      </a>
                      <div className="mt-1 text-xs text-slate-500">{off.office_address}</div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                        <span>Verified: {off.last_verified_at}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingOfficialId(editingOfficialId === off.id ? null : off.id)
                          }
                          className="font-medium text-blue-700 hover:underline"
                        >
                          {t('reportOutdated')}
                        </button>
                      </div>
                      {editingOfficialId === off.id && (
                        <form
                          onSubmit={(e) => submitOfficialUpdate(e, off.id)}
                          className="mt-2 space-y-2 border-t pt-2"
                        >
                          <input
                            required
                            placeholder="New Name"
                            value={sugName}
                            onChange={(e) => setSugName(e.target.value)}
                            className="w-full rounded border px-2 py-1 text-xs"
                          />
                          <input
                            required
                            placeholder="New Phone"
                            value={sugPhone}
                            onChange={(e) => setSugPhone(e.target.value)}
                            className="w-full rounded border px-2 py-1 text-xs"
                          />
                          <input
                            placeholder="Note"
                            value={sugNote}
                            onChange={(e) => setSugNote(e.target.value)}
                            className="w-full rounded border px-2 py-1 text-xs"
                          />
                          <button
                            type="submit"
                            className="rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            Submit
                          </button>
                        </form>
                      )}
                    </div>
                  ))}
                </div>
                {officialMsg && (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" /> {officialMsg}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 6. Nearby Facilities */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => toggleCard('facilities')}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <span className="flex items-center gap-3 font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Building2 className="h-4 w-4" />
            </span>
            {t('cardFacilities')}
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-700">
            {open.facilities ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </span>
        </button>

        {open.facilities && (
          <div className="border-t border-slate-100 px-5 py-4 text-sm">
            {loading.facilities || !facilities ? (
              <SkeletonLoader />
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['all', 'All'],
                      ['1km', 'Within 1 km'],
                      ['3km', '1-3 km'],
                      ['5km', '3-5 km'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setRadiusTab(key)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        radiusTab === key
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {filteredFacilities.length === 0 ? (
                  <div className="text-xs text-slate-500">No facilities in this radius.</div>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {filteredFacilities.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <FacilityIcon category={f.category} />
                          <div>
                            <div className="font-semibold text-slate-800">{f.name}</div>
                            <div className="text-[11px] text-slate-500">{f.category}</div>
                          </div>
                        </div>
                        <span className="font-semibold text-slate-700">{f.distance_km} km</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
