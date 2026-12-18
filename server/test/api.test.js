import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createMemoryStore } from '../src/store/memoryStore.js';
import { ZONES } from '../src/data/zones.js';
import { destination } from '../src/engine/geo.js';

let server;
let base;

before(async () => {
  const store = createMemoryStore();
  const app = createApp(store, { clientDist: null });
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

const get = async (p) => {
  const r = await fetch(base + p);
  return { status: r.status, body: await r.json() };
};
const post = async (p, body) => {
  const r = await fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};

test('health', async () => {
  const { status, body } = await get('/health');
  assert.equal(status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.store, 'memory');
});

test('zones list with explicit weather and hour', async () => {
  const { status, body } = await get('/zones?weather=fog&hour=19');
  assert.equal(status, 200);
  assert.equal(body.zones.length, ZONES.length);
  assert.equal(body.meta.hourOverridden, true);
  assert.equal(body.zones[0].weather, 'fog');
  assert.equal(body.zones[0].risk.factors.length, 5);
});

test('zones rejects a bad weather value', async () => {
  const { status } = await get('/zones?weather=snow');
  assert.equal(status, 400);
});

test('zone detail has hourly forecast and incident summary', async () => {
  const { status, body } = await get('/zones/bandipur-moolehole?weather=clear');
  assert.equal(status, 200);
  assert.equal(body.hourly.length, 24);
  assert.ok(body.incidents.total > 50);
  assert.equal((await get('/zones/nope')).status, 404);
});

test('sightings: validation, creation, and effect on risk', async () => {
  assert.equal((await post('/sightings', { lat: 11.5, lng: 76.5, species: 'unicorn' })).status, 400);
  assert.equal((await post('/sightings', { lat: 999, lng: 76.5, species: 'elephant' })).status, 400);

  const before = (await get('/zones/mudumalai-theppakadu?weather=clear&hour=12')).body.risk.score;
  const created = await post('/sightings', { lat: 11.57, lng: 76.53, species: 'elephant', count: 3, note: 'herd on road' });
  assert.equal(created.status, 201);
  assert.equal(created.body.zoneId, 'mudumalai-theppakadu');
  const after = (await get('/zones/mudumalai-theppakadu?weather=clear&hour=12')).body.risk.score;
  assert.ok(after > before, `${after} should exceed ${before}`);

  const list = await get('/sightings?hours=24');
  assert.ok(list.body.some((s) => s.id === created.body.id));
});

test('driver check', async () => {
  const z = ZONES[0];
  const p = destination(z, 180, z.radius + 1200);
  const { status, body } = await post('/driver/check', { lat: p.lat, lng: p.lng, speedKmh: 55, heading: 0, weather: 'clear', hour: 18.5 });
  assert.equal(status, 200);
  assert.equal(body.alerts[0].zoneId, z.id);
  assert.equal((await post('/driver/check', { lat: 'x', lng: 1 })).status, 400);
});

test('route risk', async () => {
  const z = ZONES[1];
  const a = destination(z, 200, 8000);
  const b = destination(z, 20, 8000);
  const { status, body } = await post('/route-risk', { points: [a, b], weather: 'clear', hour: 19 });
  assert.equal(status, 200);
  assert.equal(body.zones[0].id, z.id);
  assert.equal(body.hourly.length, 24);
  assert.equal((await post('/route-risk', { points: [a] })).status, 400);
});

test('point risk', async () => {
  const { status, body } = await post('/risk', { lat: ZONES[0].lat, lng: ZONES[0].lng, weather: 'clear', hour: 19 });
  assert.equal(status, 200);
  assert.ok(body.score > 0);
});

test('stats', async () => {
  const { status, body } = await get('/stats');
  assert.equal(status, 200);
  assert.equal(body.totals.zones, ZONES.length);
  assert.equal(body.byMonth.length, 12);
  assert.equal(body.byHour.length, 24);
  assert.equal(body.hotspots.length, 6);
  assert.equal(body.synthetic, true);
});

test('unknown api path returns json 404 and bad json returns 400', async () => {
  assert.equal((await get('/nope')).status, 404);
  const r = await fetch(base + '/sightings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' });
  assert.equal(r.status, 400);
});
