import { useCallback, useEffect, useMemo, useState } from 'react';
import { CircleMarker, Tooltip } from 'react-leaflet';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip as ChartTip, XAxis, YAxis } from 'recharts';
import { ArrowLeft, Binoculars, Clock, MapPin, X } from 'lucide-react';
import { api } from '../lib/api';
import type { LatLng, Meta, WeatherMode, Zone, ZoneDetail, ZonesResponse } from '../lib/types';
import { LEVEL_STYLES, MONTHS, WEATHER_LABELS } from '../lib/riskUi';
import { fmtHour } from '../lib/geo';
import { BaseMap, FlyTo, InvalidateOnMount, MapClicks, ZoneLayer } from '../components/MapParts';
import { ErrorNote, FactorBars, LevelLegend, RiskBadge, RiskRing, Segmented, Spinner } from '../components/RiskBits';
import { Toast, useToast } from '../components/Toast';

const WEATHER_OPTIONS = (['live', 'clear', 'rain', 'fog'] as WeatherMode[]).map((v) => ({ value: v, label: WEATHER_LABELS[v] }));

export default function Explorer() {
  const [weather, setWeather] = useState<WeatherMode>('live');
  const [hour, setHour] = useState<number | null>(null);
  const [data, setData] = useState<ZonesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ZoneDetail | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [reporting, setReporting] = useState(false);
  const [pending, setPending] = useState<LatLng | null>(null);
  const [species, setSpecies] = useState('elephant');
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);
  const { toast, show } = useToast();

  const load = useCallback(async () => {
    try {
      setData(await api.zones({ weather, hour }));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [weather, hour]);

  useEffect(() => {
    api.meta().then(setMeta).catch(() => undefined);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(load, hour === null ? 0 : 180);
    const iv = hour === null ? window.setInterval(load, 60_000) : undefined;
    return () => {
      window.clearTimeout(t);
      if (iv) window.clearInterval(iv);
    };
  }, [load, hour]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let live = true;
    api
      .zone(selectedId, { weather, hour })
      .then((d) => live && setDetail(d))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [selectedId, weather, hour, data?.meta.generatedAt]);

  const zones = data?.zones ?? [];
  const sorted = useMemo(() => [...zones].sort((a, b) => b.risk.score - a.risk.score), [zones]);
  const selected: Zone | undefined = zones.find((z) => z.id === selectedId);
  const flyTarget = selected ? { lat: selected.lat, lng: selected.lng } : null;
  const currentHour = data ? Math.floor(data.meta.hour) : 12;

  const submitSighting = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await api.addSighting({ ...pending, species, count });
      show('Sighting reported. Nearby risk scores have been updated.');
      setPending(null);
      setReporting(false);
      await load();
    } catch (e) {
      show((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col lg:h-[calc(100dvh-4rem)] lg:flex-row">
      {/* Map */}
      <div className="relative h-[58vh] min-h-[360px] flex-1 lg:h-auto">
        <BaseMap className={`h-full w-full ${reporting ? 'crosshair' : ''}`}>
          <InvalidateOnMount />
          <ZoneLayer zones={zones} selectedId={selectedId} onSelect={setSelectedId} />
          <FlyTo target={flyTarget} />
          {reporting && <MapClicks onClick={setPending} />}
          {pending && (
            <CircleMarker center={[pending.lat, pending.lng]} radius={9} pathOptions={{ color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}>
              <Tooltip permanent direction="top">
                New sighting
              </Tooltip>
            </CircleMarker>
          )}
        </BaseMap>

        <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex flex-wrap items-start justify-between gap-2 p-3">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl bg-white/95 p-2 shadow-card backdrop-blur">
            <Segmented value={weather} options={WEATHER_OPTIONS} onChange={setWeather} label="Weather" />
            <div className="flex items-center gap-2 px-1">
              <Clock size={16} className="text-forest-600" aria-hidden="true" />
              <input
                type="range"
                min={0}
                max={23}
                step={1}
                value={hour ?? currentHour}
                onChange={(e) => setHour(Number(e.target.value))}
                aria-label="Hour of day"
                className="w-28 accent-forest-700 sm:w-40"
              />
              <span className="w-12 text-sm font-semibold tabular-nums">{fmtHour(hour ?? data?.meta.hour ?? 12)}</span>
              <button
                type="button"
                onClick={() => setHour(null)}
                disabled={hour === null}
                className="rounded-lg bg-forest-100 px-2 py-1 text-xs font-semibold text-forest-800 disabled:opacity-40"
              >
                Now
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setReporting((r) => !r);
              setPending(null);
            }}
            className={`pointer-events-auto ${reporting ? 'btn-amber' : 'btn-primary'} shadow-card`}
          >
            <Binoculars size={16} aria-hidden="true" />
            {reporting ? 'Cancel report' : 'Report sighting'}
          </button>
        </div>

        {reporting && !pending && (
          <p className="absolute bottom-16 left-1/2 z-[1000] -translate-x-1/2 rounded-xl bg-forest-900 px-4 py-2 text-sm font-medium text-white shadow-xl">
            Tap the map where you saw the animal
          </p>
        )}
        <LevelLegend className="absolute bottom-4 left-3 z-[1000]" />
        {data && (
          <p className="absolute bottom-4 right-3 z-[1000] hidden rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-medium text-forest-700 shadow sm:block">
            Weather: {data.meta.weatherSource === 'open-meteo' ? 'live (Open-Meteo)' : data.meta.weatherSource === 'fallback' ? 'live unavailable, assuming clear' : 'manual'}
          </p>
        )}
      </div>

      {/* Side panel */}
      <aside className="w-full overflow-y-auto border-t border-forest-100 bg-white lg:w-[410px] lg:border-l lg:border-t-0" aria-label="Details">
        {pending ? (
          <div className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Report a sighting</h2>
              <button type="button" onClick={() => setPending(null)} aria-label="Clear location" className="rounded-lg p-1.5 hover:bg-forest-50">
                <X size={18} />
              </button>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-forest-600">
              <MapPin size={14} aria-hidden="true" /> {pending.lat.toFixed(4)}, {pending.lng.toFixed(4)}
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="label" htmlFor="sp">
                  Animal
                </label>
                <select id="sp" className="input" value={species} onChange={(e) => setSpecies(e.target.value)}>
                  {(meta?.species ?? [{ key: 'elephant', label: 'Asian elephant', pattern: '' }]).map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="cnt">
                  How many
                </label>
                <input id="cnt" type="number" min={1} max={50} className="input" value={count} onChange={(e) => setCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} />
              </div>
              <button type="button" className="btn-primary w-full" onClick={submitSighting} disabled={busy}>
                {busy ? 'Sending...' : 'Submit sighting'}
              </button>
              <p className="text-xs text-forest-600">Reports raise the risk score of nearby corridors for the next 48 hours, fading over time.</p>
            </div>
          </div>
        ) : selected ? (
          <div className="p-5">
            <button type="button" onClick={() => setSelectedId(null)} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-forest-600 hover:text-forest-900">
              <ArrowLeft size={14} aria-hidden="true" /> All corridors
            </button>
            <h2 className="font-display text-2xl font-bold leading-tight">{selected.name}</h2>
            <p className="mt-1 text-sm text-forest-600">
              {selected.road} · {selected.region}
            </p>

            <div className="mt-4 flex items-center gap-4">
              <RiskRing score={selected.risk.score} level={selected.risk.level} />
              <div className="min-w-0">
                <RiskBadge level={selected.risk.level} />
                <p className="mt-2 text-sm font-semibold">Drive at most {selected.risk.recommendedSpeed} km/h</p>
                <p className="text-xs text-forest-600">Main drivers: {selected.risk.reasons.join(', ').toLowerCase()}</p>
              </div>
            </div>

            <p className={`mt-4 rounded-xl p-3 text-sm leading-relaxed ${LEVEL_STYLES[selected.risk.level].soft}`}>{selected.risk.advice}</p>

            <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-forest-600">Why this score</h3>
            <div className="mt-3">
              <FactorBars factors={selected.risk.factors} />
            </div>

            <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-forest-600">Species likely here now</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {selected.risk.topSpecies.map((s) => (
                <span key={s.key} className="rounded-full bg-forest-100 px-3 py-1 text-xs font-semibold text-forest-800">
                  {s.label}
                </span>
              ))}
            </div>

            <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-forest-600">24-hour outlook</h3>
            <div className="mt-2 h-40" aria-label="Risk by hour of day">
              {detail ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={detail.hourly} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
                    <defs>
                      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#e8743b" stopOpacity={0.55} />
                        <stop offset="100%" stopColor="#e8743b" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5ece6" vertical={false} />
                    <XAxis dataKey="hour" tick={{ fontSize: 11 }} interval={3} tickFormatter={(h) => `${h}h`} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <ChartTip formatter={(v: number) => [`${v}/100`, 'Risk']} labelFormatter={(h) => fmtHour(Number(h))} />
                    <ReferenceLine x={hour ?? currentHour} stroke="#142a1e" strokeDasharray="4 3" />
                    <Area type="monotone" dataKey="score" stroke="#e8743b" strokeWidth={2} fill="url(#g)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <Spinner />
              )}
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-forest-50 p-3">
                <dt className="text-xs text-forest-600">Peak months</dt>
                <dd className="font-semibold">{selected.peakMonths.map((m) => MONTHS[m - 1]).join(', ')}</dd>
              </div>
              <div className="rounded-xl bg-forest-50 p-3">
                <dt className="text-xs text-forest-600">Incidents on record</dt>
                <dd className="font-semibold">{detail ? detail.incidents.total : '-'}</dd>
              </div>
            </dl>
            {selected.note && <p className="mt-4 text-xs text-forest-600">{selected.note}</p>}
          </div>
        ) : (
          <div className="p-5">
            <h2 className="font-display text-2xl font-bold">Wildlife corridors</h2>
            <p className="mt-1 text-sm text-forest-600">
              Ranked by risk {hour === null ? 'right now' : `at ${fmtHour(hour)}`}. Tap a corridor on the map or in the list.
            </p>
            {error && (
              <div className="mt-4">
                <ErrorNote message={error} onRetry={load} />
              </div>
            )}
            {!data && !error && (
              <div className="mt-6">
                <Spinner label="Loading corridors" />
              </div>
            )}
            <ul className="mt-4 divide-y divide-forest-100">
              {sorted.map((z) => (
                <li key={z.id}>
                  <button type="button" onClick={() => setSelectedId(z.id)} className="flex w-full items-center gap-3 py-3 text-left hover:bg-forest-50">
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold text-white"
                      style={{ background: LEVEL_STYLES[z.risk.level].hex }}
                    >
                      {z.risk.score}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{z.name}</span>
                      <span className="block truncate text-xs text-forest-600">
                        {z.road} · {z.region}
                      </span>
                    </span>
                    <RiskBadge level={z.risk.level} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
      <Toast toast={toast} />
    </div>
  );
}
