import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CircleMarker, Polyline, Tooltip } from 'react-leaflet';
import { AlertTriangle, CheckCircle2, Gauge, Navigation, Play, Satellite, Square, Timer, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { api } from '../lib/api';
import type { DriverResult, Zone } from '../lib/types';
import { bearing, destination, fmtDistance, fmtDuration, haversine, pathLengthM, pointAtDistance } from '../lib/geo';
import { LEVEL_STYLES } from '../lib/riskUi';
import { localCheck, type Fix } from '../lib/localCheck';
import { BaseMap, Follow, InvalidateOnMount, ZoneLayer } from '../components/MapParts';
import { LevelLegend, Segmented } from '../components/RiskBits';

const CACHE_KEY = 'wildroute.zones.v1';
const CHECK_EVERY_MS = 2500;

type Source = 'sim' | 'gps';

function readCache(): Zone[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Zone[]) : [];
  } catch {
    return [];
  }
}
function writeCache(zones: Zone[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(zones));
  } catch {
    /* storage unavailable: offline mode simply will not have a cache */
  }
}

type WakeSentinel = { release: () => Promise<void> };

export default function DriverMode() {
  const [source, setSource] = useState<Source>('sim');
  const [running, setRunning] = useState(false);
  const [zones, setZones] = useState<Zone[]>(() => readCache());
  const [fix, setFix] = useState<Fix | null>(null);
  const [result, setResult] = useState<DriverResult | null>(null);
  const [offline, setOffline] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [simZoneId, setSimZoneId] = useState('mudumalai-theppakadu');
  const [simSpeed, setSimSpeed] = useState(70);
  const [warp, setWarp] = useState(8);
  const [progress, setProgress] = useState(0);
  const [finished, setFinished] = useState(false);

  const fixRef = useRef<Fix | null>(null);
  const prevRef = useRef<Fix | null>(null);
  const zonesRef = useRef<Zone[]>(zones);
  const mutedRef = useRef(false);
  const inflight = useRef(false);
  const lastCheckAt = useRef(0);
  const watchId = useRef<number | null>(null);
  const simTimer = useRef<number | null>(null);
  const simDist = useRef(0);
  const lastKey = useRef('');
  const lastOverspeedSpoken = useRef(0);
  const wake = useRef<WakeSentinel | null>(null);

  useEffect(() => {
    zonesRef.current = zones;
  }, [zones]);
  useEffect(() => {
    mutedRef.current = muted;
    if (muted) window.speechSynthesis?.cancel();
  }, [muted]);

  // Load the zone list once (for the simulator picker, the map and the offline fallback).
  useEffect(() => {
    api
      .zones({ weather: 'live' })
      .then((r) => {
        setZones(r.zones);
        writeCache(r.zones);
      })
      .catch(() => undefined);
  }, []);

  const simZone = zones.find((z) => z.id === simZoneId) ?? zones[0];
  const simPath = useMemo(() => {
    if (!simZone) return [];
    const reach = simZone.radius + 5000;
    return [destination(simZone, 180, reach), destination(simZone, 0, reach)];
  }, [simZone]);
  const simLength = useMemo(() => pathLengthM(simPath), [simPath]);

  const speak = useCallback((text: string) => {
    if (mutedRef.current || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1;
      window.speechSynthesis.speak(u);
    } catch {
      /* speech is a bonus, never fatal */
    }
  }, []);

  const check = useCallback(async () => {
    const f = fixRef.current;
    if (!f || inflight.current) return;
    inflight.current = true;
    try {
      const r = await api.driverCheck({ lat: f.lat, lng: f.lng, speedKmh: f.speedKmh, heading: f.heading, weather: 'live' });
      setResult(r);
      setOffline(false);
    } catch {
      if (zonesRef.current.length > 0) {
        setResult(localCheck(zonesRef.current, f));
        setOffline(true);
      }
    } finally {
      inflight.current = false;
    }
  }, []);

  // Throttled check whenever a new position arrives.
  useEffect(() => {
    if (!running || !fix) return;
    const now = Date.now();
    if (now - lastCheckAt.current >= CHECK_EVERY_MS) {
      lastCheckAt.current = now;
      void check();
    }
  }, [fix, running, check]);

  // Voice, vibration and de-duplication of warnings.
  useEffect(() => {
    if (!running || !result) return;
    const p = result.alerts[0];
    const key = p ? `${p.zoneId}:${p.inside ? 'in' : 'near'}:${p.level}` : 'clear';
    if (key !== lastKey.current) {
      lastKey.current = key;
      if (p && p.level !== 'low') {
        const where = p.inside ? `You are entering ${p.name}.` : `${p.name} in ${fmtDistance(p.distanceM).replace(' km', ' kilometres').replace(' m', ' metres')}.`;
        speak(`Warning. ${where} ${p.level} risk of ${(p.topSpecies[0]?.label ?? 'wildlife').toLowerCase()} crossing. Slow down to ${p.recommendedSpeed} kilometres per hour.`);
        if (p.level === 'high' || p.level === 'critical') navigator.vibrate?.([250, 120, 250]);
      } else if (!p && lastOverspeedSpoken.current !== -1) {
        // leaving a zone: no speech needed
      }
    }
    if (p?.overspeed && Date.now() - lastOverspeedSpoken.current > 20_000) {
      lastOverspeedSpoken.current = Date.now();
      speak(`You are over the safe speed. Slow down to ${p.recommendedSpeed}.`);
      navigator.vibrate?.(400);
    }
  }, [result, running, speak]);

  const releaseWake = useCallback(() => {
    wake.current?.release().catch(() => undefined);
    wake.current = null;
  }, []);

  const stop = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    if (simTimer.current !== null) window.clearInterval(simTimer.current);
    simTimer.current = null;
    releaseWake();
    window.speechSynthesis?.cancel();
    setRunning(false);
  }, [releaseWake]);

  useEffect(() => stop, [stop]);

  const pushFix = (f: Fix) => {
    fixRef.current = f;
    setFix(f);
  };

  const startSim = () => {
    if (simPath.length < 2) return;
    simDist.current = 0;
    setProgress(0);
    setFinished(false);
    const first = pointAtDistance(simPath, 0);
    pushFix({ lat: first.lat, lng: first.lng, speedKmh: simSpeed, heading: first.heading });
    simTimer.current = window.setInterval(() => {
      simDist.current += (simSpeedRef.current / 3.6) * warpRef.current;
      if (simDist.current >= simLength) {
        setFinished(true);
        setProgress(1);
        stop();
        return;
      }
      const p = pointAtDistance(simPath, simDist.current);
      setProgress(simDist.current / simLength);
      pushFix({ lat: p.lat, lng: p.lng, speedKmh: simSpeedRef.current, heading: p.heading });
    }, 1000);
  };
  // The sliders can change while the simulation runs, so the timer reads refs.
  const simSpeedRef = useRef(simSpeed);
  const warpRef = useRef(warp);
  useEffect(() => {
    simSpeedRef.current = simSpeed;
  }, [simSpeed]);
  useEffect(() => {
    warpRef.current = warp;
  }, [warp]);

  const startGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsError('This device does not support GPS location.');
      return false;
    }
    setGpsError(null);
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsError(null);
        const cur: Fix = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          speedKmh: pos.coords.speed != null && !Number.isNaN(pos.coords.speed) ? Math.max(0, pos.coords.speed * 3.6) : 0,
          heading: pos.coords.heading != null && !Number.isNaN(pos.coords.heading) ? pos.coords.heading : null,
        };
        const prev = prevRef.current;
        if (cur.heading === null && prev && haversine(prev, cur) > 5) cur.heading = bearing(prev, cur);
        if (!prev || haversine(prev, cur) > 5) prevRef.current = cur;
        pushFix(cur);
      },
      (err) => {
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. Allow location access for this site in your browser settings, then try again.'
            : 'Could not get a GPS fix. Move to an open area and try again.',
        );
        stop();
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 },
    );
    return true;
  };

  const start = async () => {
    setResult(null);
    setOffline(false);
    setFinished(false);
    lastKey.current = '';
    lastCheckAt.current = 0;
    prevRef.current = null;
    if (source === 'gps') {
      if (!startGps()) return;
    } else {
      startSim();
    }
    setRunning(true);
    try {
      const nav = navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<WakeSentinel> } };
      wake.current = (await nav.wakeLock?.request('screen')) ?? null;
    } catch {
      /* wake lock is optional */
    }
    speak('Driver safety mode on.');
  };

  const primary = result?.alerts[0] ?? null;
  const status = result?.status ?? 'clear';
  const banner =
    !running && !result
      ? { cls: 'bg-forest-800', title: 'Ready', sub: 'Start Driver Mode to get wildlife warnings on your route.' }
      : status === 'clear'
        ? { cls: 'bg-forest-700', title: 'All clear', sub: result?.message ?? 'Waiting for the first location...' }
        : {
            cls: `${LEVEL_STYLES[status].banner} ${status === 'critical' ? 'animate-softpulse' : ''}`,
            title: `${LEVEL_STYLES[status].label} wildlife risk`,
            sub: result?.message ?? '',
          };

  const vehicle = fix ? { lat: fix.lat, lng: fix.lng } : null;
  const dim = useMemo(() => new Set(zones.filter((z) => !result?.alerts.some((a) => a.zoneId === z.id)).map((z) => z.id)), [zones, result]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-5">
      <div
        className={`rounded-3xl p-6 text-white shadow-card transition-colors ${banner.cls}`}
        role="alert"
        aria-live={status === 'critical' || status === 'high' ? 'assertive' : 'polite'}
      >
        <div className="flex items-start gap-4">
          {status === 'clear' ? <CheckCircle2 size={40} aria-hidden="true" /> : <AlertTriangle size={40} aria-hidden="true" />}
          <div className="min-w-0 flex-1">
            <p className="font-display text-3xl font-bold leading-tight sm:text-4xl">{banner.title}</p>
            <p className="mt-1 text-base text-white/90 sm:text-lg">{banner.sub}</p>
            {primary && (
              <p className="mt-3 text-sm text-white/90">
                {primary.advice}
              </p>
            )}
          </div>
          {offline && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-xs font-semibold">
              <WifiOff size={14} aria-hidden="true" /> Offline mode
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile icon={Gauge} label="Your speed" value={fix ? `${Math.round(fix.speedKmh)}` : '-'} unit="km/h" warn={!!primary?.overspeed} />
        <Tile icon={Gauge} label="Safe speed" value={primary ? `${primary.recommendedSpeed}` : '-'} unit="km/h" />
        <Tile
          icon={Navigation}
          label={primary?.inside ? 'Inside zone' : 'Distance to zone'}
          value={primary ? (primary.inside ? 'Now' : fmtDistance(primary.distanceM)) : '-'}
        />
        <Tile icon={Timer} label="Time to zone" value={primary && !primary.inside && primary.etaSec != null ? fmtDuration(primary.etaSec / 60) : '-'} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="relative h-[52vh] min-h-[320px] overflow-hidden rounded-2xl border border-forest-100 shadow-card lg:col-span-2 lg:h-[560px]">
          <BaseMap center={simZone ? [simZone.lat, simZone.lng] : [11.5, 76.5]} zoom={9}>
            <InvalidateOnMount />
            <ZoneLayer zones={zones} dimIds={running ? dim : undefined} />
            {source === 'sim' && simPath.length > 1 && (
              <Polyline positions={simPath.map((p) => [p.lat, p.lng] as [number, number])} pathOptions={{ color: '#2563eb', weight: 4, dashArray: '8 8', opacity: 0.7 }} />
            )}
            {result?.sightings.map((s) => (
              <CircleMarker key={s.id} center={[s.lat, s.lng]} radius={6} pathOptions={{ color: '#fff', weight: 2, fillColor: '#7c3aed', fillOpacity: 1 }}>
                <Tooltip>
                  {s.count} sighted {s.ageMin} min ago
                </Tooltip>
              </CircleMarker>
            ))}
            {vehicle && (
              <CircleMarker center={[vehicle.lat, vehicle.lng]} radius={10} pathOptions={{ color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }} />
            )}
            <Follow pos={vehicle} enabled={running} />
          </BaseMap>
          <LevelLegend className="absolute bottom-3 left-3 z-[1000]" />
        </div>

        <div className="space-y-4">
          <section className="card p-4" aria-label="Controls">
            <Segmented
              label="Location source"
              value={source}
              onChange={(v) => !running && setSource(v)}
              options={[
                { value: 'sim', label: 'Demo drive' },
                { value: 'gps', label: 'Live GPS' },
              ]}
            />

            {source === 'sim' ? (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="label" htmlFor="simzone">
                    Drive through
                  </label>
                  <select id="simzone" className="input" disabled={running} value={simZoneId} onChange={(e) => setSimZoneId(e.target.value)}>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="simspeed">
                    Vehicle speed: {simSpeed} km/h
                  </label>
                  <input id="simspeed" type="range" min={20} max={110} step={5} value={simSpeed} onChange={(e) => setSimSpeed(Number(e.target.value))} className="w-full accent-forest-700" />
                  <p className="mt-1 text-xs text-forest-600">Go above the safe speed to hear the overspeed warning.</p>
                </div>
                <div>
                  <label className="label" htmlFor="warp">
                    Demo fast-forward: x{warp}
                  </label>
                  <input id="warp" type="range" min={1} max={20} step={1} value={warp} onChange={(e) => setWarp(Number(e.target.value))} className="w-full accent-forest-700" />
                </div>
                {(running || finished) && (
                  <div>
                    <div className="h-2 overflow-hidden rounded-full bg-forest-100">
                      <div className="h-full rounded-full bg-forest-600 transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-forest-600">{finished ? 'Trip finished.' : `Trip ${Math.round(progress * 100)}% complete`}</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm text-forest-700">
                Uses your phone or laptop GPS. Keep this page open while driving. Do not interact with the screen while the vehicle is moving.
              </p>
            )}

            {gpsError && (
              <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">
                {gpsError}
              </p>
            )}

            <div className="mt-4 flex gap-2">
              {running ? (
                <button type="button" className="btn flex-1 bg-red-600 text-white hover:bg-red-700" onClick={stop}>
                  <Square size={16} aria-hidden="true" /> Stop
                </button>
              ) : (
                <button type="button" className="btn-amber flex-1" onClick={start} disabled={source === 'sim' && !simZone}>
                  {source === 'gps' ? <Satellite size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                  Start driving
                </button>
              )}
              <button type="button" className="btn-ghost" onClick={() => setMuted((m) => !m)} aria-pressed={muted} aria-label={muted ? 'Unmute voice alerts' : 'Mute voice alerts'}>
                {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
            </div>
          </section>

          <section className="card p-4" aria-label="Zones ahead">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-forest-600">Zones ahead</h2>
            {result && result.alerts.length > 0 ? (
              <ul className="mt-3 space-y-3">
                {result.alerts.map((a) => (
                  <li key={a.zoneId} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white" style={{ background: LEVEL_STYLES[a.level].hex }}>
                      {a.score}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{a.name}</p>
                      <p className="text-xs text-forest-600">
                        {a.inside ? 'You are inside' : `${fmtDistance(a.distanceM)} ahead`} · {a.topSpecies.map((s) => s.label).slice(0, 2).join(', ')}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-forest-600">{running ? 'No wildlife zone near your route.' : 'Alerts appear here once you start.'}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function Tile({ icon: Icon, label, value, unit, warn = false }: { icon: typeof Gauge; label: string; value: string; unit?: string; warn?: boolean }) {
  return (
    <div className={`card p-4 ${warn ? 'border-red-300 bg-red-50' : ''}`}>
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-forest-600">
        <Icon size={14} aria-hidden="true" /> {label}
      </p>
      <p className={`mt-1 font-display text-3xl font-bold tabular-nums ${warn ? 'text-red-700' : ''}`}>
        {value}
        {unit && <span className="ml-1 text-sm font-semibold text-forest-500">{unit}</span>}
      </p>
    </div>
  );
}
