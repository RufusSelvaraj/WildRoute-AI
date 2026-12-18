# WildRoute AI: Master Prompt

Copy everything below the line into an AI coding assistant (Claude, ChatGPT, Cursor, etc.). It describes the whole project, so the assistant can build it end to end without asking questions.

---

## ROLE

You are a senior full-stack engineer and product designer. Build **WildRoute AI** as a complete, working, production-quality project for a 24-hour hackathon. Do not ask clarifying questions. Choose sensible defaults, state them briefly, and deliver complete working code (no placeholders, no "TODO", no pseudo-code). Deliver the result as a project folder that runs with `npm install` and `npm run dev`, packaged as a zip. If you must fix something later, deliver the updated files as a zip, not as inline patches.

## PRODUCT

**Name:** WildRoute AI
**Tagline:** "Predict the Crossing. Prevent the Collision."
**One line:** An AI-powered platform that predicts where and when wildlife will cross roads, and warns drivers in real time before they reach the danger.

**Problem:** Wildlife-vehicle collisions kill animals and people, especially on highways through forest corridors in India (elephants, rhinos, tigers, leopards, gaur, deer). Warning signs are static. They do not change with the time of day, season, weather or what animals were seen an hour ago.

**Solution:** A dynamic, explainable risk score for every monitored road corridor, plus a Driver Safety Mode that warns by GPS proximity, a route planner that finds the safest time to travel, and a dashboard for forest departments and planners.

**Users:** (1) drivers and travellers, (2) forest rangers who report sightings, (3) highway and forest authorities who plan mitigation.

## TECH STACK (fixed)

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Leaflet (react-leaflet) with OpenStreetMap/CARTO tiles, Recharts, lucide-react icons.
- **Backend:** Node.js (ES modules), Express, Zod validation, helmet, cors, compression, express-rate-limit.
- **Database:** MongoDB via Mongoose. **If `MONGODB_URI` is empty or unreachable, fall back automatically to an in-memory store seeded with the same data**, so the app always runs with zero setup. Both stores expose the same interface.
- **External data:** Open-Meteo for live weather (free, no key) with a safe fallback to "clear". OSRM public demo server for road routing in the Route Planner.
- **Testing:** Node's built-in test runner (`node --test`).
- **Layout:** npm workspaces monorepo: `server/`, `client/`, `docs/`.

## FOLDER STRUCTURE

```
wildroute-ai/
  package.json                (workspaces, scripts: dev, build, start, test, seed)
  server/
    src/index.js, app.js, config.js
    src/engine/geo.js, risk.js, driver.js, route.js, weather.js
    src/data/zones.js, seed.js
    src/store/index.js, memoryStore.js, mongoStore.js
    src/routes/api.js
    scripts/seed.js
    test/engine.test.js, api.test.js
    .env.example
  client/
    index.html, vite.config.ts, tailwind.config.js, tsconfig.json
    src/main.tsx, App.tsx, index.css
    src/lib/api.ts, types.ts, geo.ts, riskUi.ts, localCheck.ts, presets.ts
    src/components/Nav.tsx, RiskBits.tsx, MapParts.tsx, Toast.tsx
    src/pages/Home.tsx, Explorer.tsx, DriverMode.tsx, RoutePlanner.tsx, Dashboard.tsx
  docs/ (README, hackathon guide, this prompt)
  Dockerfile, docker-compose.yml, render.yaml, start-windows.bat
```

In production the Express server also serves the built client, so one service and one URL deploy the whole app.

## DATA MODEL

**Zone** (a monitored road corridor): `id, name, road, region, lat, lng, radius (m), habitat, speedLimit, traffic (0-1), habitatProximity (0-1), incidentsPerYear, peakMonths[], species[{key, weight}], note`.

Seed at least 17 real Indian corridors, for example: Mudumalai-Theppakadu (NH 181), Bandipur-Moolehole (NH 766), Dimbam ghat-Bannari, Anaikatti, Kallar-Burliyar ghat, Valparai-Aliyar ghat, Periyar-Kumily, Wayanad-Muthanga, Nagarhole-Kutta, Kaziranga NH 37, Corbett-Dhikuli, Rajaji NH 334, Pench NH 44, Tadoba-Moharli, Kanha-Mukki, Dudhwa-Palia, Sanjay Gandhi NP-Borivali.
Coordinates are approximate. **Incident counts are illustrative demo data and must be labelled as such in the UI and README.** Never present them as official statistics.

