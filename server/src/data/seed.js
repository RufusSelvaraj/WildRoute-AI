// Deterministic synthetic incidents and sightings so the dashboard has data on day one.
// All of this is DEMO DATA. Real deployments should ingest real reports.
import { SPECIES, activityAt } from '../engine/risk.js';
import { destination } from '../engine/geo.js';

function rng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pickWeighted = (items, weightOf, rand) => {
  const total = items.reduce((s, it) => s + weightOf(it), 0);
  let r = rand() * total;
  for (const it of items) {
    r -= weightOf(it);
    if (r <= 0) return it;
  }
  return items[items.length - 1];
};

const OUTCOMES = [
  ['animal_death', 0.3],
  ['animal_injury', 0.2],
  ['vehicle_damage', 0.2],
  ['near_miss', 0.3],
];

export function buildIncidents(zones) {
  const rand = rng(20261215);
  const out = [];
  for (const zone of zones) {
    const n = Math.round(zone.incidentsPerYear * 2);
    for (let i = 0; i < n; i++) {
      const year = i % 2 === 0 ? 2024 : 2025;
      const month = pickWeighted(
        Array.from({ length: 12 }, (_, m) => m + 1),
        (m) => (zone.peakMonths.includes(m) ? 3 : 1),
        rand,
      );
      const day = 1 + Math.floor(rand() * 28);
      const sp = pickWeighted(zone.species, (s) => s.weight, rand);
      const pattern = SPECIES[sp.key].pattern;
      let hour = 0;
      for (let tries = 0; tries < 40; tries++) {
        hour = Math.floor(rand() * 24);
        if (rand() < activityAt(pattern, hour)) break;
      }
      const outcome = pickWeighted(OUTCOMES, (o) => o[1], rand)[0];
      out.push({
        id: `${zone.id}-${i}`,
        zoneId: zone.id,
        species: sp.key,
        outcome,
        year,
        month,
        day,
        hour,
        synthetic: true,
      });
    }
  }
  return out;
}

export function buildSightings(zones, now = new Date()) {
  const rand = rng(Math.floor(now.getTime() / 864e5));
  const out = [];
  zones.forEach((zone, idx) => {
    if (idx % 3 !== 0) return;
    const count = 1 + Math.floor(rand() * 2);
    for (let i = 0; i < count; i++) {
      const sp = pickWeighted(zone.species, (s) => s.weight, rand);
      const p = destination(zone, rand() * 360, rand() * zone.radius * 0.8);
      out.push({
        id: `seed-${zone.id}-${i}`,
        lat: p.lat,
        lng: p.lng,
        species: sp.key,
        count: 1 + Math.floor(rand() * 3),
        note: 'Seed sighting',
        zoneId: zone.id,
        at: new Date(now.getTime() - (1 + rand() * 20) * 3600e3).toISOString(),
        source: 'seed',
      });
    }
  });
  return out;
}
