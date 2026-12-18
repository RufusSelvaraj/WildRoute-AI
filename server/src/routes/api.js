import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { SPECIES, LEVELS, computeRisk, hourlyProfile, levelFor, istParts } from '../engine/risk.js';
import { haversine } from '../engine/geo.js';
import { driverCheck } from '../engine/driver.js';
import { analyzeRoute } from '../engine/route.js';
import { resolveWeather } from '../engine/weather.js';

const HOUR_MS = 3600e3;
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const weatherMode = z.enum(['live', 'clear', 'rain', 'fog']).default('live');
const latSchema = z.coerce.number().min(-90).max(90);
const lngSchema = z.coerce.number().min(-180).max(180);
const hourSchema = z.coerce.number().min(0).max(23.99).optional();

const zonesQuery = z.object({ weather: weatherMode, hour: hourSchema });
const riskBody = z.object({ lat: latSchema, lng: lngSchema, weather: weatherMode, hour: hourSchema });
const driverBody = z.object({
  lat: latSchema,
  lng: lngSchema,
  speedKmh: z.coerce.number().min(0).max(250).default(0),
  heading: z.coerce.number().min(0).max(360).nullish(),
  weather: weatherMode,
  hour: hourSchema,
});
const routeBody = z.object({
  points: z.array(z.object({ lat: latSchema, lng: lngSchema })).min(2).max(20000),
  weather: weatherMode,
  hour: hourSchema,
});
const sightingBody = z.object({
  lat: latSchema,
  lng: lngSchema,
  species: z.enum(Object.keys(SPECIES)),
  count: z.coerce.number().int().min(1).max(50).default(1),
  note: z.string().trim().max(200).optional(),
});

function publicZone(zone) {
  return {
    id: zone.id,
    name: zone.name,
    road: zone.road,
    region: zone.region,
    lat: zone.lat,
    lng: zone.lng,
    radius: zone.radius,
    habitat: zone.habitat,
    speedLimit: zone.speedLimit,
    incidentsPerYear: zone.incidentsPerYear,
    peakMonths: zone.peakMonths,
    note: zone.note,
    species: zone.species.map((s) => ({ key: s.key, label: SPECIES[s.key].label, weight: Math.round(s.weight * 100) / 100 })),
  };
}

