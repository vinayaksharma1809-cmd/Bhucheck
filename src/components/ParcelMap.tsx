'use client';

import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Layers } from 'lucide-react';

export interface MapPlanOverlay {
  id: number;
  project_name: string;
  category: string;
  intersects: boolean;
  geom_geojson: GeoJSON.Polygon | GeoJSON.LineString;
}

export interface MapFacilityPin {
  id: number;
  name: string;
  category: string;
  lat: number;
  lng: number;
  distance_km: number;
}

interface ParcelMapProps {
  centerLat: number;
  centerLng: number;
  parcelGeom: GeoJSON.Polygon | null;
  parcelLabel: string;
  plans?: MapPlanOverlay[];
  facilities?: MapFacilityPin[];
}

export default function ParcelMap({
  centerLat,
  centerLng,
  parcelGeom,
  parcelLabel,
  plans = [],
  facilities = [],
}: ParcelMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [baseLayer, setBaseLayer] = useState<'satellite' | 'street'>('satellite');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          satellite: {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            attribution: '© Esri World Imagery',
          },
          street: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors',
          },
        },
        layers: [
          {
            id: 'satellite-layer',
            type: 'raster',
            source: 'satellite',
            layout: { visibility: 'visible' },
          },
          {
            id: 'street-layer',
            type: 'raster',
            source: 'street',
            layout: { visibility: 'none' },
          },
        ],
      },
      center: [centerLng, centerLat],
      zoom: 16,
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    map.setLayoutProperty(
      'satellite-layer',
      'visibility',
      baseLayer === 'satellite' ? 'visible' : 'none'
    );
    map.setLayoutProperty(
      'street-layer',
      'visibility',
      baseLayer === 'street' ? 'visible' : 'none'
    );
  }, [baseLayer]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const applyLayers = () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];

      const parcelData: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: parcelGeom
          ? [
              {
                type: 'Feature',
                properties: { label: parcelLabel },
                geometry: parcelGeom,
              },
            ]
          : [],
      };

      if (map.getSource('parcel-src')) {
        (map.getSource('parcel-src') as maplibregl.GeoJSONSource).setData(parcelData);
      } else {
        map.addSource('parcel-src', { type: 'geojson', data: parcelData });
        map.addLayer({
          id: 'parcel-fill',
          type: 'fill',
          source: 'parcel-src',
          paint: {
            'fill-color': '#f59e0b',
            'fill-opacity': 0.35,
          },
        });
        map.addLayer({
          id: 'parcel-outline',
          type: 'line',
          source: 'parcel-src',
          paint: {
            'line-color': '#dc2626',
            'line-width': 3,
          },
        });
      }

      const plansData: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: plans.map((p) => ({
          type: 'Feature',
          properties: {
            name: p.project_name,
            category: p.category,
            intersects: p.intersects,
          },
          geometry: p.geom_geojson,
        })),
      };

      if (map.getSource('plans-src')) {
        (map.getSource('plans-src') as maplibregl.GeoJSONSource).setData(plansData);
      } else {
        map.addSource('plans-src', { type: 'geojson', data: plansData });
        map.addLayer({
          id: 'plans-fill',
          type: 'fill',
          source: 'plans-src',
          filter: ['==', '$type', 'Polygon'],
          paint: {
            'fill-color': '#38bdf8',
            'fill-opacity': 0.2,
          },
        });
        map.addLayer({
          id: 'plans-line',
          type: 'line',
          source: 'plans-src',
          paint: {
            'line-color': '#0284c7',
            'line-width': 3,
            'line-dasharray': [2, 1],
          },
        });
      }

      const parcelMarker = new maplibregl.Marker({ color: '#dc2626' })
        .setLngLat([centerLng, centerLat])
        .setPopup(new maplibregl.Popup().setText(parcelLabel))
        .addTo(map);
      markersRef.current.push(parcelMarker);

      for (const f of facilities) {
        const m = new maplibregl.Marker({ color: '#059669', scale: 0.78 })
          .setLngLat([f.lng, f.lat])
          .setPopup(
            new maplibregl.Popup().setText(`${f.name} (${f.category} • ${f.distance_km} km)`)
          )
          .addTo(map);
        markersRef.current.push(m);
      }

      if (parcelGeom && parcelGeom.coordinates[0]?.length) {
        const bounds = new maplibregl.LngLatBounds();
        for (const coord of parcelGeom.coordinates[0]) {
          bounds.extend([coord[0], coord[1]]);
        }
        map.fitBounds(bounds, { padding: 70, maxZoom: 17, duration: 700 });
      } else {
        map.flyTo({ center: [centerLng, centerLat], zoom: 16, duration: 700 });
      }
    };

    if (map.isStyleLoaded()) {
      applyLayers();
    } else {
      map.once('load', applyLayers);
    }
  }, [centerLat, centerLng, parcelGeom, parcelLabel, plans, facilities]);

  return (
    <div className="relative h-[380px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm">
      <div ref={containerRef} className="h-full w-full" />

      {/* Satellite / Street Toggle */}
      <button
        type="button"
        onClick={() =>
          setBaseLayer((prev) => (prev === 'satellite' ? 'street' : 'satellite'))
        }
        className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-md backdrop-blur transition hover:bg-white"
      >
        <Layers className="h-3.5 w-3.5 text-blue-700" />
        {baseLayer === 'satellite' ? 'Switch to Street Map' : 'Switch to Satellite'}
      </button>

      {/* Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2.5 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm backdrop-blur">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-red-600 bg-amber-500/70" />
          Selected Plot
        </span>
        {plans.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" />
            Govt Plans ({plans.length})
          </span>
        )}
        {facilities.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            Facilities ({facilities.length})
          </span>
        )}
      </div>
    </div>
  );
}
