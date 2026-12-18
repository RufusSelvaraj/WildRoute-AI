# WildRoute AI

**Predict the Crossing. Prevent the Collision.**

WildRoute AI scores the wildlife-crossing risk of road corridors by hour, weather and season, warns drivers by GPS before they reach the danger, and helps planners see where to act.

- **Risk Map**: 17 Indian wildlife corridors coloured by live risk, with a time-of-day slider and weather switch.
- **Driver Safety Mode**: GPS proximity warnings with distance, ETA, safe speed, voice alerts, vibration, offline fallback, and a demo drive so it works on a laptop.
- **Route Planner**: road route from OSRM, coloured by risk, with the safest time to pass the corridors.
- **Dashboard**: hotspots, species, season and hour-of-day patterns.
- **Report a sighting**: community reports raise nearby risk for 48 hours, fading over time.

> **Data honesty.** Corridor coordinates are approximate. Incident counts and the incident history are **synthetic demo data** and are labelled as such in the app. The risk model is an explainable rule-based model, not a trained ML model. Replace `server/src/data/zones.js` (or the MongoDB `zones` collection) with real forest department / NHAI data before any real-world use.

## Quick start (Windows, macOS, Linux)

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173. On Windows you can double-click `start-windows.bat` instead.

No database is needed. With no `MONGODB_URI` set, the API uses a built-in in-memory store with the same demo data (it resets when the server restarts).

## Use MongoDB (optional)

1. Create a free cluster on MongoDB Atlas and copy the connection string.
2. `copy server\.env.example server\.env` (Windows) or `cp server/.env.example server/.env`, then set `MONGODB_URI=...`.
3. `npm run dev`. The collections are created and seeded on first start. `npm run seed` resets them.

If MongoDB is unreachable the server logs a warning and falls back to memory, so a demo never breaks.

## Production

```bash
npm run build     # builds the React app into client/dist
npm start         # Express serves the API and the built app on one port (default 5000)
```

### Deploy on Render (free)

1. Push this folder to GitHub.
2. On Render choose **New > Blueprint** and select the repo. `render.yaml` is picked up automatically.
3. Add `MONGODB_URI` in the service's environment (optional).
4. Open the Render URL. Driver Mode GPS needs HTTPS, which Render provides.

### Docker

```bash
docker compose up --build     # app on http://localhost:5000, with MongoDB
```

## Architecture

```
client (React, TS, Vite, Tailwind, Leaflet, Recharts)
   |  /api (proxied in dev, same origin in production)
server (Express, Zod)
   |-- engine/risk.js     five-factor explainable score
   |-- engine/driver.js   look-ahead GPS alerts
   |-- engine/route.js    route sampling, exposure, departure-time curve
   |-- engine/weather.js  Open-Meteo, cached 15 min, safe fallback
   `-- store/             MongoDB (Mongoose) or in-memory, same interface
```

## The risk model

Score = 0 to 100 from five factors. Each is returned with its value, weight, points and a plain-English reason, and the UI shows the breakdown.

| Factor | Weight | Input |
|---|---|---|
| Collision history | 0.28 | incidents per year (log scaled) |
| Animal activity | 0.30 | species activity curve at this hour, season, habitat proximity |
| Traffic exposure | 0.12 | traffic index and speed limit |
| Visibility | 0.15 | darkness plus rain or fog |
| Recent sightings | 0.15 | reports within 48 h, decaying with age |

A severity multiplier (0.8 to 1.2) weights large, dangerous species higher. Levels: **low** under 35, **moderate** 35 to 59, **high** 60 to 79, **critical** 80 and above. The recommended speed is capped at 50, 40 and 30 km/h for moderate, high and critical.

To plug in a trained model later, replace `computeRisk()` in `server/src/engine/risk.js`. Nothing else changes.

## API

All routes are under `/api`. Add `?weather=live|clear|rain|fog&hour=0-23.99` to preview conditions.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health`, `/meta` | status, species list |
| GET | `/zones` | all corridors with current risk |
| GET | `/zones/:id` | corridor detail, 24-hour profile, incidents by species |
| POST | `/risk` | risk at a point `{lat,lng}` |
| POST | `/driver/check` | `{lat,lng,speedKmh,heading}` returns alerts, status, message |
| POST | `/route-risk` | `{points:[{lat,lng}]}` returns zones crossed, score, hourly curve, safest window |
| GET / POST | `/sightings` | list or report a sighting |
| GET | `/stats` | dashboard numbers |

## Tests

```bash
npm test      # 22 tests: risk engine, driver alerts, route analysis, every API endpoint
```

## Known limits

- Live weather and road routing need internet. Without it the app assumes clear weather and draws a straight route line, and says so on screen.
- Driver Mode keeps working offline using the zone list cached in the browser, but sightings and live weather are not applied.
- Browsers only give GPS on HTTPS or localhost, and the screen-wake feature is not available in every browser.
- The route "safest time" assumes the same hour across all corridors on the route.

## Roadmap

Real incident data, a trained model on collision records, camera-trap and acoustic sensor feeds, a mobile app with background alerts, navigation-app integration, ranger verification of sightings, and mitigation planning (underpasses, speed humps, fencing) ranked by predicted collisions prevented.
