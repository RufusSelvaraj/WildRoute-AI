// WildRoute risk engine.
//
// A transparent, explainable scoring model. Every score is the weighted sum of five
// factors that ecologists and road-safety studies consistently link to wildlife-vehicle
// collisions. Each factor is returned with its own value, weight and a plain-English
// explanation, so the UI (and a judge) can see *why* a stretch of road is risky.
//
// The weights are calibrated by hand for the demo. The module is intentionally isolated:
// once you have real incident data you can replace computeRisk() with a trained model
// without touching the API or the front end.
import { haversine } from './geo.js';

export const LEVELS = ['low', 'moderate', 'high', 'critical'];

export const SPECIES = {
  elephant: { label: 'Asian elephant', pattern: 'crepuscular', severity: 1.0 },
  rhino: { label: 'Greater one-horned rhino', pattern: 'crepuscular', severity: 1.0 },
  gaur: { label: 'Indian gaur', pattern: 'crepuscular', severity: 0.95 },
  tiger: { label: 'Tiger', pattern: 'nocturnal', severity: 0.8 },
  sloth_bear: { label: 'Sloth bear', pattern: 'nocturnal', severity: 0.75 },
  leopard: { label: 'Leopard', pattern: 'nocturnal', severity: 0.7 },
  sambar: { label: 'Sambar', pattern: 'crepuscular', severity: 0.65 },
  wild_boar: { label: 'Wild boar', pattern: 'nocturnal', severity: 0.55 },
  deer: { label: 'Spotted deer', pattern: 'crepuscular', severity: 0.5 },
};

export const WEATHER_PENALTY = { clear: 0, rain: 0.35, fog: 0.6 };
export const IST_OFFSET_H = 5.5; // every seeded zone is in India (IST)

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

export function istParts(date = new Date()) {
  const shifted = new Date(date.getTime() + IST_OFFSET_H * 3600e3);
  return {
    hour: shifted.getUTCHours() + shifted.getUTCMinutes() / 60,
    month: shifted.getUTCMonth() + 1,
  };
}

export function levelFor(score) {
  if (score >= 80) return 'critical';
  if (score >= 60) return 'high';
  if (score >= 35) return 'moderate';
  return 'low';
}

export const maxLevel = (a, b) => (LEVELS.indexOf(a) >= LEVELS.indexOf(b) ? a : b);

const circDist = (a, b) => {
  const d = Math.abs(a - b) % 24;
  return Math.min(d, 24 - d);
};
const bump = (h, centre, width) => Math.exp(-0.5 * (circDist(h, centre) / width) ** 2);

/** 0..1 relative movement activity of an animal with the given daily pattern. */
export function activityAt(pattern, hour) {
  switch (pattern) {
    case 'crepuscular':
      return clamp(0.12 + 0.88 * Math.max(bump(hour, 6, 1.8), bump(hour, 18.5, 2.0)));
    case 'nocturnal':
      return clamp(0.1 + 0.9 * bump(hour, 0.5, 4.2));
    default:
      return clamp(0.15 + 0.85 * bump(hour, 12, 4.2));
  }
}

function darknessAt(h) {
  if (h >= 19.5 || h < 5) return 0.85;
  if (h >= 18 || h < 6.5) return 0.45;
  return 0.05;
}

function seasonFactor(zone, month) {
  const peaks = zone.peakMonths;
  if (peaks.includes(month)) return 1;
  const prev = month === 1 ? 12 : month - 1;
  const next = month === 12 ? 1 : month + 1;
  return peaks.includes(prev) || peaks.includes(next) ? 0.8 : 0.6;
}

