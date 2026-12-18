import test from 'node:test';
import assert from 'node:assert/strict';
import { ZONES } from '../src/data/zones.js';
import { computeRisk, levelFor, hourlyProfile, activityAt } from '../src/engine/risk.js';
import { driverCheck } from '../src/engine/driver.js';
import { analyzeRoute } from '../src/engine/route.js';
import { destination, haversine, resample, pathLength } from '../src/engine/geo.js';

const zone = (id) => ZONES.find((z) => z.id === id);
const mudumalai = zone('mudumalai-theppakadu');
const at = (hour, extra = {}) => ({ hour, month: 4, weather: 'clear', sightings: [], ...extra });

test('zone species weights are normalised', () => {
  for (const z of ZONES) {
    const total = z.species.reduce((s, x) => s + x.weight, 0);
    assert.ok(Math.abs(total - 1) < 1e-9, z.id);
  }
});

test('scores stay within 0-100 and levels match thresholds', () => {
  for (const z of ZONES) {
    for (const hour of [0, 6, 12, 18, 23]) {
      for (const weather of ['clear', 'rain', 'fog']) {
        const r = computeRisk(z, at(hour, { weather }));
        assert.ok(r.score >= 0 && r.score <= 100);
        assert.equal(r.level, levelFor(r.score));
        assert.equal(r.factors.length, 5);
      }
    }
  }
  assert.equal(levelFor(34), 'low');
  assert.equal(levelFor(35), 'moderate');
  assert.equal(levelFor(60), 'high');
  assert.equal(levelFor(80), 'critical');
});

test('dusk is riskier than noon for an elephant corridor', () => {
  assert.ok(computeRisk(mudumalai, at(18.5)).score > computeRisk(mudumalai, at(12)).score + 10);
});

test('fog and rain raise risk, and night raises it more than day', () => {
  const clear = computeRisk(mudumalai, at(12)).score;
  assert.ok(computeRisk(mudumalai, at(12, { weather: 'fog' })).score > clear);
  assert.ok(computeRisk(mudumalai, at(12, { weather: 'rain' })).score > clear);
  assert.ok(computeRisk(mudumalai, at(23)).score > clear);
});

test('recent sightings raise risk and old ones do not', () => {
  const now = new Date();
  const fresh = { lat: mudumalai.lat, lng: mudumalai.lng, count: 2, at: new Date(now - 3600e3).toISOString() };
  const old = { ...fresh, at: new Date(now - 72 * 3600e3).toISOString() };
  const base = computeRisk(mudumalai, at(12, { now })).score;
  assert.ok(computeRisk(mudumalai, at(12, { now, sightings: [fresh] })).score > base);
  assert.equal(computeRisk(mudumalai, at(12, { now, sightings: [old] })).score, base);
});

test('off-season scores lower than peak season', () => {
  const peak = computeRisk(mudumalai, { ...at(18), month: 4 }).score;
  const off = computeRisk(mudumalai, { ...at(18), month: 8 }).score;
  assert.ok(peak > off);
});

test('hourly profile has 24 entries and activity patterns peak where expected', () => {
  assert.equal(hourlyProfile(mudumalai, at(0)).length, 24);
  assert.ok(activityAt('crepuscular', 6) > activityAt('crepuscular', 13));
  assert.ok(activityAt('nocturnal', 1) > activityAt('nocturnal', 13));
  assert.ok(activityAt('diurnal', 12) > activityAt('diurnal', 2));
});

test('demo data produces a spread of risk levels at dusk in monsoon-free weather', () => {
  const levels = new Set(ZONES.map((z) => computeRisk(z, at(18.5)).level));
  assert.ok(levels.size >= 3, `only saw ${[...levels]}`);
});

test('driverCheck warns when approaching a zone and stays quiet when far away', () => {
  const ahead = destination(mudumalai, 180, mudumalai.radius + 1000); // 1 km south of the zone edge
  const near = driverCheck(ZONES, [], { lat: ahead.lat, lng: ahead.lng, speedKmh: 50, heading: 0 }, at(18.5));
  assert.ok(near.alerts.some((a) => a.zoneId === mudumalai.id));
  assert.notEqual(near.status, 'clear');

  const away = driverCheck(ZONES, [], { lat: ahead.lat, lng: ahead.lng, speedKmh: 50, heading: 180 }, at(18.5));
  assert.ok(!away.alerts.some((a) => a.zoneId === mudumalai.id));

  const far = driverCheck(ZONES, [], { lat: 13.0827, lng: 80.2707, speedKmh: 50, heading: 0 }, at(18.5)); // Chennai
  assert.equal(far.status, 'clear');
  assert.equal(far.alerts.length, 0);
});

test('driverCheck flags overspeed inside a zone', () => {
  const r = driverCheck(ZONES, [], { lat: mudumalai.lat, lng: mudumalai.lng, speedKmh: 90, heading: 0 }, at(18.5));
  assert.equal(r.alerts[0].inside, true);
  assert.equal(r.alerts[0].overspeed, true);
  assert.ok(['high', 'critical'].includes(r.level));
});

test('analyzeRoute finds the zone on a route through it and not on a distant one', () => {
  const start = destination(mudumalai, 200, 9000);
  const end = destination(mudumalai, 20, 9000);
  const through = analyzeRoute(ZONES, [], [start, end], at(18.5));
  assert.equal(through.zones[0].id, mudumalai.id);
  assert.ok(through.zones[0].exposureKm > 2);
  assert.equal(through.hourly.length, 24);
  assert.ok(through.safestWindow.avgScore <= through.riskiestWindow.avgScore);
  assert.ok(through.samples.some((s) => s.score > 40));

  const chennai = analyzeRoute(ZONES, [], [{ lat: 13.0, lng: 80.2 }, { lat: 13.2, lng: 80.3 }], at(12));
  assert.equal(chennai.zones.length, 0);
  assert.equal(chennai.level, 'low');
});

test('geo helpers behave', () => {
  const a = { lat: 11, lng: 76 };
  const b = destination(a, 90, 5000);
  assert.ok(Math.abs(haversine(a, b) - 5000) < 5);
  const pts = resample([a, b], 1000);
  assert.equal(pts.length, 6);
  assert.ok(Math.abs(pathLength([a, b]) - 5000) < 5);
});
