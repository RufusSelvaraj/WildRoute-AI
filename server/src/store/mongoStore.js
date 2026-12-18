import mongoose from 'mongoose';
import { ZONES } from '../data/zones.js';
import { buildIncidents, buildSightings } from '../data/seed.js';

const zoneSchema = new mongoose.Schema(
  {
    id: { type: String, unique: true, index: true },
    name: String,
    road: String,
    region: String,
    lat: Number,
    lng: Number,
    radius: Number,
    habitat: String,
    speedLimit: Number,
    traffic: Number,
    habitatProximity: Number,
    incidentsPerYear: Number,
    peakMonths: [Number],
    species: [{ _id: false, key: String, weight: Number }],
    note: String,
  },
  { versionKey: false },
);

const sightingSchema = new mongoose.Schema(
  {
    id: { type: String, unique: true, index: true },
    lat: Number,
    lng: Number,
    species: String,
    count: Number,
    note: String,
    zoneId: String,
    at: { type: String, index: true },
    source: String,
  },
  { versionKey: false },
);

const incidentSchema = new mongoose.Schema(
  {
    id: String,
    zoneId: { type: String, index: true },
    species: String,
    outcome: String,
    year: Number,
    month: Number,
    day: Number,
    hour: Number,
    synthetic: Boolean,
  },
  { versionKey: false },
);

const Zone = mongoose.models.Zone || mongoose.model('Zone', zoneSchema);
const Sighting = mongoose.models.Sighting || mongoose.model('Sighting', sightingSchema);
const Incident = mongoose.models.Incident || mongoose.model('Incident', incidentSchema);

const strip = (doc) => {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return rest;
};

/** MongoDB-backed store. Seeds itself on first start when the collections are empty. */
export function createMongoStore(uri) {
  return {
    kind: 'mongodb',
    async init() {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
      if ((await Zone.estimatedDocumentCount()) === 0) await Zone.insertMany(ZONES);
      const zones = await Zone.find().lean();
      if ((await Incident.estimatedDocumentCount()) === 0) await Incident.insertMany(buildIncidents(zones));
      if ((await Sighting.estimatedDocumentCount()) === 0) await Sighting.insertMany(buildSightings(zones));
    },
    async listZones() {
      return (await Zone.find().lean()).map(strip);
    },
    async getZone(id) {
      return strip(await Zone.findOne({ id }).lean());
    },
    async listSightings(sinceMs = 0) {
      const since = new Date(sinceMs).toISOString();
      return (await Sighting.find({ at: { $gte: since } }).lean()).map(strip);
    },
    async addSighting(s) {
      await Sighting.create(s);
      return s;
    },
    async listIncidents() {
      return (await Incident.find().lean()).map(strip);
    },
    async close() {
      await mongoose.disconnect();
    },
  };
}
