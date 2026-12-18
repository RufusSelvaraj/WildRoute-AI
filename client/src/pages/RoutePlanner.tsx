import { useCallback, useEffect, useMemo, useState } from 'react';
import { CircleMarker, Polyline, Tooltip } from 'react-leaflet';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip as ChartTip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, CheckCircle2, Clock, Route as RouteIcon, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import type { LatLng, RouteResult, WeatherMode, Zone } from '../lib/types';
import { fmtDuration, fmtHour, thin } from '../lib/geo';
import { LEVEL_STYLES, WEATHER_LABELS, levelFor } from '../lib/riskUi';
import { ROUTE_PRESETS } from '../lib/presets';
import { BaseMap, FitBounds, InvalidateOnMount, MapClicks, ZoneLayer } from '../components/MapParts';
import { ErrorNote, LevelLegend, RiskBadge, RiskRing, Segmented, Spinner } from '../components/RiskBits';

const WEATHER_OPTIONS = (['live', 'clear', 'rain', 'fog'] as WeatherMode[]).map((v) => ({ value: v, label: WEATHER_LABELS[v] }));

interface Geometry {
  points: LatLng[];
  durationMin: number | null;
  fallback: boolean;
}

async function fetchRoadGeometry(a: LatLng, b: LatLng): Promise<Geometry> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    const url = `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`routing ${res.status}`);
    const body = await res.json();
    const route = body.routes?.[0];
    if (!route) throw new Error('no route');
    const coords: [number, number][] = route.geometry.coordinates;
    return {
      points: thin(coords.map(([lng, lat]) => ({ lat, lng })), 1500),
      durationMin: route.duration / 60,
      fallback: false,
    };
  } catch {
    return { points: [a, b], durationMin: null, fallback: true };
  }
}

export default function RoutePlanner() {
  const [presetId, setPresetId] = useState<string>('');
  const [from, setFrom] = useState<LatLng | null>(null);
  const [to, setTo] = useState<LatLng | null>(null);
  const [weather, setWeather] = useState<WeatherMode>('live');
  const [zones, setZones] = useState<Zone[]>([]);
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const [result, setResult] = useState<RouteResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .zones({ weather: 'clear' })
      .then((r) => setZones(r.zones))
      .catch(() => undefined);
  }, []);

  const analyze = useCallback(
    async (a: LatLng, b: LatLng, w: WeatherMode) => {
      setLoading(true);
      setError(null);
      try {
        const geo = await fetchRoadGeometry(a, b);
        setGeometry(geo);
        setResult(await api.routeRisk({ points: geo.points, weather: w }));
      } catch (e) {
        setError((e as Error).message);
        setResult(null);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const choosePreset = (id: string) => {
    setPresetId(id);
    const p = ROUTE_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setFrom(p.from);
    setTo(p.to);
    void analyze(p.from, p.to, weather);
  };

  const reset = () => {
    setPresetId('');
    setFrom(null);
    setTo(null);
    setGeometry(null);
    setResult(null);
    setError(null);
  };

  const onMapClick = (p: LatLng) => {
    if (loading) return;
    setPresetId('');
    if (!from || (from && to)) {
      setFrom(p);
      setTo(null);
      setGeometry(null);
      setResult(null);
    } else {
      setTo(p);
      void analyze(from, p, weather);
    }
  };

  const changeWeather = (w: WeatherMode) => {
    setWeather(w);
    if (from && to) void analyze(from, to, w);
  };

  const segments = useMemo(() => {
    if (!result) return [];
    const s = result.samples;
    return s.slice(1).map((p, i) => ({
      key: i,
      positions: [
        [s[i].lat, s[i].lng],
        [p.lat, p.lng],
      ] as [number, number][],
      color: LEVEL_STYLES[levelFor(Math.max(p.score, s[i].score))].hex,
    }));
  }, [result]);

  const fitPoints = geometry?.points ?? [];

  return (
    <div className="flex flex-col lg:h-[calc(100dvh-4rem)] lg:flex-row">
      <div className="relative h-[52vh] min-h-[340px] flex-1 lg:h-auto">
        <BaseMap className="h-full w-full crosshair">
          <InvalidateOnMount />
          <ZoneLayer zones={zones} dimIds={result ? new Set(zones.filter((z) => !result.zones.some((rz) => rz.id === z.id)).map((z) => z.id)) : undefined} />
          <MapClicks onClick={onMapClick} />
          {fitPoints.length > 1 && <FitBounds points={fitPoints} />}
          {segments.length > 0
            ? segments.map((s) => <Polyline key={s.key} positions={s.positions} pathOptions={{ color: s.color, weight: 6, opacity: 0.95, lineCap: 'round' }} />)
            : geometry && <Polyline positions={geometry.points.map((p) => [p.lat, p.lng] as [number, number])} pathOptions={{ color: '#2563eb', weight: 5 }} />}
          {from && (
            <CircleMarker center={[from.lat, from.lng]} radius={9} pathOptions={{ color: '#fff', weight: 3, fillColor: '#142a1e', fillOpacity: 1 }}>
              <Tooltip permanent direction="top">
                Start
              </Tooltip>
            </CircleMarker>
          )}
          {to && (
            <CircleMarker center={[to.lat, to.lng]} radius={9} pathOptions={{ color: '#fff', weight: 3, fillColor: '#e0a526', fillOpacity: 1 }}>
              <Tooltip permanent direction="top">
                End
              </Tooltip>
            </CircleMarker>
          )}
        </BaseMap>
        {!from && (
          <p className="absolute left-1/2 top-3 z-[1000] -translate-x-1/2 rounded-xl bg-forest-900 px-4 py-2 text-center text-sm font-medium text-white shadow-xl">
            Pick a trip on the right, or tap two points on the map
          </p>
        )}
        {from && !to && (
          <p className="absolute left-1/2 top-3 z-[1000] -translate-x-1/2 rounded-xl bg-forest-900 px-4 py-2 text-sm font-medium text-white shadow-xl">Now tap your destination</p>
        )}
        <LevelLegend className="absolute bottom-4 left-3 z-[1000]" />
      </div>

      <aside className="w-full overflow-y-auto border-t border-forest-100 bg-white p-5 lg:w-[430px] lg:border-l lg:border-t-0" aria-label="Route details">
        <h1 className="font-display text-2xl font-bold">Route planner</h1>
        <p className="mt-1 text-sm text-forest-600">Find out which wildlife corridors a trip crosses and the safest time to drive through them.</p>

        <div className="mt-4 space-y-3">
          <div>
            <label className="label" htmlFor="preset">
              Popular trips
            </label>
            <select id="preset" className="input" value={presetId} onChange={(e) => choosePreset(e.target.value)}>
              <option value="">Choose a trip...</option>
              {ROUTE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Segmented value={weather} options={WEATHER_OPTIONS} onChange={changeWeather} label="Weather" />
            <button type="button" className="btn-ghost px-3 py-2" onClick={reset} aria-label="Clear route">
              <RotateCcw size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        {loading && (
          <div className="mt-6">
            <Spinner label="Finding the road and scoring risk" />
          </div>
        )}
        {error && (
          <div className="mt-6">
            <ErrorNote message={error} onRetry={from && to ? () => void analyze(from, to, weather) : undefined} />
          </div>
        )}

        {result && !loading && (
          <div className="mt-6 animate-rise space-y-6">
            {geometry?.fallback && (
              <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                The road routing service could not be reached, so this uses a straight line between your two points. Real roads may differ.
              </p>
            )}

            <div className="flex items-center gap-4">
              <RiskRing score={result.score} level={result.level} label="route" />
              <div>
                <RiskBadge level={result.level} />
                <p className="mt-2 text-sm font-semibold">
                  {result.distanceKm} km
                  {geometry?.durationMin != null && <span className="font-normal text-forest-600"> · about {fmtDuration(geometry.durationMin)}</span>}
                </p>
                <p className="mt-1 text-xs text-forest-600">{result.summary}</p>
              </div>
            </div>

            <div className={`rounded-2xl p-4 ${result.zones.length === 0 ? 'bg-emerald-50' : 'bg-forest-50'}`}>
              {result.zones.length === 0 ? (
                <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                  <CheckCircle2 size={18} aria-hidden="true" /> No monitored wildlife corridor on this route.
                </p>
              ) : (
                <>
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <Clock size={18} aria-hidden="true" /> Safest time to pass the corridors
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold">
                    {fmtHour(result.safestWindow.startHour)} to {fmtHour(result.safestWindow.endHour)}
                  </p>
                  <p className="mt-1 text-xs text-forest-700">
                    Average risk {result.safestWindow.avgScore}/100. Riskiest around {fmtHour(result.riskiestWindow.startHour)} (average {result.riskiestWindow.avgScore}/100).
                  </p>
                </>
              )}
            </div>

            {result.zones.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold uppercase tracking-wide text-forest-600">Risk by time you drive through</h2>
                <div className="mt-2 h-40" aria-label="Route risk by hour of day">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={result.hourly} margin={{ top: 6, right: 6, left: -22, bottom: 0 }} barCategoryGap={2}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5ece6" vertical={false} />
                      <XAxis dataKey="hour" tick={{ fontSize: 11 }} interval={3} tickFormatter={(h) => `${h}h`} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <ChartTip formatter={(v: number) => [`${v}/100`, 'Route risk']} labelFormatter={(h) => fmtHour(Number(h))} cursor={{ fill: 'rgba(20,42,30,.06)' }} />
                      <Bar dataKey="score" radius={[3, 3, 0, 0]}>
                        {result.hourly.map((h) => (
                          <Cell key={h.hour} fill={LEVEL_STYLES[h.level].hex} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )}

            {result.zones.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold uppercase tracking-wide text-forest-600">Corridors on this route</h2>
                <ul className="mt-3 space-y-3">
                  {result.zones.map((z) => (
                    <li key={z.id} className="rounded-2xl border border-forest-100 p-3">
                      <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-bold text-white" style={{ background: LEVEL_STYLES[z.level].hex }}>
                          {z.score}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{z.name}</p>
                          <p className="text-xs text-forest-600">
                            {z.exposureKm} km on route · keep to {z.recommendedSpeed} km/h
                          </p>
                        </div>
                        <RiskBadge level={z.level} />
                      </div>
                      <p className="mt-2 flex gap-2 text-xs leading-relaxed text-forest-700">
                        <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amberx-600" aria-hidden="true" />
                        {z.advice}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {!result && !loading && !error && (
          <div className="mt-10 text-center text-forest-500">
            <RouteIcon size={36} className="mx-auto" aria-hidden="true" />
            <p className="mt-2 text-sm">Your route analysis will appear here.</p>
          </div>
        )}
      </aside>
    </div>
  );
}
