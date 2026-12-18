import { ZONES } from '../data/zones.js';
import { buildIncidents, buildSightings } from '../data/seed.js';

/** Zero-setup store: everything lives in process memory and resets on restart. */
export function createMemoryStore() {
  const zones = structuredClone(ZONES);
  const incidents = buildIncidents(zones);
  const sightings = buildSightings(zones);
  return {
    kind: 'memory',
    async init() {},
    async listZones() {
      return zones;
    },
    async getZone(id) {
      return zones.find((z) => z.id === id) || null;
    },
    async listSightings(sinceMs = 0) {
      return sightings.filter((s) => new Date(s.at).getTime() >= sinceMs);
    },
    async addSighting(s) {
      sightings.push(s);
      return s;
    },
    async listIncidents() {
      return incidents;
    },
  };
}
