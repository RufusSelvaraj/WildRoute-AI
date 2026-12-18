// Resets the MongoDB collections to the built-in demo data.
//   npm run seed          (needs MONGODB_URI in server/.env)
import mongoose from 'mongoose';
import { config } from '../src/config.js';
import { createMongoStore } from '../src/store/mongoStore.js';

if (!config.mongoUri) {
  console.error('Set MONGODB_URI in server/.env first (see server/.env.example).');
  process.exit(1);
}

await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
await mongoose.connection.dropCollection('zones').catch(() => {});
await mongoose.connection.dropCollection('sightings').catch(() => {});
await mongoose.connection.dropCollection('incidents').catch(() => {});
await mongoose.disconnect();

const store = createMongoStore(config.mongoUri);
await store.init();
console.log(`Seeded: ${(await store.listZones()).length} zones, ${(await store.listIncidents()).length} incidents`);
await store.close();
