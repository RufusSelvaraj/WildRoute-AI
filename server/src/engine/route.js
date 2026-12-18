// Route Safety: score a planned trip and find the safest time to leave.
import { computeRisk, levelFor } from './risk.js';
import { distanceToPath, haversine, pathLength, resample, thin } from './geo.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const FALLOFF_M = 400; // risk fades out this far beyond a zone's radius

export function analyzeRoute(zones, sightings, rawPoints, ctx = {}) {
  const points = thin(rawPoints, 1200);
  const lengthM = pathLength(points);
  const stepM = clamp(lengthM / 400, 200, 2000);
  const samples = resample(points, stepM);
  const rctx = { ...ctx, sightings };

  // 1. which zones does the route touch?
  const touched = [];
  for (const zone of zones) {
    const minDist = distanceToPath(zone, points);
    if (minDist > zone.radius + FALLOFF_M) continue;
    const inside = samples.filter((s) => haversine(s, zone) <= zone.radius).length;
    touched.push({ zone, minDist, exposureM: Math.min(lengthM, Math.max(inside, minDist <= zone.radius ? 1 : 0) * stepM) });
  }

  const scoreRoute = (c) => {
    const rows = touched.map((t) => ({ t, risk: computeRisk(t.zone, c) }));
    if (rows.length === 0) return { score: 5, rows };
    const max = Math.max(...rows.map((r) => r.risk.score));
    const totalExposure = rows.reduce((s, r) => s + r.t.exposureM, 0) || 1;
    const weighted = rows.reduce((s, r) => s + r.risk.score * r.t.exposureM, 0) / totalExposure;
    return { score: Math.round(0.65 * max + 0.35 * weighted), rows };
  };

  const main = scoreRoute(rctx);

  // 2. per-sample colouring for the map
  const sampleScores = samples.map((s) => {
    let best = 0;
    for (const r of main.rows) {
      const d = haversine(s, r.t.zone);
      const influence = d <= r.t.zone.radius ? 1 : clamp(1 - (d - r.t.zone.radius) / FALLOFF_M, 0, 1);
      best = Math.max(best, r.risk.score * influence);
    }
    return { lat: s.lat, lng: s.lng, score: Math.round(best) };
  });

  // 3. what if you left at a different time of day?
  const hourly = Array.from({ length: 24 }, (_, hour) => {
    const score = scoreRoute({ ...rctx, hour }).score;
    return { hour, score, level: levelFor(score) };
  });
  const window3 = (h) => (hourly[h].score + hourly[(h + 1) % 24].score + hourly[(h + 2) % 24].score) / 3;
  let best = 0;
  let worst = 0;
  for (let h = 1; h < 24; h++) {
    if (window3(h) < window3(best)) best = h;
    if (window3(h) > window3(worst)) worst = h;
  }

  const zonesOut = main.rows
    .map(({ t, risk }) => ({
      id: t.zone.id,
      name: t.zone.name,
      road: t.zone.road,
      region: t.zone.region,
      lat: t.zone.lat,
      lng: t.zone.lng,
      level: risk.level,
      score: risk.score,
      exposureKm: Math.round((t.exposureM / 1000) * 10) / 10,
      minDistanceM: Math.round(t.minDist),
      recommendedSpeed: risk.recommendedSpeed,
      topSpecies: risk.topSpecies,
      advice: risk.advice,
    }))
    .sort((a, b) => b.score - a.score);

  const level = levelFor(main.score);
  const summary =
    zonesOut.length === 0
      ? 'This route does not cross any monitored wildlife corridor.'
      : `Route crosses ${zonesOut.length} wildlife zone${zonesOut.length > 1 ? 's' : ''}. Highest risk: ${zonesOut[0].name} (${zonesOut[0].level}).`;

  return {
    distanceKm: Math.round((lengthM / 1000) * 10) / 10,
    score: main.score,
    level,
    summary,
    zones: zonesOut,
    samples: thin(sampleScores, 260),
    hourly,
    safestWindow: { startHour: best, endHour: (best + 3) % 24, avgScore: Math.round(window3(best)) },
    riskiestWindow: { startHour: worst, endHour: (worst + 3) % 24, avgScore: Math.round(window3(worst)) },
  };
}
