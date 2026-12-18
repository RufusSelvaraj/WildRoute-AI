// Offline fallback for Driver Mode. If the API is unreachable (no signal in a forest!),
// we still warn from the zone list that was cached the last time we were online.
import type { DriverAlert, DriverResult, Level, Zone } from './types';
import { angleDiff, bearing, haversine } from './geo';
import { LEVEL_ORDER } from './riskUi';

export interface Fix {
  lat: number;
  lng: number;
  speedKmh: number;
  heading: number | null;
}

export function localCheck(zones: Zone[], fix: Fix): DriverResult {
  const speedMs = fix.speedKmh / 3.6;
  const lookahead = Math.min(4000, Math.max(1200, speedMs * 60));
  const alerts: DriverAlert[] = [];

  for (const z of zones) {
    const d = haversine(fix, z);
    const inside = d <= z.radius;
    if (!inside && d > z.radius + lookahead) continue;
    if (!inside && fix.heading != null && fix.speedKmh > 5 && angleDiff(fix.heading, bearing(fix, z)) > 80) continue;
    if (z.risk.score < 20 && !inside) continue;
    const edge = Math.max(0, d - z.radius);
    alerts.push({
      zoneId: z.id,
      name: z.name,
      road: z.road,
      lat: z.lat,
      lng: z.lng,
      radius: z.radius,
      inside,
      distanceM: Math.round(edge),
      etaSec: fix.speedKmh > 3 ? Math.round(edge / speedMs) : null,
      level: z.risk.level,
      score: z.risk.score,
      recommendedSpeed: z.risk.recommendedSpeed,
      overspeed: (inside || edge < 1500) && fix.speedKmh > z.risk.recommendedSpeed + 5,
      topSpecies: z.risk.topSpecies,
      reasons: z.risk.reasons,
      advice: z.risk.advice,
    });
  }
  alerts.sort((a, b) => Number(b.inside) - Number(a.inside) || a.distanceM - b.distanceM);

  let level: Level = 'low';
  for (const a of alerts) if (LEVEL_ORDER.indexOf(a.level) > LEVEL_ORDER.indexOf(level)) level = a.level;
  const p = alerts[0];
  if (p?.overspeed && LEVEL_ORDER.indexOf(level) < 2) level = 'high';

  let message = 'No wildlife crossing zone ahead (offline mode).';
  if (p) {
    message = p.inside
      ? `You are inside ${p.name}. Keep to ${p.recommendedSpeed} km/h.`
      : `${p.name} ahead. Keep to ${p.recommendedSpeed} km/h.`;
    if (p.overspeed) message += ' You are over the safe speed.';
  }
  return { status: alerts.length ? level : 'clear', level, message, alerts: alerts.slice(0, 4), sightings: [], lookaheadM: Math.round(lookahead) };
}
