import type {
  DriverResult,
  LatLng,
  Meta,
  RouteResult,
  Sighting,
  Stats,
  WeatherMode,
  ZoneDetail,
  ZonesResponse,
} from './types';

// In development Vite proxies /api to the Node server. In production the same Express
// server serves both the API and this app, so a relative URL just works.
const BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, '');

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    let message = res.statusText || `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = body.details?.join(', ') || body.error || message;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

const qs = (o: Record<string, string | number | null | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== null && v !== undefined) p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export interface Conditions {
  weather?: WeatherMode;
  hour?: number | null;
}

export const api = {
  health: () => request<{ ok: boolean; store: string }>('/health'),
  meta: () => request<Meta>('/meta'),
  zones: (c: Conditions = {}) => request<ZonesResponse>(`/zones${qs({ weather: c.weather, hour: c.hour })}`),
  zone: (id: string, c: Conditions = {}) =>
    request<ZoneDetail>(`/zones/${encodeURIComponent(id)}${qs({ weather: c.weather, hour: c.hour })}`),
  driverCheck: (b: { lat: number; lng: number; speedKmh: number; heading: number | null } & Conditions) =>
    request<DriverResult>('/driver/check', { method: 'POST', body: JSON.stringify(b) }),
  routeRisk: (b: { points: LatLng[] } & Conditions) =>
    request<RouteResult>('/route-risk', { method: 'POST', body: JSON.stringify(b) }),
  sightings: (hours = 48) => request<Sighting[]>(`/sightings?hours=${hours}`),
  addSighting: (b: { lat: number; lng: number; species: string; count: number; note?: string }) =>
    request<Sighting>('/sightings', { method: 'POST', body: JSON.stringify(b) }),
  stats: () => request<Stats>('/stats'),
};