**Species** (key, label, activity pattern, severity 0-1): Asian elephant (crepuscular, 1.0), one-horned rhino (crepuscular, 1.0), gaur (crepuscular, 0.95), tiger (nocturnal, 0.8), sloth bear (nocturnal, 0.75), leopard (nocturnal, 0.7), sambar (crepuscular, 0.65), wild boar (nocturnal, 0.55), spotted deer (crepuscular, 0.5).

**Sighting:** `id, lat, lng, species, count, note, zoneId, at (ISO), source (seed|user)`.
**Incident (synthetic):** `id, zoneId, species, outcome (animal_death|animal_injury|vehicle_damage|near_miss), year, month, day, hour, synthetic:true`. Generate deterministically with a seeded RNG, biased to peak months and the species' active hours.

## RISK ENGINE (explainable, no black box)

Score 0-100 from five factors, each returned with `value (0-1)`, `weight`, `points` and a plain-English `detail` string.

| Factor | Weight | Meaning |
|---|---|---|
| Collision history | 0.28 | `log(1 + incidentsPerYear) / log(61)` |
| Animal activity | 0.30 | species-weighted activity at the current hour x season factor x habitat proximity |
| Traffic exposure | 0.12 | `0.5 x traffic + 0.5 x speedLimit/100` |
| Visibility | 0.15 | darkness (night 0.85, dawn/dusk 0.45, day 0.05) combined with weather penalty (rain 0.35, fog 0.6) |
| Recent sightings | 0.15 | sightings within 1.6 x zone radius in the last 48 h, decayed with `exp(-ageHours/10)` |

- Activity curves: crepuscular = peaks near 06:00 and 18:30; nocturnal = broad peak around 00:30; diurnal = peak at noon.
- Season factor: 1.0 in peak months, 0.8 in adjacent months, 0.6 otherwise.
- Severity multiplier: `0.8 + 0.4 x weightedSpeciesSeverity`.
- Raw total = sum of `value x weight x severityMultiplier`. Final score = `round(clamp((total - 0.25) / 0.65, 0, 1) x 100)`.
- Levels: low < 35, moderate 35-59, high 60-79, critical >= 80.
- Recommended speed: min(speedLimit, 50 for moderate, 40 for high, 30 for critical).
- Also return top species now, top 3 reasons, and a one-sentence driver advice string.
- All hours use IST (UTC+5:30). Allow overriding `hour` and `weather` for what-if analysis.
- Calibrate so a quiet road at midday reads low and busy elephant corridors at dusk read high/critical. Test this.

## BACKEND API (JSON, all under `/api`)

- `GET /health`, `GET /meta`
- `GET /zones?weather=live|clear|rain|fog&hour=0-23.99`: all zones with current risk.
- `GET /zones/:id`: zone with 24-hour risk profile and incident summary by species.
- `POST /risk` `{lat,lng}`: risk at any point, with distance falloff beyond the zone radius.
- `POST /driver/check` `{lat,lng,speedKmh,heading}`: look-ahead of about 60 s of travel (1.2-4 km), ignore zones the driver is moving away from (bearing difference > 80 degrees), return alerts sorted by inside-first then distance, with `distanceM, etaSec, level, score, recommendedSpeed, overspeed, advice`, plus nearby fresh sightings, an overall status (`clear|low|moderate|high|critical`) and a human message. Overspeed (> recommended + 5 km/h) escalates the level to at least high.
- `POST /route-risk` `{points[]}`: sample the polyline, find touched zones, exposure km per zone, overall route score (0.65 x max + 0.35 x exposure-weighted average), per-sample scores for map colouring, a 24-hour what-if curve, the safest and riskiest 3-hour windows.
- `GET /sightings?hours=48`, `POST /sightings` (rate limited, validated, auto-links to the nearest zone).
- `GET /stats`: totals, level counts, hotspots, incidents by species/outcome/month/hour, and an hourly average-risk curve.

Validate every input with Zod and return clear 400 errors. Return JSON 404/500. Never leak stack traces.

## FRONTEND PAGES

1. **Home**: bold hero with the tagline, live stat tiles from `/stats`, the four tools, a section explaining the five-factor score, top three risk corridors, and an honest prototype/demo-data disclaimer.
2. **Risk Map (Explorer)**: full-screen Leaflet map of India with zones as circles coloured by level. Controls: weather (Live/Clear/Rain/Fog) and an hour-of-day slider with a "Now" button so judges can preview dusk or fog. Side panel lists corridors ranked by risk; selecting one shows the risk ring, advice, factor breakdown bars, species likely now, a 24-hour risk chart with a marker on the chosen hour, peak months and incident count. "Report sighting" mode: tap the map, choose species and count, submit, and see scores update.
3. **Driver Safety Mode** (the most important feature, make it excellent):
   - Uses `navigator.geolocation.watchPosition`; throttle server checks to about every 3 s.
   - Large, glanceable dashboard readable in a moving car: a full-width status banner coloured by level, big text of the nearest zone, distance and ETA, the current speed vs the recommended speed with an overspeed warning, and the likely species.
   - Voice alerts with `speechSynthesis` (de-duplicated so the same warning is not repeated every second), vibration where supported, a mute toggle, and screen wake lock while driving.
   - **Demo/Simulate mode** that drives a virtual vehicle along a path through a real corridor (speed adjustable), so it can be demonstrated on a laptop with no GPS.
   - **Offline fallback**: cache the last zone list locally and compute alerts on the device if the API fails, with a visible "offline mode" indicator.
   - Live map following the vehicle, showing zone circles and nearby sightings.
   - Clear permission-denied and no-GPS states.