export const fmtHour = (h) => {
  const hh = Math.floor(h) % 24;
  const mm = Math.floor((h - Math.floor(h)) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

function sightingBoost(zone, sightings, nowMs) {
  let sum = 0;
  let n = 0;
  for (const s of sightings) {
    const ageH = (nowMs - new Date(s.at).getTime()) / 3600e3;
    if (ageH < 0 || ageH > 48) continue;
    if (haversine(zone, s) > zone.radius * 1.6) continue;
    const conf = Math.min(1, 0.5 + 0.17 * (s.count || 1));
    sum += conf * Math.exp(-ageH / 10);
    n += 1;
  }
  return { value: clamp(1 - Math.exp(-0.9 * sum)), n };
}

const WEIGHTS = { history: 0.28, activity: 0.3, exposure: 0.12, visibility: 0.15, sightings: 0.15 };

export function computeRisk(zone, ctx = {}) {
  const now = ctx.now instanceof Date ? ctx.now : new Date();
  const parts = istParts(now);
  const hour = ctx.hour ?? parts.hour;
  const month = ctx.month ?? parts.month;
  const weather = ctx.weatherOf ? ctx.weatherOf(zone) : ctx.weather || 'clear';
  const sightings = ctx.sightings || [];

  let activity = 0;
  let severity = 0;
  const speciesNow = [];
  for (const s of zone.species) {
    const def = SPECIES[s.key];
    const act = activityAt(def.pattern, hour);
    activity += s.weight * act;
    severity += s.weight * def.severity;
    speciesNow.push({ key: s.key, label: def.label, share: s.weight, now: s.weight * act });
  }

  const season = seasonFactor(zone, month);
  const hist = clamp(Math.log(1 + zone.incidentsPerYear) / Math.log(1 + 60));
  const encounter = clamp(activity * season * (0.5 + 0.5 * zone.habitatProximity));
  const exposure = clamp(0.5 * zone.traffic + 0.5 * (zone.speedLimit / 100));
  const dark = darknessAt(hour);
  const wx = WEATHER_PENALTY[weather] ?? 0;
  const visibility = clamp(1 - (1 - dark) * (1 - wx));
  const sight = sightingBoost(zone, sightings, now.getTime());

  const sevMult = 0.8 + 0.4 * severity;
  const raw = [
    {
      key: 'history',
      label: 'Collision history',
      value: hist,
      detail: `About ${zone.incidentsPerYear} recorded incidents a year on this stretch.`,
    },
    {
      key: 'activity',
      label: 'Animal activity',
      value: encounter,
      detail: `${Math.round(activity * 100)}% of peak movement for the resident species at ${fmtHour(hour)}; ${
        season === 1 ? 'peak season' : season > 0.7 ? 'shoulder season' : 'off-season'
      }.`,
    },
    {
      key: 'exposure',
      label: 'Traffic exposure',
      value: exposure,
      detail: `Traffic index ${Math.round(zone.traffic * 100)}/100 with a ${zone.speedLimit} km/h limit.`,
    },
    {
      key: 'visibility',
      label: 'Visibility',
      value: visibility,
      detail: `${dark >= 0.8 ? 'Night' : dark >= 0.4 ? 'Dawn/dusk light' : 'Daylight'}${
        wx > 0 ? `, ${weather}` : ', clear sky'
      }.`,
    },
    {
      key: 'sightings',
      label: 'Recent sightings',
      value: sight.value,
      detail:
        sight.n > 0
          ? `${sight.n} animal sighting${sight.n > 1 ? 's' : ''} reported nearby in the last 48 h.`
          : 'No recent sightings reported nearby.',
    },
  ];

  // Weighted sum (0..~1.2 after the severity multiplier), then stretched so that a quiet
  // road at midday reads "low" and a hotspot at dusk in fog reads "critical".
  const contrib = raw.map((f) => f.value * WEIGHTS[f.key] * sevMult);
  const total = contrib.reduce((s, c) => s + c, 0);
  const score = Math.round(clamp((total - 0.25) / 0.65, 0, 1) * 100);
  // Per-factor points add up to the score, so the breakdown is easy to read.
  const factors = raw.map((f, i) => ({
    ...f,
    value: round(f.value),
    weight: WEIGHTS[f.key],
    points: round(total > 0 ? (score * contrib[i]) / total : 0, 1),
  }));

  const level = levelFor(score);
  const cap = { low: zone.speedLimit, moderate: 50, high: 40, critical: 30 }[level];
  const recommendedSpeed = Math.min(zone.speedLimit, cap);
  const topSpecies = speciesNow
    .sort((a, b) => b.now - a.now)
    .slice(0, 3)
    .map(({ key, label, share }) => ({ key, label, share: round(share) }));
  const reasons = [...factors]
    .sort((a, b) => b.points - a.points)
    .slice(0, 3)
    .map((f) => f.label);

  return {
    score,
    level,
    factors,
    topSpecies,
    reasons,
    recommendedSpeed,
    advice: adviceFor(level, topSpecies, visibility, recommendedSpeed),
    hour: round(hour, 2),
    month,
    weather,
  };
}

function adviceFor(level, topSpecies, visibility, speed) {
  const sp = (topSpecies[0]?.label || 'wildlife')
    .toLowerCase()
    .replace(/\b(asian|indian|greater)\b/g, (w) => w[0].toUpperCase() + w.slice(1));
  const dim = visibility > 0.5 ? ' Use dipped headlights and scan the road edges.' : '';
  switch (level) {
    case 'critical':
      return `Extreme caution: ${sp} very likely on or beside the road. Slow to ${speed} km/h or less, do not stop or honk, and be ready to brake.${dim}`;
    case 'high':
      return `High risk of ${sp} crossing. Keep to ${speed} km/h, stay alert and leave extra braking distance.${dim}`;
    case 'moderate':
      return `Wildlife crossing area. Keep to ${speed} km/h and watch for ${sp}.${dim}`;
    default:
      return `Low risk right now, but this is a wildlife corridor. Stay alert and obey the speed limit.`;
  }
}

/** Risk score for every hour of the day for one zone (everything else held constant). */
export function hourlyProfile(zone, ctx = {}) {
  return Array.from({ length: 24 }, (_, hour) => {
    const r = computeRisk(zone, { ...ctx, hour });
    return { hour, score: r.score, level: r.level };
  });
}