export function createApiRouter(store) {
  const router = Router();

  // Shared context builder: sightings from the last 48 h + weather + optional hour override.
  async function buildCtx({ weather = 'live', hour }, zones) {
    const sightings = await store.listSightings(Date.now() - 48 * HOUR_MS);
    const wx = await resolveWeather(zones, weather);
    return { ctx: { weatherOf: wx.weatherOf, hour, sightings }, sightings, wx };
  }

  router.get('/health', (_req, res) => {
    res.json({ ok: true, store: store.kind, time: new Date().toISOString() });
  });

  router.get('/meta', (_req, res) => {
    res.json({
      levels: LEVELS,
      species: Object.entries(SPECIES).map(([key, v]) => ({ key, label: v.label, pattern: v.pattern })),
    });
  });

  router.get(
    '/zones',
    wrap(async (req, res) => {
      const q = zonesQuery.parse(req.query);
      const zones = await store.listZones();
      const { ctx, wx } = await buildCtx(q, zones);
      const out = zones.map((z) => ({
        ...publicZone(z),
        weather: ctx.weatherOf(z),
        risk: computeRisk(z, ctx),
      }));
      const now = istParts();
      res.json({
        meta: {
          weatherMode: wx.mode,
          weatherSource: wx.source,
          hour: q.hour ?? Math.round(now.hour * 100) / 100,
          hourOverridden: q.hour != null,
          generatedAt: new Date().toISOString(),
        },
        zones: out,
      });
    }),
  );

  router.get(
    '/zones/:id',
    wrap(async (req, res) => {
      const q = zonesQuery.parse(req.query);
      const zone = await store.getZone(req.params.id);
      if (!zone) return res.status(404).json({ error: 'Zone not found' });
      const { ctx } = await buildCtx(q, [zone]);
      const incidents = (await store.listIncidents()).filter((i) => i.zoneId === zone.id);
      const bySpecies = {};
      for (const i of incidents) bySpecies[i.species] = (bySpecies[i.species] || 0) + 1;
      res.json({
        ...publicZone(zone),
        weather: ctx.weatherOf(zone),
        risk: computeRisk(zone, ctx),
        hourly: hourlyProfile(zone, { ...ctx, hour: undefined }),
        incidents: {
          total: incidents.length,
          bySpecies: Object.entries(bySpecies)
            .map(([key, count]) => ({ key, label: SPECIES[key]?.label ?? key, count }))
            .sort((a, b) => b.count - a.count),
        },
      });
    }),
  );

  router.post(
    '/risk',
    wrap(async (req, res) => {
      const b = riskBody.parse(req.body);
      const zones = await store.listZones();
      const { ctx } = await buildCtx(b, zones);
      const here = { lat: b.lat, lng: b.lng };
      const near = zones
        .map((z) => {
          const d = haversine(here, z);
          const influence = d <= z.radius ? 1 : Math.max(0, 1 - (d - z.radius) / 1500);
          return { z, d, influence };
        })
        .filter((r) => r.influence > 0)
        .map((r) => {
          const risk = computeRisk(r.z, ctx);
          return { id: r.z.id, name: r.z.name, distanceM: Math.round(r.d), score: Math.round(risk.score * r.influence), level: risk.level, advice: risk.advice };
        })
        .sort((a, b) => b.score - a.score);
      const score = near[0]?.score ?? 0;
      res.json({ score, level: levelFor(score), zones: near.slice(0, 3) });
    }),
  );

  router.post(
    '/driver/check',
    wrap(async (req, res) => {
      const b = driverBody.parse(req.body);
      const zones = await store.listZones();
      const { ctx, sightings } = await buildCtx(b, zones);
      res.json(driverCheck(zones, sightings, b, ctx));
    }),
  );

  router.post(
    '/route-risk',
    wrap(async (req, res) => {
      const b = routeBody.parse(req.body);
      const zones = await store.listZones();
      const { ctx, sightings } = await buildCtx(b, zones);
      res.json(analyzeRoute(zones, sightings, b.points, ctx));
    }),
  );

  router.get(
    '/sightings',
    wrap(async (req, res) => {
      const hours = Math.min(168, Math.max(1, Number(req.query.hours) || 48));
      const list = await store.listSightings(Date.now() - hours * HOUR_MS);
      res.json(
        list
          .map((s) => ({ ...s, label: SPECIES[s.species]?.label ?? s.species }))
          .sort((a, b) => new Date(b.at) - new Date(a.at)),
      );
    }),
  );

  const sightingLimiter = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false });
  router.post(
    '/sightings',
    sightingLimiter,
    wrap(async (req, res) => {
      const b = sightingBody.parse(req.body);
      const zones = await store.listZones();
      const here = { lat: b.lat, lng: b.lng };
      const nearest = zones
        .map((z) => ({ z, d: haversine(here, z) }))
        .sort((a, c) => a.d - c.d)[0];
      const zoneId = nearest && nearest.d <= nearest.z.radius * 1.6 ? nearest.z.id : null;
      const sighting = {
        id: `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        lat: b.lat,
        lng: b.lng,
        species: b.species,
        count: b.count,
        note: b.note || '',
        zoneId,
        at: new Date().toISOString(),
        source: 'user',
      };
      await store.addSighting(sighting);
      res.status(201).json({ ...sighting, label: SPECIES[b.species].label });
    }),
  );

  router.get(
    '/stats',
    wrap(async (req, res) => {
      const q = zonesQuery.parse({ ...req.query, weather: req.query.weather ?? 'clear' });
      const zones = await store.listZones();
      const incidents = await store.listIncidents();
      const { ctx, sightings } = await buildCtx(q, zones);

      const now = zones.map((z) => ({ z, r: computeRisk(z, ctx) }));
      const levelCounts = Object.fromEntries(LEVELS.map((l) => [l, 0]));
      for (const { r } of now) levelCounts[r.level] += 1;

      const bySpecies = {};
      const byOutcome = {};
      const byMonth = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, count: 0 }));
      const byHour = Array.from({ length: 24 }, (_, hour) => ({ hour, incidents: 0, risk: 0 }));
      for (const i of incidents) {
        bySpecies[i.species] = (bySpecies[i.species] || 0) + 1;
        byOutcome[i.outcome] = (byOutcome[i.outcome] || 0) + 1;
        byMonth[i.month - 1].count += 1;
        byHour[i.hour].incidents += 1;
      }
      for (let h = 0; h < 24; h++) {
        const avg = zones.reduce((s, z) => s + computeRisk(z, { ...ctx, hour: h, sightings: [] }).score, 0) / zones.length;
        byHour[h].risk = Math.round(avg);
      }

      res.json({
        totals: {
          zones: zones.length,
          incidents: incidents.length,
          sightings48h: sightings.length,
          averageRisk: Math.round(now.reduce((s, { r }) => s + r.score, 0) / (now.length || 1)),
          activeAlerts: levelCounts.high + levelCounts.critical,
        },
        levelCounts,
        bySpecies: Object.entries(bySpecies)
          .map(([key, count]) => ({ key, label: SPECIES[key]?.label ?? key, count }))
          .sort((a, b) => b.count - a.count),
        byOutcome: Object.entries(byOutcome).map(([key, count]) => ({ key, count })),
        byMonth,
        byHour,
        hotspots: now
          .sort((a, b) => b.r.score - a.r.score)
          .slice(0, 6)
          .map(({ z, r }) => ({ id: z.id, name: z.name, region: z.region, road: z.road, score: r.score, level: r.level, reasons: r.reasons })),
        synthetic: incidents.some((i) => i.synthetic),
      });
    }),
  );

  return router;
}
