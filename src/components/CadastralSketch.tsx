'use client';

import { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import * as turf from '@turf/turf';
import { Download, Map as MapIcon, Printer } from 'lucide-react';
import type { MapFacilityPin, MapPlanOverlay } from './ParcelMap';

const ParcelMap = dynamic(() => import('./ParcelMap'), { ssr: false });

interface CadastralSketchProps {
  khasraNo: string;
  areaSqm: number;
  centerLat: number;
  centerLng: number;
  parcelGeom: GeoJSON.Polygon;
  parcelLabel: string;
  neighbouringPlots: string[];
  plans?: MapPlanOverlay[];
  facilities?: MapFacilityPin[];
}

export default function CadastralSketch({
  khasraNo,
  areaSqm,
  centerLat,
  centerLng,
  parcelGeom,
  parcelLabel,
  neighbouringPlots,
  plans = [],
  facilities = [],
}: CadastralSketchProps) {
  const [showStreetMap, setShowStreetMap] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const ring = parcelGeom.coordinates[0] || [];
  const lngs = ring.map((c) => c[0]);
  const lats = ring.map((c) => c[1]);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);

  const W = 560;
  const H = 340;
  const PAD = 72;
  const spanLng = Math.max(maxLng - minLng, 0.0001);
  const spanLat = Math.max(maxLat - minLat, 0.0001);
  const scale = Math.min((W - PAD * 2) / spanLng, (H - PAD * 2) / spanLat);

  const project = (lng: number, lat: number): [number, number] => {
    const x = W / 2 + (lng - (minLng + maxLng) / 2) * scale;
    const y = H / 2 - (lat - (minLat + maxLat) / 2) * scale;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  };

  const pts = ring.map(([lng, lat]) => project(lng, lat));
  const polyPoints = pts.map(([x, y]) => `${x},${y}`).join(' ');

  const edges = ring.slice(0, -1).map((coord, idx) => {
    const next = ring[idx + 1];
    const meters = Math.round(
      turf.distance(turf.point(coord), turf.point(next), { units: 'meters' })
    );
    const [x1, y1] = pts[idx];
    const [x2, y2] = pts[idx + 1];
    return {
      id: idx,
      mx: (x1 + x2) / 2,
      my: (y1 + y2) / 2,
      label: `${meters} m`,
    };
  });

  function downloadSvg() {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plot-${khasraNo.replace(/[^a-zA-Z0-9_-]/g, '_')}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3">
      {showStreetMap ? (
        <ParcelMap
          centerLat={centerLat}
          centerLng={centerLng}
          parcelGeom={parcelGeom}
          parcelLabel={parcelLabel}
          plans={plans}
          facilities={facilities}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full rounded-xl bg-white"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Subtle neighbouring plot outlines */}
            <rect
              x={36}
              y={36}
              width={W - 72}
              height={H - 72}
              fill="none"
              stroke="#e2e8f0"
              strokeDasharray="4 4"
            />
            {neighbouringPlots.slice(0, 4).map((np, i) => {
              const positions = [
                [70, 56],
                [W - 100, 56],
                [70, H - 50],
                [W - 100, H - 50],
              ];
              const [nx, ny] = positions[i];
              return (
                <text
                  key={np}
                  x={nx}
                  y={ny}
                  fontSize="11"
                  fill="#94a3b8"
                  fontWeight="600"
                >
                  {np}
                </text>
              );
            })}

            {/* Target Plot Polygon */}
            <polygon
              points={polyPoints}
              fill="#dbeafe"
              fillOpacity="0.85"
              stroke="#1d4ed8"
              strokeWidth="2.5"
            />

            {/* Centered Survey / Khasra Number */}
            <text
              x={W / 2}
              y={H / 2 + 4}
              textAnchor="middle"
              fontSize="15"
              fontWeight="700"
              fill="#1e3a8a"
            >
              {khasraNo}
            </text>

            {/* Metric Edge Labels */}
            {edges.map((e) => (
              <g key={e.id}>
                <rect
                  x={e.mx - 18}
                  y={e.my - 9}
                  width="36"
                  height="16"
                  rx="4"
                  fill="#ffffff"
                  stroke="#cbd5e1"
                  strokeWidth="0.8"
                />
                <text
                  x={e.mx}
                  y={e.my + 3}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="#334155"
                >
                  {e.label}
                </text>
              </g>
            ))}

            {/* North Arrow */}
            <g transform={`translate(${W - 44}, 34)`}>
              <circle cx="0" cy="0" r="14" fill="#f8fafc" stroke="#cbd5e1" />
              <path d="M0 -9 L4 4 L0 1 L-4 4 Z" fill="#0f172a" />
              <text x="0" y="12" textAnchor="middle" fontSize="8" fontWeight="700" fill="#0f172a">
                N
              </text>
            </g>

            {/* Scale Bar */}
            <g transform={`translate(28, ${H - 22})`}>
              <line x1="0" y1="0" x2="60" y2="0" stroke="#0f172a" strokeWidth="2" />
              <line x1="0" y1="-4" x2="0" y2="4" stroke="#0f172a" strokeWidth="1.5" />
              <line x1="60" y1="-4" x2="60" y2="4" stroke="#0f172a" strokeWidth="1.5" />
              <text x="0" y="-7" fontSize="9" fill="#475569">
                0
              </text>
              <text x="52" y="-7" fontSize="9" fill="#475569">
                25 m
              </text>
            </g>

            {/* Legend */}
            <g transform={`translate(${W - 190}, ${H - 24})`}>
              <rect x="0" y="-8" width="10" height="10" fill="#dbeafe" stroke="#1d4ed8" />
              <text x="14" y="0" fontSize="9" fill="#334155">
                this property
              </text>
              <rect
                x="84"
                y="-8"
                width="10"
                height="10"
                fill="none"
                stroke="#cbd5e1"
                strokeDasharray="2 2"
              />
              <text x="98" y="0" fontSize="9" fill="#64748b">
                plots around it
              </text>
            </g>
          </svg>
          <div className="mt-2 px-1 text-[11px] text-slate-500">
            Recorded area: {areaSqm.toLocaleString()} sq m. Edge lengths are computed from the
            cadastral boundary polygon.
          </div>
        </div>
      )}

      <div className="no-print flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setShowStreetMap((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50"
        >
          <MapIcon className="h-3.5 w-3.5 text-blue-700" />
          {showStreetMap ? 'Back to survey drawing' : 'Show street map underneath'}
        </button>

        {!showStreetMap && (
          <button
            type="button"
            onClick={downloadSvg}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 text-emerald-700" />
            Download sketch (SVG)
          </button>
        )}

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50"
        >
          <Printer className="h-3.5 w-3.5 text-slate-700" />
          Print map or save as PDF
        </button>
      </div>
    </div>
  );
}