4. **Route Planner**: choose a preset trip (for example Gudalur to Mysuru, Coimbatore to Valparai, Dehradun to Haridwar, Guwahati to Kaziranga) or click two points on the map. Fetch the road geometry from OSRM (fall back to a straight line if it fails and say so). Show the route coloured by risk, the zones crossed with exposure km, the overall score, a 24-hour departure-time chart, the safest and riskiest windows, and a "leave between X and Y" recommendation.
5. **Dashboard**: stat cards (corridors, incidents on record, sightings 48 h, average risk, active alerts), risk-level distribution, top hotspots with reasons, incidents by species, by month and by hour (overlaid with the predicted risk curve), and by outcome. Label the incident data as synthetic.

## UX AND QUALITY BAR

- Professional, elegant, fast and glitch-free. Visual identity: deep forest green and warm amber, Fraunces for headings and Inter for body text, rounded cards, subtle shadows, risk colours green / amber / orange / red.
- Fully responsive (phone first for Driver Mode), keyboard accessible, ARIA labels, visible focus rings, respect `prefers-reduced-motion`, never rely on colour alone (always show a text label).
- Every async view has loading, empty and error states with a retry. Add a React error boundary and a 404 page.
- No console errors. TypeScript strict mode passes. `npm run build` succeeds. Code-split map and chart libraries.
- Security: helmet with a CSP that allows the map tiles and fonts, rate limiting, input validation, CORS from an env variable, no secrets in the repo.
- Be honest: never claim the prototype uses real incident statistics or a trained ML model. Describe it as an explainable rule-based model that is designed so a trained model can replace `computeRisk()` later.

## TESTS (must pass)

Cover: scores within 0-100 and levels matching thresholds; dusk riskier than noon for an elephant corridor; fog, rain and night raise risk; fresh sightings raise risk while old ones do not; peak season above off-season; spread of levels across zones at dusk; driver warns when approaching and stays quiet when far away or driving away; overspeed flagged; route through a zone finds it and a distant route finds none; every API endpoint including validation errors, 404 and malformed JSON.

## DEPLOYMENT

- `npm run dev` runs API (port 5000) and Vite (port 5173) together; Vite proxies `/api`.
- `npm run build` then `npm start` serves everything from Express.
- Provide a multi-stage `Dockerfile`, `docker-compose.yml` (app + MongoDB), a `render.yaml` blueprint, `.env.example`, and a Windows `start-windows.bat` that installs and launches in one click.
- Document MongoDB Atlas setup (free tier) and how to deploy on Render or Railway, including the environment variables.

## DOCUMENTATION TO INCLUDE

1. **README**: what it is, quick start (3 commands), architecture, API reference, scoring model, environment variables, deployment, limitations and honest data disclaimer, roadmap.
2. **Hackathon guide**: a 3-minute demo script (open the map, move the slider to dusk, switch to fog, open a corridor and read the factor breakdown, report a sighting and watch the score jump, run Driver Mode simulation with voice alerts, plan a route and show the safest departure window, finish on the dashboard), likely judge questions with strong answers, a 24-hour build timeline, a pitch outline, and a checklist to test before presenting (including a backup plan if the venue Wi-Fi fails).

## ROADMAP TO MENTION

Real incident data from forest departments and NHAI, trained model (gradient boosting) on real collisions, camera-trap and acoustic sensor feeds, mobile app with background alerts, integration with navigation apps, crowdsourced verification of sightings, and mitigation planning (underpasses, speed bumps, fencing) ranked by predicted collisions prevented.

## OUTPUT FORMAT

1. A one-paragraph summary of the assumptions you made.
2. The complete project as a downloadable zip (no `node_modules`), with every file listed above.
3. Evidence that you ran it: test results, a successful `npm run build`, and a smoke test of the API endpoints.
4. Step-by-step run and deploy instructions for a Windows machine.
