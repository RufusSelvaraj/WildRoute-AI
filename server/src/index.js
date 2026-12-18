import { config } from './config.js';
import { createStore } from './store/index.js';
import { createApp } from './app.js';

const store = await createStore(config.mongoUri);
const app = createApp(store, {
  clientDist: config.clientDist,
  corsOrigin: config.corsOrigin,
  logRequests: config.nodeEnv !== 'test',
});

const server = app.listen(config.port, () => {
  console.log(`WildRoute AI API  ->  http://localhost:${config.port}  (store: ${store.kind})`);
});

const shutdown = async () => {
  server.close();
  await store.close?.();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
