const IPR_API_BASE_URL =
  process.env.IPR_API_BASE_URL || 'https://indiapropertyregister.com/api/v1';

interface CacheEntry {
  expiresAt: number;
  data: unknown;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const memoryCache = new Map<string, CacheEntry>();

export function isIprConfigured(): boolean {
  return Boolean(process.env.IPR_API_KEY && process.env.IPR_API_KEY.trim().length > 0);
}

async function iprGet<T>(path: string): Promise<T | null> {
  const apiKey = process.env.IPR_API_KEY?.trim();
  if (!apiKey) return null;

  const url = `${IPR_API_BASE_URL.replace(/\/$/, '')}${path}`;
  const cached = memoryCache.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data as T;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as T;
    memoryCache.set(url, { expiresAt: Date.now() + CACHE_TTL_MS, data });
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function searchByLocationOrPincode(q: string) {
  return iprGet<Record<string, unknown>>(`/search?q=${encodeURIComponent(q)}`);
}

export async function searchByOwnerName(name: string, state?: string) {
  const qs = state
    ? `/owners/search?name=${encodeURIComponent(name)}&state=${encodeURIComponent(state)}`
    : `/owners/search?name=${encodeURIComponent(name)}`;
  return iprGet<Record<string, unknown>>(qs);
}

export async function findVillagePlot(lgd: string, plotNo: string) {
  return iprGet<Record<string, unknown>>(
    `/village/${encodeURIComponent(lgd)}/plots?plot=${encodeURIComponent(plotNo)}`
  );
}

export async function fetchPlotReport(iprId: string) {
  return iprGet<Record<string, unknown>>(`/plot/${encodeURIComponent(iprId)}`);
}

export async function fetchVillageRates(lgd: string) {
  return iprGet<Record<string, unknown>>(`/village/${encodeURIComponent(lgd)}/rates`);
}

export async function fetchVillageLayers(lgd: string) {
  return iprGet<Record<string, unknown>>(`/village/${encodeURIComponent(lgd)}/layers`);
}

export async function fetchNearbyAuctions(district: string) {
  return iprGet<Record<string, unknown>>(`/auctions?q=${encodeURIComponent(district)}`);
}

export async function fetchNearbyRera(district: string) {
  return iprGet<Record<string, unknown>>(`/rera/projects?q=${encodeURIComponent(district)}`);
}
