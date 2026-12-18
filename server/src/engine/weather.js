// Live weather via Open-Meteo (free, no API key). Everything degrades to "clear" if the
// network is unavailable, so the app never breaks during a demo.
const TTL_MS = 15 * 60 * 1000;
const cache = new Map(); // "lat,lng" (1 dp) -> { at, value }

const key = (p) => `${p.lat.toFixed(1)},${p.lng.toFixed(1)}`;
const FOG_CODES = new Set([45, 48]);
const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);

export function classify(current) {
  if (!current) return 'clear';
  if (FOG_CODES.has(current.weather_code) || (current.visibility != null && current.visibility < 1000)) return 'fog';
  if (RAIN_CODES.has(current.weather_code) || (current.precipitation ?? 0) > 0.1) return 'rain';
  return 'clear';
}

export async function fetchWeather(points, { timeoutMs = 3500, fetchImpl = fetch } = {}) {
  const now = Date.now();
  const need = [];
  const seen = new Set();
  for (const p of points) {
    const k = key(p);
    const hit = cache.get(k);
    if ((!hit || now - hit.at > TTL_MS) && !seen.has(k)) {
      seen.add(k);
      need.push(p);
    }
  }
  let ok = true;
  if (need.length > 0) {
    try {
      const url =
        'https://api.open-meteo.com/v1/forecast' +
        `?latitude=${need.map((p) => p.lat.toFixed(2)).join(',')}` +
        `&longitude=${need.map((p) => p.lng.toFixed(2)).join(',')}` +
        '&current=precipitation,weather_code,visibility&timezone=auto';
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetchImpl(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`open-meteo ${res.status}`);
      const body = await res.json();
      const list = Array.isArray(body) ? body : [body];
      need.forEach((p, i) => cache.set(key(p), { at: now, value: classify(list[i]?.current) }));
    } catch {
      ok = false;
    }
  }
  const out = new Map();
  for (const p of points) out.set(key(p), cache.get(key(p))?.value ?? 'clear');
  return { get: (p) => out.get(key(p)) ?? 'clear', source: ok ? 'open-meteo' : 'fallback' };
}

/** Builds a { weatherOf(zone), source } helper for a mode: live | clear | rain | fog. */
export async function resolveWeather(zones, mode = 'live') {
  if (mode !== 'live') return { weatherOf: () => mode, source: 'manual', mode };
  const w = await fetchWeather(zones);
  return { weatherOf: (z) => w.get(z), source: w.source, mode };
}
