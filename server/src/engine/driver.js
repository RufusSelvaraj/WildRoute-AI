// Driver Safety Mode: given a live GPS fix, decide which wildlife zones deserve a warning.
import { bearing, angleDiff, haversine } from './geo.js';
import { computeRisk, LEVELS, maxLevel } from './risk.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function driverCheck(zones, sightings, input, ctx = {}) {
  const { lat, lng, speedKmh = 0, heading = null } = input;
  const here = { lat, lng };
  const speedMs = speedKmh / 3.6;
  // Look further ahead the faster you go: about 60 s of travel, between 1.2 and 4 km.
  const lookahead = clamp(speedMs * 60, 1200, 4000);
  const rctx = { ...ctx, sightings };

  const alerts = [];
  for (const zone of zones) {
    const d = haversine(here, zone);
    const inside = d <= zone.radius;
    if (!inside && d > zone.radius + lookahead) continue;
    if (!inside && heading != null && speedKmh > 5) {
      const toZone = bearing(here, zone);
      if (angleDiff(heading, toZone) > 80) continue; // driving away from it
    }
    const risk = computeRisk(zone, rctx);
    if (risk.score < 20 && !inside) continue;
    const edge = Math.max(0, d - zone.radius);
    const overspeed = (inside || edge < 1500) && speedKmh > risk.recommendedSpeed + 5;
    alerts.push({
      zoneId: zone.id,
      name: zone.name,
      road: zone.road,
      lat: zone.lat,
      lng: zone.lng,
      radius: zone.radius,
      inside,
      distanceM: Math.round(edge),
      etaSec: speedKmh > 3 ? Math.round(edge / speedMs) : null,
      level: risk.level,
      score: risk.score,
      recommendedSpeed: risk.recommendedSpeed,
      overspeed,
      topSpecies: risk.topSpecies,
      reasons: risk.reasons,
      advice: risk.advice,
    });
  }
  alerts.sort((a, b) => b.inside - a.inside || a.distanceM - b.distanceM);

  const nearbySightings = sightings
    .map((s) => ({
      id: s.id,
      species: s.species,
      count: s.count,
      lat: s.lat,
      lng: s.lng,
      distanceM: Math.round(haversine(here, s)),
      ageMin: Math.round(((ctx.now?.getTime?.() ?? Date.now()) - new Date(s.at).getTime()) / 60000),
    }))
    .filter((s) => s.distanceM <= 3000 && s.ageMin >= 0 && s.ageMin <= 360)
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, 5);

  let level = 'low';
  for (const a of alerts) level = maxLevel(level, a.level);
  const primary = alerts[0] || null;
  if (primary?.overspeed) level = maxLevel(level, 'high');
  const status = alerts.length === 0 ? 'clear' : level;

  let message = 'No wildlife crossing zone ahead. Drive safely.';
  if (primary) {
    if (primary.inside) {
      message = `You are inside ${primary.name}. Keep to ${primary.recommendedSpeed} km/h.`;
    } else {
      const km = primary.distanceM >= 1000 ? `${(primary.distanceM / 1000).toFixed(1)} km` : `${primary.distanceM} m`;
      message = `${primary.name} in ${km}. ${LEVELS.indexOf(primary.level) >= 2 ? 'Slow down to' : 'Keep to'} ${primary.recommendedSpeed} km/h.`;
    }
    if (primary.overspeed) message += ' You are over the safe speed.';
  }

  return { status, level, message, alerts: alerts.slice(0, 4), sightings: nearbySightings, lookaheadM: Math.round(lookahead) };
}
