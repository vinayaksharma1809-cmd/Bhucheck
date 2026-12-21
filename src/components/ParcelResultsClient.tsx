'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Printer,
  Lock,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  Copy,
  MessageSquare,
  Send,
  Upload,
  Phone,
  Landmark,
  Wallet,
  Plus,
  Minus,
  Map as MapIcon,
  IndianRupee,
} from 'lucide-react';
import ParcelHeader, { type ParcelHeaderData } from '@/components/ParcelHeader';
import CadastralSketch from '@/components/CadastralSketch';
import { useLanguage } from '@/context/LanguageContext';

type TabKey = 'quick' | 'map' | 'market' | 'chat';

export default function ParcelResultsClient({ data }: { data: ParcelHeaderData }) {
  const { lang, t } = useLanguage();
  const parcelId = data.parcel.id;
  const state = data.jurisdiction.state;

  // Unlock gate state
  const [unlockStatus, setUnlockStatus] = useState<{
    loading: boolean;
    unlocked: boolean;
    balance_inr: number;
    unlock_price_inr: number;
  }>({ loading: true, unlocked: false, balance_inr: 60, unlock_price_inr: 15 });
  const [unlockError, setUnlockError] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  // Single-open vertical accordion state (all collapsed by default)
  const [openModule, setOpenModule] = useState<TabKey | null>(null);

  // Lazy-loaded tab data
  const [legalData, setLegalData] = useState<Record<string, unknown> | null>(null);
  const [ownershipData, setOwnershipData] = useState<Record<string, unknown> | null>(null);
  const [costsData, setCostsData] = useState<Record<string, unknown> | null>(null);
  const [marketData, setMarketData] = useState<Record<string, unknown> | null>(null);
  const [officialsData, setOfficialsData] = useState<Record<string, unknown> | null>(null);

  // Calculator state
  const [dealPrice, setDealPrice] = useState('');
  const [upBuyerType, setUpBuyerType] = useState<'Male' | 'Female' | 'Joint'>('Male');

  // PDF upload state
  const [pdfParsing, setPdfParsing] = useState(false);
  const [pdfResult, setPdfResult] = useState<Record<string, unknown> | null>(null);

  // Chatbot state
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'bot'; text: string }>>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    fetch(`/api/parcel/${parcelId}/status`)
      .then((r) => r.json())
      .then((d) => {
        setUnlockStatus({
          loading: false,
          unlocked: Boolean(d.unlocked),
          balance_inr: d.balance_inr ?? 60,
          unlock_price_inr: d.unlock_price_inr ?? 15,
        });
      })
      .catch(() =>
        setUnlockStatus({ loading: false, unlocked: false, balance_inr: 60, unlock_price_inr: 15 })
      );
  }, [parcelId]);

  // Fetch module data lazily when opened
  useEffect(() => {
    if (!unlockStatus.unlocked || !openModule) return;
    if (openModule === 'quick' && !legalData) {
      fetch(`/api/parcel/${parcelId}/legal`).then((r) => r.json()).then(setLegalData).catch(() => {});
    }
    if (openModule === 'map' && !ownershipData) {
      fetch(`/api/parcel/${parcelId}/ownership`).then((r) => r.json()).then(setOwnershipData).catch(() => {});
    }
    if (openModule === 'market') {
      if (!costsData) {
        fetch(`/api/parcel/${parcelId}/costs`)
          .then((r) => r.json())
          .then((d) => {
            setCostsData(d);
            setDealPrice(String(d.estimated_circle_value_inr || 0));
          })
          .catch(() => {});
      }
      if (!marketData) {
        fetch(`/api/parcel/${parcelId}/market`).then((r) => r.json()).then(setMarketData).catch(() => {});
      }
      if (!officialsData) {
        fetch(`/api/parcel/${parcelId}/officials`).then((r) => r.json()).then(setOfficialsData).catch(() => {});
      }
    }
  }, [unlockStatus.unlocked, openModule, parcelId, legalData, ownershipData, costsData, marketData, officialsData]);

  function toggleModule(key: TabKey) {
    setOpenModule((prev) => (prev === key ? null : key));
  }

  async function handleUnlock() {
    setUnlocking(true);
    setUnlockError('');
    try {
      const res = await fetch(`/api/parcel/${parcelId}/unlock`, { method: 'POST' });
      const d = await res.json();
      if (!res.ok) {
        setUnlockError(d.error || 'Failed to unlock');
      } else {
        setUnlockStatus((s) => ({ ...s, unlocked: true, balance_inr: d.balance_inr ?? s.balance_inr }));
      }
    } catch {
      setUnlockError('Network error');
    } finally {
      setUnlocking(false);
    }
  }

  async function handleAddCredits() {
    const res = await fetch('/api/wallet', { method: 'POST' });
    const d = await res.json();
    if (res.ok) {
      setUnlockStatus((s) => ({ ...s, balance_inr: d.balance_inr }));
      setUnlockError('');
    }
  }

  async function handlePdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfParsing(true);
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`/api/parcel/${parcelId}/parse-pdf`, { method: 'POST', body: form });
    const d = await res.json();
    if (res.ok) setPdfResult(d);
    setPdfParsing(false);
  }

  async function askBot(qText: string) {
    if (!qText.trim()) return;
    setChatMessages((m) => [...m, { role: 'user', text: qText }]);
    setChatInput('');
    setChatLoading(true);
    try {
      const res = await fetch(`/api/parcel/${parcelId}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: qText, lang }),
      });
      const d = await res.json();
      setChatMessages((m) => [...m, { role: 'bot', text: d.answer || 'No answer available.' }]);
    } finally {
      setChatLoading(false);
    }
  }

  const acres = (data.parcel.area_sqm / 4046.86).toFixed(2);
  const maskedUlpin = `${data.parcel.ulpin.slice(0, 4)}••••••${data.parcel.ulpin.slice(-4)}`;

  if (unlockStatus.loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center text-sm text-slate-500">
        Checking report status...
      </div>
    );
  }

  // LOCKED PREVIEW GATE
  if (!unlockStatus.unlocked) {
    return (
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:px-6">
        <div className="no-print">
          <Link
            href={`/search?state=${state}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('searchAnotherPlot')}
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" /> {t('recordFound')}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              <ShieldCheck className="h-3.5 w-3.5" /> {t('sourceVerified')}
            </span>
          </div>

          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
            Survey / Plot {data.parcel.khasra_or_plot_no}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {data.jurisdiction.area_name}, Tehsil {data.jurisdiction.tehsil},{' '}
            {data.jurisdiction.district}, {state}
          </p>
          <div className="mt-2 font-mono text-xs text-slate-500">
            ULPIN: {maskedUlpin}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              t('tabQuickCheck'),
              t('tabPlotsOwners'),
              t('tabMarketRates'),
              t('tabQuestions'),
            ].map((label) => (
              <div
                key={label}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500"
              >
                <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate">{label}</span>
              </div>
            ))}
          </div>

          {unlockError && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
              {unlockError}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Wallet className="h-4 w-4 text-amber-600" />
              <span>
                Wallet Balance: <strong>₹{unlockStatus.balance_inr}</strong>
              </span>
              <button
                type="button"
                onClick={handleAddCredits}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
              >
                {t('addCredits')}
              </button>
            </div>

            <button
              type="button"
              onClick={handleUnlock}
              disabled={unlocking}
              className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
            >
              {unlocking ? 'Unlocking...' : t('unlockTitle')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // UNLOCKED 4-TAB VIEW
  const litigationCases = (legalData?.litigation_cases as Array<Record<string, string>>) ?? [];
  const transferRestrictions = (legalData?.transfer_restrictions as Array<Record<string, string>>) ?? [];
  const gpaCheck = legalData?.gpa_check as Record<string, unknown> | null;
  const overallRisk = (legalData?.overall_risk as string) ?? 'Clear';

  const circleVal = Number(costsData?.estimated_circle_value_inr || 0);
  const numericDeal = Number(dealPrice) || 0;
  const taxableValue = Math.max(numericDeal, circleVal);
  const rules = (costsData?.rules as Record<string, number>) ?? {};
  const stampPct =
    state === 'MP'
      ? rules.stamp_duty_pct ?? 7.5
      : upBuyerType === 'Female'
      ? taxableValue <= 10000000
        ? rules.stamp_duty_pct_female_upto_1cr ?? 6.0
        : 7.0
      : upBuyerType === 'Joint'
      ? rules.stamp_duty_pct_joint ?? 6.5
      : rules.stamp_duty_pct_male ?? 7.0;
  const regPct = rules.registration_fee_pct ?? 1.0;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/search?state=${state}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('searchAnotherPlot')}
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800"
        >
          <Printer className="h-3.5 w-3.5" />
          {t('printDossier')}
        </button>
      </div>

      <ParcelHeader data={data} />

      {/* 4 Vertical Stacked + / - Accordion Cards */}
      <div className="space-y-4">
        {/* CARD 1: Quick Check & Where It Is */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => toggleModule('quick')}
            className="flex w-full items-center justify-between px-5 py-4 text-left"
          >
            <span className="flex items-center gap-3 font-semibold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <ShieldCheck className="h-4 w-4" />
              </span>
              {t('tabQuickCheck')}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-700">
              {openModule === 'quick' ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            </span>
          </button>

          {openModule === 'quick' && (
            <div className="space-y-4 border-t border-slate-100 px-5 py-4">
          <div
            className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold ${
              overallRisk === 'Clear'
                ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                : 'bg-amber-50 text-amber-900 ring-1 ring-amber-200'
            }`}
          >
            {overallRisk === 'Clear' ? (
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            )}
            <span>{overallRisk === 'Clear' ? t('noRedFlags') : t('redFlagsFound')}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Area on Map</div>
              <div className="mt-1 text-base font-bold text-slate-900">
                {data.parcel.area_sqm} sq m
              </div>
              <div className="text-xs text-slate-500">({acres} acres)</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">ULPIN (Bhu-Aadhaar)</div>
              <div className="mt-1 font-mono text-xs font-bold text-slate-900">
                {data.parcel.ulpin}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Court Cases</div>
              <div className="mt-1 text-base font-bold text-slate-900">
                {litigationCases.length === 0 ? 'None found' : `${litigationCases.length} found`}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Restricted Land</div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {data.parcel.restricted_land_status || 'No overlap found'}
              </div>
            </div>
          </div>

          {/* Legal Cases, Charges & Restrictions */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Legal Cases, Charges &amp; Restrictions</h3>
            {litigationCases.map((c, idx) => (
              <div key={idx} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="flex justify-between font-semibold">
                  <span>{c.forum} • {c.case_no}</span>
                  <span>{c.status}</span>
                </div>
                <p className="mt-1 text-slate-600">{c.summary}</p>
              </div>
            ))}
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-blue-900">
              Bank mortgages are held on CERSAI. Always verify live encumbrances on{' '}
              <strong>cersai.org.in</strong> and <strong>services.ecourts.gov.in</strong>.
            </div>
            {gpaCheck && Boolean(gpaCheck.has_gpa) && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <strong>GPA Active:</strong> {String(gpaCheck.gpa_holder_name)} (Reg:{' '}
                {String(gpaCheck.registration_no)}) • {String(gpaCheck.risk_note)}
              </div>
            )}
            {transferRestrictions.some((r) => r.restriction_type !== 'None') && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-900">
                {transferRestrictions.map((r, i) => (
                  <div key={i}>
                    <strong>{r.statute_ref}</strong> ({r.restriction_type}): {r.notes}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* The Plot & Where It Is Details Table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">The Plot &amp; Where It Is</h3>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 1500);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-3 w-3" /> {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {[
                ['Survey / Khasra No.', data.parcel.khasra_or_plot_no],
                ['Area', `${data.parcel.area_sqm} sq m (${acres} acres)`],
                ['ULPIN', data.parcel.ulpin],
                ['Land use code', data.parcel.land_use_code || 'N/A'],
                ['Land type code', data.parcel.land_type_code || 'N/A'],
                ['Plot type', data.parcel.plot_type || 'N/A'],
                ['Register ID', data.parcel.register_id || 'N/A'],
                ['On register since', data.parcel.registered_since || 'N/A'],
                ['Last read from source', `${data.parcel.last_read_at || 'N/A'} (${data.parcel.source_name || 'Bhulekh'})`],
                ['Village / Ward', `${data.jurisdiction.area_name} (LGD ${data.jurisdiction.lgd_code})`],
                ['Tehsil / District / State', `${data.jurisdiction.tehsil}, ${data.jurisdiction.district}, ${state}`],
                ['Pincode & Centre Point', `${data.parcel.pincode || 'N/A'} • ${data.parcel.center_lat.toFixed(6)}, ${data.parcel.center_lng.toFixed(6)}`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-slate-100 py-1.5">
                  <span className="text-slate-500">{k}</span>
                  <span className="font-semibold text-slate-900">{v}</span>
                </div>
              ))}
            </div>
          </div>
            </div>
          )}
        </div>

        {/* CARD 2: Plots, Owners & Area Map */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => toggleModule('map')}
            className="flex w-full items-center justify-between px-5 py-4 text-left"
          >
            <span className="flex items-center gap-3 font-semibold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <MapIcon className="h-4 w-4" />
              </span>
              {t('tabPlotsOwners')}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-700">
              {openModule === 'map' ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            </span>
          </button>

          {openModule === 'map' && (
            <div className="space-y-4 border-t border-slate-100 px-5 py-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <CadastralSketch
              khasraNo={data.parcel.khasra_or_plot_no}
              areaSqm={data.parcel.area_sqm}
              centerLat={data.parcel.center_lat}
              centerLng={data.parcel.center_lng}
              parcelGeom={data.parcel.geom_geojson}
              parcelLabel={`${data.jurisdiction.area_name} • ${data.parcel.khasra_or_plot_no}`}
              neighbouringPlots={data.parcel.neighbouring_plots ?? []}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Owners, Mutation &amp; Title Chain</h3>
            {!data.parcel.live_revenue_owner ? (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-blue-900">
                Cadastral boundary &amp; ULPIN loaded. Owner name is not published on this cadastral
                extract.
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                Live Revenue Owner: <strong>{data.parcel.live_revenue_owner}</strong> (Mutation:{' '}
                <strong>{data.parcel.mutation_status}</strong>)
              </div>
            )}

            {Array.isArray(ownershipData?.timeline) &&
              (ownershipData.timeline as Array<Record<string, string>>).length > 0 && (
                <div className="space-y-2">
                  {(ownershipData.timeline as Array<Record<string, string>>).map((item, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <div className="font-semibold text-slate-900">
                        {item.deed_type} ({item.event_date}) • {item.seller_name ? `${item.seller_name} -> ${item.owner_name}` : item.owner_name}
                      </div>
                      <div className="text-slate-500">Reg: {item.deed_registration_no}</div>
                    </div>
                  ))}
                </div>
              )}

            {(data.parcel.neighbouring_plots?.length ?? 0) > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-600">Neighbouring Plots:</span>
                {data.parcel.neighbouring_plots?.map((np) => (
                  <span key={np} className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                    {np}
                  </span>
                ))}
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 font-semibold text-slate-700 hover:border-blue-400">
              <Upload className="h-4 w-4 text-blue-700" />
              <span>{pdfParsing ? 'Scanning PDF...' : 'Upload B-1 / Khatauni / Sale Deed PDF'}</span>
              <input type="file" accept="application/pdf" onChange={handlePdfUpload} className="hidden" />
            </label>
            {pdfResult && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-slate-800">
                Parsed <strong>{String(pdfResult.filename)}</strong> ({String(pdfResult.pages)} pages)
              </div>
            )}
          </div>
            </div>
          )}
        </div>

        {/* CARD 3: Auctions, Nearby Projects & Rate Guide */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => toggleModule('market')}
            className="flex w-full items-center justify-between px-5 py-4 text-left"
          >
            <span className="flex items-center gap-3 font-semibold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                <IndianRupee className="h-4 w-4" />
              </span>
              {t('tabMarketRates')}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-700">
              {openModule === 'market' ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            </span>
          </button>

          {openModule === 'market' && (
            <div className="space-y-4 border-t border-slate-100 px-5 py-4 text-xs">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">{t('dealCalculator')}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium text-slate-600">{t('askingPrice')}</label>
                <input
                  type="number"
                  value={dealPrice}
                  onChange={(e) => setDealPrice(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold"
                />
              </div>
              {state === 'UP' && (
                <div>
                  <label className="mb-1 block font-medium text-slate-600">{t('buyerType')}</label>
                  <select
                    value={upBuyerType}
                    onChange={(e) => setUpBuyerType(e.target.value as 'Male' | 'Female' | 'Joint')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold"
                  >
                    <option value="Male">Male (7.0%)</option>
                    <option value="Female">Female (6.0% up to ₹1 Cr)</option>
                    <option value="Joint">Joint (6.5%)</option>
                  </select>
                </div>
              )}
            </div>
            <div className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-3">
              <div>Circle Value: <strong>₹{circleVal.toLocaleString('en-IN')}</strong></div>
              <div>{t('stampDuty')} ({stampPct}%): <strong>₹{Math.round((taxableValue * stampPct) / 100).toLocaleString('en-IN')}</strong></div>
              <div>{t('registrationFee')} ({regPct}%): <strong>₹{Math.round((taxableValue * regPct) / 100).toLocaleString('en-IN')}</strong></div>
            </div>
            {taxableValue >= 5000000 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 font-semibold text-amber-900">
                {t('tdsAlert')}
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">Nearby Bank Auctions</h3>
              {((marketData?.auctions as Array<Record<string, unknown>>) ?? []).map((a, i) => (
                <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <div className="font-semibold text-slate-900">{String(a.lender_name)} • {String(a.locality)}</div>
                  <div className="text-slate-600">{String(a.property_type)} • Reserve: ₹{Number(a.reserve_price_inr).toLocaleString('en-IN')}</div>
                  <div className="text-slate-400">Date: {String(a.auction_date)} ({String(a.status)})</div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">Nearby RERA Projects</h3>
              {((marketData?.rera_projects as Array<Record<string, unknown>>) ?? []).map((r, i) => (
                <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <div className="font-semibold text-slate-900">{String(r.project_name)}</div>
                  <div className="text-slate-600">{String(r.rera_reg_no)} • {String(r.promoter_name)}</div>
                  <div className="text-slate-400">{String(r.project_type)} • Completion: {String(r.completion_date)}</div>
                </div>
              ))}
            </div>
          </div>

          {officialsData && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Local Contacts &amp; SRO</h3>
              {Boolean(officialsData.sro_office_name) && (
                <div className="flex items-center gap-2 rounded-xl bg-blue-50 p-3 text-blue-900">
                  <Landmark className="h-4 w-4" />
                  <span>{String(officialsData.sro_office_name)}</span>
                </div>
              )}
              <div className="grid gap-2.5 sm:grid-cols-2">
                {((officialsData.officials as Array<Record<string, string>>) ?? []).map((o, i) => (
                  <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <div className="font-bold text-blue-700">{o.role}</div>
                    <div className="font-semibold text-slate-900">{o.name}</div>
                    <a href={`tel:${o.official_phone}`} className="inline-flex items-center gap-1 text-emerald-700">
                      <Phone className="h-3 w-3" /> {o.official_phone}
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
            </div>
          )}
        </div>

        {/* CARD 4: Questions (Quick Q's) / Chatbot */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => toggleModule('chat')}
            className="flex w-full items-center justify-between px-5 py-4 text-left"
          >
            <span className="flex items-center gap-3 font-semibold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                <MessageSquare className="h-4 w-4" />
              </span>
              {t('tabQuestions')}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-700">
              {openModule === 'chat' ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            </span>
          </button>

          {openModule === 'chat' && (
            <div className="space-y-4 border-t border-slate-100 px-5 py-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <MessageSquare className="h-4 w-4 text-blue-700" />
              Plot Q&amp;A Chatbot
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                `What is the area of ${data.parcel.khasra_or_plot_no}?`,
                `Where is ${data.parcel.khasra_or_plot_no} located?`,
                'Are there any court cases?',
                '50 lakh stamp duty?',
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => askBot(q)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
              {chatMessages.length === 0 ? (
                <div className="text-slate-400">Ask a question about this plot...</div>
              ) : (
                chatMessages.map((m, i) => (
                  <div
                    key={i}
                    className={`rounded-xl px-3 py-2 ${
                      m.role === 'user'
                        ? 'ml-auto max-w-[80%] bg-slate-900 text-white'
                        : 'mr-auto max-w-[85%] bg-white text-slate-800 ring-1 ring-slate-200'
                    }`}
                  >
                    {m.text}
                  </div>
                ))
              )}
              {chatLoading && <div className="text-slate-400">Thinking...</div>}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                askBot(chatInput);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={t('askPlaceholder')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:border-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
