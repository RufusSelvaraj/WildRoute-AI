import { createMemoryStore } from './memoryStore.js';
import { createMongoStore } from './mongoStore.js';

/** Uses MongoDB when MONGODB_URI is set and reachable, otherwise falls back to memory. */
export async function createStore(mongoUri, log = console) {
  if (mongoUri) {
    try {
      const store = createMongoStore(mongoUri);
      await store.init();
      log.info?.('[store] connected to MongoDB');
      return store;
    } catch (err) {
      log.warn?.(`[store] MongoDB unavailable (${err.message}); using in-memory store instead`);
    }
  }
  const store = createMemoryStore();
  await store.init();
  log.info?.('[store] using in-memory store');
  return store;
}
